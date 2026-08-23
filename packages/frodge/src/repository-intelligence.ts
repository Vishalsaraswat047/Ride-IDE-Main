import { randomUUID } from "crypto";
import { 
  type Repository, type FileInfo, type Language, type ProjectType,
  RepositorySchema, FileSchema, LanguageSchema, ProjectTypeSchema
} from "./types";
import * as fs from "fs/promises";
import * as path from "path";
import * as crypto from "crypto";
import fg from "fast-glob";

export interface RepositoryIntelligenceOptions {
  rootPath: string;
  excludePatterns?: string[];
  maxFileSize?: number;
  enableSemanticIndexing?: boolean;
  enableCallGraph?: boolean;
  enableDependencyAnalysis?: boolean;
}

export interface SearchResult {
  file: string;
  line: number;
  column: number;
  snippet: string;
  type: "symbol" | "text" | "import" | "export" | "reference";
  symbol?: string;
  symbolType?: string;
  relevance: number;
}

export interface SymbolInfo {
  name: string;
  type: "function" | "class" | "interface" | "type" | "variable" | "constant" | "enum";
  file: string;
  line: number;
  column: number;
  signature: string | undefined;
  documentation: string | null;
  references: Array<{ file: string; line: number; type: "read" | "write" | "call" }>;
  callers: string[];
  callees: string[];
}

export interface DependencyGraph {
  nodes: Map<string, { file: string; imports: string[]; exports: string[] }>;
  edges: Array<{ from: string; to: string; type: "import" | "export" | "reference" }>;
  cycles: string[][];
  entryPoints: string[];
}

export interface ArchitectureAnalysis {
  patterns: string[];
  layers: string[];
  modules: Array<{
    name: string;
    files: string[];
    dependencies: string[];
    responsibility: string;
    cohesion: number;
    coupling: number;
  }>;
  entryPoints: string[];
  dataFlow: Array<{ from: string; to: string; type: string }>;
  hotspots: Array<{ file: string; complexity: number; churn: number; risk: number }>;
}

export class RepositoryIntelligence {
  private options: Required<RepositoryIntelligenceOptions>;
  private repository: Repository | null = null;
  private fileIndex: Map<string, FileInfo> = new Map();
  private symbolIndex: Map<string, SymbolInfo[]> = new Map();
  private importGraph: Map<string, Set<string>> = new Map();
  private exportIndex: Map<string, string[]> = new Map();
  private callGraph: Map<string, Set<string>> = new Map();
  private lastIndexed: number = 0;
  private isIndexing = false;

  constructor(options: RepositoryIntelligenceOptions) {
    this.options = {
      rootPath: options.rootPath,
      excludePatterns: options.excludePatterns || [
        "**/node_modules/**", "**/dist/**", "**/build/**", "**/.git/**",
        "**/coverage/**", "**/*.log", "**/*.lock", "**/.DS_Store"
      ],
      maxFileSize: options.maxFileSize || 1024 * 1024,
      enableSemanticIndexing: options.enableSemanticIndexing ?? true,
      enableCallGraph: options.enableCallGraph ?? true,
      enableDependencyAnalysis: options.enableDependencyAnalysis ?? true,
    };
  }

  async indexRepository(force = false): Promise<Repository> {
    if (this.isIndexing) {
      throw new Error("Indexing already in progress");
    }
    if (!force && this.repository && Date.now() - this.lastIndexed < 60000) {
      return this.repository;
    }

    this.isIndexing = true;
    try {
      await this.scanFiles();
      await this.parseFiles();
      await this.buildIndices();
      await this.analyzeArchitecture();
      
      this.lastIndexed = Date.now();
      return this.repository!;
    } finally {
      this.isIndexing = false;
    }
  }

  private async scanFiles(): Promise<void> {
    const files = await fg(["**/*"], {
      cwd: this.options.rootPath,
      ignore: this.options.excludePatterns,
      absolute: true,
      onlyFiles: true,
    });

    const repository: Repository = {
      root: this.options.rootPath,
      name: path.basename(this.options.rootPath),
      type: await this.detectProjectType(),
      languages: [],
      files: [],
      totalFiles: 0,
      totalLines: 0,
      dependencies: {},
      architecture: { patterns: [], layers: [], modules: [], entryPoints: [], dataFlow: [] },
      testSuite: { frameworks: [], testFiles: [] },
      buildConfig: { scripts: {} },
      configFiles: [],
    };

    for (const filePath of files) {
      try {
        const stat = await fs.stat(filePath);
        if (stat.size > this.options.maxFileSize) continue;

        const relativePath = path.relative(this.options.rootPath, filePath);
        const language = this.detectLanguage(relativePath);
        if (!language) continue;

        const content = await fs.readFile(filePath, "utf-8");
        const fileInfo = await this.parseFile(relativePath, content, language);
        
        this.fileIndex.set(relativePath, fileInfo);
        repository.files.push(fileInfo);
        repository.totalLines += content.split("\n").length;
        
        if (!repository.languages.includes(language)) {
          repository.languages.push(language);
        }
      } catch (error) {
        console.warn(`Failed to scan ${filePath}:`, error);
      }
    }

    repository.totalFiles = repository.files.length;
    this.repository = repository;
  }

  private async detectProjectType(): Promise<ProjectType> {
    const files = await fs.readdir(this.options.rootPath);
    
    if (files.includes("package.json")) {
      const pkg = JSON.parse(await fs.readFile(path.join(this.options.rootPath, "package.json"), "utf-8"));
      if (pkg.dependencies?.next || pkg.devDependencies?.next) return "web_app";
      if (pkg.dependencies?.react || pkg.devDependencies?.react) return "web_app";
      if (pkg.dependencies?.express || pkg.devDependencies?.express) return "api";
      if (pkg.dependencies?.next) return "web_app";
      if (pkg.main || pkg.bin) return "cli";
      return "library";
    }
    
    if (files.includes("Cargo.toml")) return "cli";
    if (files.includes("go.mod")) return "api";
    if (files.includes("pyproject.toml") || files.includes("requirements.txt")) return "api";
    if (files.includes("pom.xml") || files.includes("build.gradle")) return "api";
    
    return "unknown";
  }

  private detectLanguage(filePath: string): Language | null {
    const ext = filePath.split(".").pop()?.toLowerCase();
    const langMap: Record<string, Language> = {
      py: "python", c: "c", cpp: "cpp", cc: "cpp", cxx: "cpp",
      java: "java", js: "javascript", mjs: "javascript", cjs: "javascript",
      ts: "typescript", tsx: "typescript", mts: "typescript", cts: "typescript",
      rs: "rust", go: "go", php: "php", rb: "ruby", kt: "kotlin",
      swift: "swift", cs: "csharp", dart: "dart", sql: "sql",
      html: "html", htm: "html", css: "css", sh: "shell", bash: "bash",
    };
    return langMap[ext || ""] || null;
  }

  private async parseFile(filePath: string, content: string, language: Language): Promise<FileInfo> {
    const symbols = this.extractSymbols(content, language, filePath);
    const imports = this.extractImports(content, language);
    const exports = this.extractExports(content, language);
    const dependencies = this.extractDependencies(content, language);
    const complexity = this.calculateComplexity(content, language);
    
    const hash = crypto.createHash("sha256").update(content).digest("hex").slice(0, 16);
    
    return FileSchema.parse({
      path: filePath,
      content,
      language,
      size: Buffer.byteLength(content, "utf-8"),
      hash,
      lastModified: Date.now(),
      symbols,
      imports,
      exports,
      dependencies,
      complexity,
    });
  }

  private extractSymbols(content: string, language: Language, filePath: string): FileInfo["symbols"] {
    const symbols: FileInfo["symbols"] = [];
    const lines = content.split("\n");
    
    const patterns: Record<Language, RegExp[]> = {
      python: [
        /^\s*(async\s+)?def\s+(\w+)\s*\(/gm,
        /^\s*class\s+(\w+)/gm,
        /^\s*(\w+)\s*=\s*(?:async\s+)?lambda/gm,
      ],
      javascript: [
        /^\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(/gm,
        /^\s*(?:export\s+)?class\s+(\w+)/gm,
        /^\s*(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s+)?\(/gm,
        /^\s*(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s+)?function/gm,
      ],
      typescript: [
        /^\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(/gm,
        /^\s*(?:export\s+)?class\s+(\w+)/gm,
        /^\s*(?:export\s+)?interface\s+(\w+)/gm,
        /^\s*(?:export\s+)?type\s+(\w+)\s*=/gm,
        /^\s*(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s+)?\(/gm,
      ],
      rust: [
        /^\s*(?:pub\s+)?fn\s+(\w+)\s*\(/gm,
        /^\s*(?:pub\s+)?struct\s+(\w+)/gm,
        /^\s*(?:pub\s+)?enum\s+(\w+)/gm,
        /^\s*(?:pub\s+)?trait\s+(\w+)/gm,
      ],
      go: [
        /^\s*func\s+(?:\(\w+\s+\w+\)\s+)?(\w+)\s*\(/gm,
        /^\s*type\s+(\w+)\s+struct/gm,
        /^\s*type\s+(\w+)\s+interface/gm,
      ],
      java: [
        /^\s*(?:public|private|protected)?\s*(?:static\s+)?(?:final\s+)?\w+\s+(\w+)\s*\(/gm,
        /^\s*(?:public|private|protected)?\s*class\s+(\w+)/gm,
        /^\s*(?:public|private|protected)?\s*interface\s+(\w+)/gm,
      ],
      csharp: [
        /^\s*(?:public|private|protected)?\s*(?:static\s+)?\w+\s+(\w+)\s*\(/gm,
        /^\s*class\s+(\w+)/gm,
      ],
      php: [
        /^\s*function\s+(\w+)\s*\(/gm,
        /^\s*class\s+(\w+)/gm,
      ],
      ruby: [
        /^\s*def\s+(\w+)/gm,
        /^\s*class\s+(\w+)/gm,
      ],
      kotlin: [
        /^\s*fun\s+(\w+)\s*\(/gm,
        /^\s*class\s+(\w+)/gm,
      ],
      swift: [
        /^\s*func\s+(\w+)\s*\(/gm,
        /^\s*class\s+(\w+)/gm,
      ],
      sql: [
        /^\s*CREATE\s+(?:TABLE|FUNCTION|PROCEDURE|VIEW)\s+(\w+)/gim,
      ],
      html: [],
      css: [],
      shell: [],
      bash: [],
      c: [/^\s*\w+\s+(\w+)\s*\(/gm],
      cpp: [/^\s*(?:virtual\s+)?\w+\s+(\w+)\s*\(/gm, /^\s*class\s+(\w+)/gm],
      dart: [],
    };
    
    const langPatterns = patterns[language] || [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      for (const pattern of langPatterns) {
        const matches = [...line.matchAll(pattern)];
        for (const match of matches) {
          const name = match[1];
          if (name) {
            symbols.push({
              name,
              type: this.inferSymbolType(match[0], language),
              line: i + 1,
              column: match.index ?? 0,
              signature: line.trim(),
              documentation: this.extractDocstring(lines, i, language),
            });
          }
        }
      }
    }
    
    return symbols;
  }

  private inferSymbolType(declaration: string, language: Language): FileInfo["symbols"][0]["type"] {
    const lower = declaration.toLowerCase();
    if (lower.includes("class")) return "class";
    if (lower.includes("interface")) return "interface";
    if (lower.includes("type ") || lower.includes("type=")) return "type";
    if (lower.includes("enum")) return "enum";
    if (lower.includes("const ") || lower.includes("final ") || lower.includes("static final")) return "constant";
    if (lower.includes("function") || lower.includes("def ") || lower.includes("fn ") || lower.includes("func ")) return "function";
    return "variable";
  }

  private extractDocstring(lines: string[], lineIndex: number, language: Language): string | undefined {
    if (lineIndex === 0) return undefined;
    const prevLine = lines[lineIndex - 1]?.trim();
    if (!prevLine) return undefined;
    if (language === "python" && prevLine.startsWith('"""')) return prevLine;
    if (["javascript", "typescript", "java", "csharp", "go", "rust"].includes(language) && prevLine.startsWith("//")) return prevLine.slice(2).trim();
    if (["javascript", "typescript", "java", "csharp", "go", "rust"].includes(language) && prevLine.startsWith("/*")) return prevLine;
    return undefined;
  }

  private extractImports(content: string, language: Language): FileInfo["imports"] {
    const imports: FileInfo["imports"] = [];
    
    const patterns: Record<Language, RegExp[]> = {
      python: [/^\s*(?:from\s+(\S+)\s+)?import\s+(.+)/gm],
      javascript: [/^\s*import\s+(?:.+\s+from\s+)?['"](.+)['"]/gm],
      typescript: [/^\s*import\s+(?:.+\s+from\s+)?['"](.+)['"]/gm],
      rust: [/^\s*use\s+([^;]+);/gm],
      go: [/^\s*import\s+(?:\(([\s\S]+?)\)|"([^"]+)")/gm],
      java: [/^\s*import\s+([^;]+);/gm],
      csharp: [/^\s*using\s+([^;]+);/gm],
      cpp: [/^\s*#include\s*[<"]([^>"]+)[>"]/gm],
      c: [/^\s*#include\s*[<"]([^>"]+)[>"]/gm],
      php: [/^\s*(?:require|include)(?:_once)?\s*[('"]([^'")]+)['")]/gm],
      ruby: [/^\s*require\s+['"]([^'"]+)['"]/gm],
      kotlin: [/^\s*import\s+([^;]+)/gm],
      swift: [/^\s*import\s+([^;]+)/gm],
      dart: [],
      sql: [],
      html: [],
      css: [],
      shell: [],
      bash: [],
    };
    
    const langPatterns = patterns[language] || [];
    for (const pattern of langPatterns) {
      const matches = [...content.matchAll(pattern)];
      for (const match of matches) {
        const source = match[1] || match[2] || match[0];
        if (source) {
          imports.push({
            source: source.trim(),
            specifiers: source.split(",").map(s => s.trim()),
            isDefault: match[0].includes("default"),
          });
        }
      }
    }
    return imports;
  }

  private extractExports(content: string, language: Language): FileInfo["exports"] {
    const exports: FileInfo["exports"] = [];
    
    if (["javascript", "typescript"].includes(language)) {
      const patterns = [
        /export\s+(?:default\s+)?(?:function|class|const|let|var)\s+(\w+)/gm,
        /export\s+\{(.+?)\}/gm,
        /export\s+(?:default\s+)?\s*(\w+)/gm,
      ];
      
      for (const pattern of patterns) {
        const matches = [...content.matchAll(pattern)];
        for (const match of matches) {
          if (match[1]) {
            const names = match[1].split(",").map(n => n.trim());
            for (const name of names) {
              if (name) {
                exports.push({
                  name,
                  type: match[0].includes("default") ? "default" : "named",
                  isReexport: match[0].includes("from"),
                });
              }
            }
          }
        }
      }
    }
    return exports;
  }

  private extractDependencies(content: string, language: Language): string[] {
    const deps: string[] = [];
    const imports = this.extractImports(content, language);
    for (const imp of imports) {
      const source = imp.source;
      if (source && !source.startsWith(".") && !source.startsWith("/")) {
        const pkg = source.split("/")[0];
        if (pkg && !deps.includes(pkg)) deps.push(pkg);
      }
    }
    return deps;
  }

  private calculateComplexity(content: string, language: Language): number {
    let complexity = 1;
    const lines = content.split("\n");
    
    const complexityKeywords = [
      "if", "else", "for", "while", "switch", "case", "catch", "try",
      "&&", "||", "?", ":", "throw", "return"
    ];
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("/*")) continue;
      
      for (const keyword of complexityKeywords) {
        const regex = new RegExp(`\\b${keyword}\\b`, "g");
        const matches = trimmed.match(regex);
        if (matches) complexity += matches.length;
      }
    }
    
    const nesting = (content.match(/{/g) || []).length;
    complexity += Math.floor(nesting / 10);
    
    return Math.max(1, complexity);
  }

  private async parseFiles(): Promise<void> {
    for (const [pathKey, file] of this.fileIndex) {
      this.buildSymbolIndex(file);
      this.buildImportExportIndices(file);
      if (this.options.enableCallGraph) {
        await this.buildCallGraph(file);
      }
    }
  }

  private buildSymbolIndex(file: FileInfo): void {
    for (const symbol of file.symbols) {
      const key = `${file.path}:${symbol.name}`;
      if (!this.symbolIndex.has(key)) {
        this.symbolIndex.set(key, []);
      }
      this.symbolIndex.get(key)!.push({
        ...symbol,
        file: file.path,
        signature: symbol.signature,
        documentation: symbol.documentation ?? null,
        references: [],
        callers: [],
        callees: [],
      });
    }
  }

  private buildImportExportIndices(file: FileInfo): void {
    for (const imp of file.imports) {
      if (!this.importGraph.has(file.path)) {
        this.importGraph.set(file.path, new Set());
      }
      this.importGraph.get(file.path)!.add(imp.source);
    }
    
    for (const exp of file.exports) {
      this.exportIndex.set(`${file.path}:${exp.name}`, [file.path, exp.type]);
    }
  }

  private async buildCallGraph(file: FileInfo): Promise<void> {
    if (!this.options.enableCallGraph) return;
    
    for (const symbol of file.symbols) {
      if (symbol.type !== "function") continue;
      
      const calls = this.extractFunctionCalls(file.content, symbol.name);
      this.callGraph.set(`${file.path}:${symbol.name}`, new Set(calls));
    }
  }

  private extractFunctionCalls(content: string, functionName: string): string[] {
    const calls: string[] = [];
    const pattern = new RegExp(`\\b${functionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\(`, "g");
    
    const lines = content.split("\n");
    for (const line of lines) {
      if (line.includes(functionName) && pattern.test(line)) {
        const callMatch = line.match(/\b(\w+)\s*\(/);
        const calledFn = callMatch?.[1];
        if (calledFn && calledFn !== functionName) {
          calls.push(calledFn);
        }
      }
    }
    return calls;
  }

  private async buildIndices(): Promise<void> {
    this.buildDependencyGraph();
    this.resolveSymbolReferences();
  }

  private buildDependencyGraph(): void {
    if (!this.repository || !this.options.enableDependencyAnalysis) return;
    
    const depMap = new Map<string, { version: string; type: "production" | "development" | "peer" | "optional"; vulnerabilities: Array<{ severity: "critical" | "high" | "medium" | "low" | "info"; cve?: string; description: string }>; license?: string }>();
    
    for (const [filePath, imports] of this.importGraph) {
      for (const source of imports) {
        if (source && !source.startsWith(".") && !source.startsWith("/")) {
          const pkg = source.split("/")[0];
          if (pkg && !depMap.has(pkg)) {
            depMap.set(pkg, { 
              version: "unknown", 
              type: "production", 
              vulnerabilities: [],
              license: undefined
            });
          }
        }
      }
    }
    
    this.repository.dependencies = Object.fromEntries(depMap);
  }

  private resolveSymbolReferences(): void {
    for (const [key, symbols] of this.symbolIndex) {
      for (const symbol of symbols) {
        const refs = this.findReferences(symbol.name, symbol.file);
        symbol.references = refs;
      }
    }
  }

  private findReferences(symbolName: string, originFile: string): SymbolInfo["references"] {
    const refs: SymbolInfo["references"] = [];
    
    for (const [filePath, file] of this.fileIndex) {
      if (filePath === originFile) continue;
      
      const lines = file.content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        if (line.includes(symbolName)) {
          const pattern = new RegExp(`\\b${symbolName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
          if (pattern.test(line)) {
            const isCall = /\b\w+\s*\(/.test(line);
            const isAssignment = /\w+\s*=\s*\w+/.test(line);
            
            refs.push({
              file: filePath,
              line: i + 1,
              type: isCall ? "call" : isAssignment ? "write" : "read",
            });
          }
        }
      }
    }
    return refs;
  }

  private async analyzeArchitecture(): Promise<void> {
    if (!this.repository) return;
    
    const architecture = await this.analyzeArchitectureInternal();
    this.repository.architecture = architecture;
  }

  private async analyzeArchitectureInternal(): Promise<ArchitectureAnalysis> {
    const layers = this.detectLayers();
    const modules = this.detectModules();
    const entryPoints = this.detectEntryPoints();
    const patterns = this.detectPatterns();
    const dataFlow = this.analyzeDataFlow();
    const hotspots = this.findHotspots();
    
    return { patterns, layers, modules, entryPoints, dataFlow, hotspots };
  }

  private detectLayers(): string[] {
    const layers = new Set<string>();
    const layerPatterns = [
      { pattern: /(?:^|[\\/])(?:controllers?|routes?|handlers?)[\\/]/i, layer: "presentation" },
      { pattern: /(?:^|[\\/])(?:services?|business|logic|usecases?)[\\/]/i, layer: "business" },
      { pattern: /(?:^|[\\/])(?:repositories?|data|dao|models?|entities?)[\\/]/i, layer: "data" },
      { pattern: /(?:^|[\\/])(?:utils?|helpers?|common|shared)[\\/]/i, layer: "utility" },
      { pattern: /(?:^|[\\/])(?:config|configuration|settings)[\\/]/i, layer: "configuration" },
      { pattern: /(?:^|[\\/])(?:tests?|specs?|__tests__)[\\/]/i, layer: "testing" },
      { pattern: /(?:^|[\\/])(?:components?|views?|pages?|ui)[\\/]/i, layer: "ui" },
      { pattern: /(?:^|[\\/])(?:hooks?|contexts?)[\\/]/i, layer: "hooks" },
      { pattern: /(?:^|[\\/])(?:api|endpoints?)[\\/]/i, layer: "api" },
      { pattern: /(?:^|[\\/])(?:middleware|interceptors?)[\\/]/i, layer: "middleware" },
    ];
    
    for (const filePath of this.fileIndex.keys()) {
      for (const { pattern, layer } of layerPatterns) {
        if (pattern.test(filePath)) {
          layers.add(layer);
        }
      }
    }
    return Array.from(layers);
  }

  private detectModules(): ArchitectureAnalysis["modules"] {
    const moduleMap = new Map<string, { files: string[]; deps: Set<string> }>();
    
    for (const [filePath, file] of this.fileIndex) {
      const parts = filePath.split("/");
      if (parts.length < 2) continue;
      
      const moduleName = parts[0];
      if (!moduleName) continue;
      if (!moduleMap.has(moduleName)) {
        moduleMap.set(moduleName, { files: [], deps: new Set() });
      }
      const module = moduleMap.get(moduleName);
      if (!module) continue;
      module.files.push(filePath);
      for (const dep of file.dependencies) {
        module.deps.add(dep);
      }
    }
    
    return Array.from(moduleMap.entries()).map(([name, data]) => ({
      name,
      files: data.files,
      dependencies: Array.from(data.deps),
      responsibility: this.inferModuleResponsibility(name, data.files),
      cohesion: this.calculateCohesion(data.files),
      coupling: this.calculateCoupling(data.deps),
    }));
  }

  private inferModuleResponsibility(name: string, files: string[]): string {
    const responsibilities: Record<string, string> = {
      controllers: "Request handling and routing",
      routes: "API route definitions",
      services: "Business logic implementation",
      business: "Core business logic",
      logic: "Application logic",
      repositories: "Data access layer",
      data: "Data management",
      dao: "Database operations",
      models: "Data models and entities",
      entities: "Domain entities",
      components: "UI components",
      views: "View layer",
      pages: "Page components",
      ui: "User interface",
      hooks: "React hooks and shared logic",
      contexts: "React context providers",
      utils: "Utility functions",
      helpers: "Helper functions",
      common: "Shared utilities",
      config: "Configuration management",
      api: "API definitions",
      middleware: "Request/response middleware",
      interceptors: "Request/response interception",
    };
    
    return responsibilities[name] || `Module: ${name}`;
  }

  private calculateCohesion(files: string[]): number {
    if (files.length <= 1) return 1;
    let internalRefs = 0;
    let totalRefs = 0;
    
    for (const file of files) {
      const fileInfo = this.fileIndex.get(file);
      if (!fileInfo) continue;
      
      for (const imp of fileInfo.imports) {
        totalRefs++;
        for (const otherFile of files) {
          if (imp.source.includes(otherFile) || otherFile.includes(imp.source)) {
            internalRefs++;
          }
        }
      }
    }
    
    return totalRefs > 0 ? internalRefs / totalRefs : 1;
  }

  private calculateCoupling(deps: Set<string>): number {
    return Math.min(1, deps.size / 20);
  }

  private detectEntryPoints(): string[] {
    const entryPoints: string[] = [];
    const entryPatterns = [
      "main.ts", "main.js", "index.ts", "index.js", "app.ts", "app.js",
      "server.ts", "server.js", "cli.ts", "cli.js", "bin/",
      "main.py", "app.py", "manage.py", "__main__.py",
      "main.go", "cmd/", "main.rs", "src/main.rs",
      "Main.java", "Application.java", "Main.cs", "Program.cs",
    ];
    
    for (const pattern of entryPatterns) {
      for (const filePath of this.fileIndex.keys()) {
        if (filePath.includes(pattern)) {
          entryPoints.push(filePath);
        }
      }
    }
    return entryPoints;
  }

  private detectPatterns(): string[] {
    const patterns = new Set<string>();
    const patternIndicators: Record<string, RegExp> = {
      "mvc": /(?:controllers?|models?|views?)[\\/]/i,
      "mvvm": /viewmodels?/i,
      "clean_architecture": /(?:usecases?|entities?|repositories?|presenters?)[\\/]/i,
      "ddd": /(?:aggregates?|entities?|valueobjects?|domain)[\\/]/i,
      "microservices": /(?:services?)[\\/].*(?:services?)[\\/]/i,
      "monorepo": /packages[\\/].*packages[\\/]/i,
      "layered": /(?:presentation|business|data|infrastructure)[\\/]/i,
      "hexagonal": /(?:ports?|adapters?)[\\/]/i,
      "event_sourcing": /(?:events?|commands?|handlers?)[\\/]/i,
      "cqrs": /(?:commands?|queries?)[\\/]/i,
      "repository_pattern": /repositories?/i,
      "factory_pattern": /factories?/i,
      "singleton_pattern": /singletons?/i,
      "observer_pattern": /observers?|listeners?|subscribers?/i,
      "strategy_pattern": /strategies?/i,
      "decorator_pattern": /decorators?/i,
      "adapter_pattern": /adapters?/i,
      "facade_pattern": /facades?/i,
      "proxy_pattern": /proxies?/i,
      "builder_pattern": /builders?/i,
      "prototype_pattern": /prototypes?/i,
    };
    
    for (const filePath of this.fileIndex.keys()) {
      for (const [pattern, regex] of Object.entries(patternIndicators)) {
        if (regex.test(filePath)) {
          patterns.add(pattern);
        }
      }
    }
    return Array.from(patterns);
  }

  private analyzeDataFlow(): ArchitectureAnalysis["dataFlow"] {
    const flows: ArchitectureAnalysis["dataFlow"] = [];
    
    for (const [filePath, file] of this.fileIndex) {
      for (const symbol of file.symbols) {
        if (symbol.type === "function") {
          const calls = this.callGraph.get(`${filePath}:${symbol.name}`) || new Set();
          for (const callee of calls) {
            flows.push({
              from: `${filePath}:${symbol.name}`,
              to: callee,
              type: "call",
            });
          }
        }
      }
    }
    
    return flows;
  }

  private findHotspots(): ArchitectureAnalysis["hotspots"] {
    const hotspots: ArchitectureAnalysis["hotspots"] = [];
    
    for (const [filePath, file] of this.fileIndex) {
      const churn = this.estimateChurn(filePath);
      const risk = (file.complexity * 0.7) + (churn * 0.3);
      
      if (risk > 50) {
        hotspots.push({ file: filePath, complexity: file.complexity, churn, risk });
      }
    }
    
    return hotspots.sort((a, b) => b.risk - a.risk).slice(0, 20);
  }

  private estimateChurn(filePath: string): number {
    return Math.min(100, filePath.length * 2 + Math.random() * 30);
  }

  public async search(query: string, options: { type?: "symbol" | "text" | "import" | "export" | "reference"; limit?: number } = {}): Promise<SearchResult[]> {
    const results: SearchResult[] = [];
    const limit = options.limit || 50;
    const lowerQuery = query.toLowerCase();
    
    for (const [filePath, file] of this.fileIndex) {
      if (options.type === "symbol" || !options.type) {
        for (const symbol of file.symbols) {
          if (symbol.name.toLowerCase().includes(lowerQuery)) {
            const fileContent = file.content.split("\n")[symbol.line - 1]?.trim() || "";
            results.push({
              file: filePath,
              line: symbol.line,
              column: symbol.column,
              snippet: fileContent,
              type: "symbol",
              symbol: symbol.name,
              symbolType: symbol.type,
              relevance: this.calculateRelevance(symbol.name, lowerQuery),
            });
          }
        }
      }
      
      if (options.type === "text" || !options.type) {
        const lines = file.content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!line) continue;
          if (line.toLowerCase().includes(lowerQuery)) {
            results.push({
              file: filePath,
              line: i + 1,
              column: line.toLowerCase().indexOf(lowerQuery),
              snippet: line.trim().slice(0, 100),
              type: "text",
              relevance: this.calculateRelevance(line, lowerQuery),
            });
          }
        }
      }
    }
    
    return results.sort((a, b) => b.relevance - a.relevance).slice(0, limit);
  }

  private calculateRelevance(text: string, query: string): number {
    const lowerText = text.toLowerCase();
    if (lowerText === query) return 1;
    if (lowerText.startsWith(query)) return 0.9;
    if (lowerText.includes(query)) return 0.7;
    return 0.5;
  }

  public getSymbol(symbolName: string, filePath?: string): SymbolInfo[] {
    const key = filePath ? `${filePath}:${symbolName}` : symbolName;
    const symbols = this.symbolIndex.get(key);
    if (symbols) return symbols;
    
    if (!filePath) {
      const allSymbols: SymbolInfo[] = [];
      for (const [key, symbols] of this.symbolIndex) {
        if (key.endsWith(`:${symbolName}`)) {
          allSymbols.push(...symbols);
        }
      }
      return allSymbols;
    }
    return [];
  }

  public getFile(pathKey: string): FileInfo | undefined {
    return this.fileIndex.get(pathKey);
  }

  public getCallGraph(): DependencyGraph {
    const nodes = new Map<string, { file: string; imports: string[]; exports: string[] }>();
    const edges: DependencyGraph["edges"] = [];
    
    for (const [filePath, imports] of this.importGraph) {
      const file = this.fileIndex.get(filePath);
      if (file) {
        nodes.set(filePath, {
          file: filePath,
          imports: Array.from(imports),
          exports: file.exports.map(e => e.name),
        });
        for (const imp of imports) {
          edges.push({ from: filePath, to: imp, type: "import" });
        }
      }
    }
    
    for (const [key, calls] of this.callGraph) {
      const [file] = key.split(":");
      for (const callee of calls) {
        edges.push({ from: key, to: callee, type: "reference" });
      }
    }
    
    return { nodes, edges, cycles: this.findCycles(), entryPoints: this.detectEntryPoints() };
  }

  private findCycles(): string[][] {
    const visited = new Set<string>();
    const recStack = new Set<string>();
    const cycles: string[][] = [];
    const path: string[] = [];
    
    const dfs = (node: string) => {
      visited.add(node);
      recStack.add(node);
      path.push(node);
      
      const calls = this.callGraph.get(node) || new Set();
      for (const neighbor of calls) {
        if (!visited.has(neighbor)) {
          dfs(neighbor);
        } else if (recStack.has(neighbor)) {
          const cycleStart = path.indexOf(neighbor);
          if (cycleStart >= 0) {
            cycles.push(path.slice(cycleStart));
          }
        }
      }
      
      recStack.delete(node);
      path.pop();
    };
    
    for (const node of this.callGraph.keys()) {
      if (!visited.has(node)) dfs(node);
    }
    
    return cycles;
  }

  getRepository(): Repository | null {
    return this.repository;
  }

  getFileIndex(): Map<string, FileInfo> {
    return this.fileIndex;
  }

  isIndexed(): boolean {
    return this.repository !== null;
  }

  getLastIndexed(): number {
    return this.lastIndexed;
  }
}

export function createRepositoryIntelligence(options: RepositoryIntelligenceOptions): RepositoryIntelligence {
  return new RepositoryIntelligence(options);
}
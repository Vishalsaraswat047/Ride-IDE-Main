import { readFile, readdir, stat } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { join, relative, extname, basename, dirname } from "node:path";
import { db, now, genId } from "../../../../apps/backend/src/db.js";

export interface ProjectWorldModel {
  projectRoot: string;
  type: "web" | "mobile" | "desktop" | "api" | "library" | "unknown";
  framework?: string;
  language: string;
  packageManager: string;
  hasDatabase: boolean;
  hasAuth: boolean;
  hasTests: boolean;
  hasCI: boolean;
  dependencies: DependencyInfo[];
  structure: FileStructure;
  architecture: ArchitectureInfo;
  apis: ApiInfo[];
  components: ComponentInfo[];
  routes: RouteInfo[];
  database: DatabaseInfo;
  environment: EnvironmentInfo;
  git: GitInfo;
  lastAnalyzed: number;
}

export interface DependencyInfo {
  name: string;
  version: string;
  type: "dependency" | "devDependency" | "peerDependency";
  category: "framework" | "ui" | "state" | "router" | "database" | "auth" | "testing" | "build" | "utility" | "other";
}

export interface FileStructure {
  directories: string[];
  files: FileInfo[];
  entryPoints: string[];
  configFiles: string[];
  totalFiles: number;
  totalLines: number;
}

export interface FileInfo {
  path: string;
  relativePath: string;
  size: number;
  lines: number;
  language: string;
  type: "source" | "test" | "config" | "asset" | "documentation" | "other";
  imports: string[];
  exports: string[];
  complexity: number;
}

export interface ArchitectureInfo {
  pattern: "mvc" | "mvvm" | "flux" | "component" | "layered" | "microservices" | "monolithic" | "unknown";
  layers: ArchitectureLayer[];
  modules: ModuleInfo[];
  dataFlow: DataFlow[];
}

export interface ArchitectureLayer {
  name: string;
  description: string;
  files: string[];
  responsibilities: string[];
}

export interface ModuleInfo {
  name: string;
  path: string;
  type: "feature" | "shared" | "core" | "utility" | "component" | "page" | "api" | "service" | "store" | "hook" | "context" | "other";
  dependencies: string[];
  exports: string[];
  files: string[];
}

export interface DataFlow {
  from: string;
  to: string;
  type: "props" | "state" | "context" | "api" | "event" | "subscription" | "other";
  description: string;
}

export interface ComponentInfo {
  name: string;
  path: string;
  type: "functional" | "class" | "hook" | "context" | "hoc" | "unknown";
  props: ComponentProp[];
  hooks: string[];
  children: string[];
  parent?: string;
  file: string;
}

export interface ComponentProp {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface RouteInfo {
  path: string;
  method?: string;
  component?: string;
  handler?: string;
  middleware?: string[];
  params?: RouteParam[];
  file: string;
}

export interface RouteParam {
  name: string;
  type: string;
  required: boolean;
  description?: string;
}

export interface DatabaseInfo {
  type: "sql" | "nosql" | "orm" | "none";
  provider?: string;
  schema?: DatabaseSchema;
  models: ModelInfo[];
  migrations: MigrationInfo[];
}

export interface DatabaseSchema {
  tables: TableInfo[];
  relationships: RelationshipInfo[];
}

export interface TableInfo {
  name: string;
  columns: ColumnInfo[];
  indexes: IndexInfo[];
  constraints: ConstraintInfo[];
}

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  unique: boolean;
  defaultValue?: string;
  references?: { table: string; column: string };
}

export interface IndexInfo {
  name: string;
  columns: string[];
  unique: boolean;
}

export interface ConstraintInfo {
  name: string;
  type: "primary" | "foreign" | "unique" | "check";
  columns: string[];
  references?: { table: string; column: string };
}

export interface RelationshipInfo {
  from: { table: string; column: string };
  to: { table: string; column: string };
  type: "one-to-one" | "one-to-many" | "many-to-many";
}

export interface ModelInfo {
  name: string;
  table: string;
  fields: ModelField[];
  relations: ModelRelation[];
}

export interface ModelField {
  name: string;
  type: string;
  required: boolean;
  unique: boolean;
  default?: string;
}

export interface ModelRelation {
  name: string;
  type: "one-to-one" | "one-to-many" | "many-to-one" | "many-to-many";
  target: string;
  field: string;
}

export interface MigrationInfo {
  name: string;
  file: string;
  timestamp: number;
  description: string;
}

export interface EnvironmentInfo {
  variables: EnvVar[];
  secrets: string[];
  configs: ConfigFile[];
}

export interface EnvVar {
  name: string;
  required: boolean;
  description?: string;
  defaultValue?: string;
}

export interface ConfigFile {
  path: string;
  type: "json" | "yaml" | "toml" | "js" | "ts" | "ini" | "env";
  content: Record<string, unknown>;
}

export interface GitInfo {
  isRepo: boolean;
  branch?: string;
  remote?: string;
  lastCommit?: GitCommit;
  uncommittedChanges: number;
  branches: string[];
}

export interface GitCommit {
  hash: string;
  message: string;
  author: string;
  date: number;
  files: string[];
}

export class WorldModelBuilder {
  private projectRoot: string;
  private model: Partial<ProjectWorldModel> = {};

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.model = {
      projectRoot,
      language: "typescript",
      packageManager: "npm",
      dependencies: [],
      structure: { directories: [], files: [], entryPoints: [], configFiles: [], totalFiles: 0, totalLines: 0 },
      architecture: { pattern: "unknown", layers: [], modules: [], dataFlow: [] },
      apis: [],
      components: [],
      routes: [],
      database: { type: "none", models: [], migrations: [] },
      environment: { variables: [], secrets: [], configs: [] },
      git: { isRepo: false, uncommittedChanges: 0, branches: [] },
      lastAnalyzed: Date.now(),
    };
  }

  async persist(): Promise<void> {
    const modelJson = JSON.stringify(this.model);
    const id = genId("wm");
    db.prepare(
      `INSERT INTO project_world_models (id, user_id, project_root, model_json, last_analyzed, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(project_root) DO UPDATE SET model_json = ?, last_analyzed = ?, updated_at = ?`
    ).run(id, "", this.projectRoot, modelJson, now(), now(), now(), now(), now());
  }

  async loadFromDb(): Promise<void> {
    const row = db.prepare("SELECT model_json FROM project_world_models WHERE project_root = ?").get(this.projectRoot) as any;
    if (row?.model_json) {
      try {
        const parsed = JSON.parse(row.model_json) as Partial<ProjectWorldModel>;
        Object.assign(this.model, parsed);
      } catch {
        // ignore corrupted data
      }
    }
  }

  async analyze(): Promise<ProjectWorldModel> {
    await this.loadFromDb();
    // If model is incomplete or stale, re-analyze
    const isComplete = this.isModelComplete();
    if (!isComplete) {
      await this.detectProjectType();
      await this.analyzePackageJson();
      await this.analyzeFileStructure();
      await this.analyzeSourceFiles();
      await this.analyzeArchitecture();
      await this.analyzeComponents();
      await this.analyzeRoutes();
      await this.analyzeDatabase();
      await this.analyzeEnvironment();
      await this.analyzeGit();
      await this.persist();
    }
    this.model.lastAnalyzed = Date.now();
    return this.model as ProjectWorldModel;
  }

  private isModelComplete(): boolean {
    const m = this.model;
    return !!(m.type && m.language && m.packageManager && m.dependencies && m.structure && m.architecture && m.apis && m.components && m.routes && m.database.type && m.environment && m.git.isRepo !== undefined);
  }

  private async detectProjectType(): Promise<void> {
    const pkgPath = join(this.projectRoot, "package.json");
    try {
      const pkg = JSON.parse(await readFile(pkgPath, "utf-8"));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps.next || deps["@remix-run/react"]) this.model.type = "web";
      else if (deps.react && deps["react-native"]) this.model.type = "mobile";
      else if (deps.electron || deps.tauri) this.model.type = "desktop";
      else if (deps.express || deps.fastify || deps.hono || deps["@hapi/hapi"]) this.model.type = "api";
      else if (deps.react || deps.vue || deps.svelte) this.model.type = "web";
      else this.model.type = "unknown";

      if (deps.next) this.model.framework = "Next.js";
      else if (deps.remix) this.model.framework = "Remix";
      else if (deps.vite) this.model.framework = "Vite";
      else if (deps.express) this.model.framework = "Express";
      else if (deps.fastify) this.model.framework = "Fastify";
      else if (deps.hono) this.model.framework = "Hono";
      else if (deps.tauri) this.model.framework = "Tauri";
      else if (deps.electron) this.model.framework = "Electron";
      else if (deps["react-native"]) this.model.framework = "React Native";
    } catch {
      this.model.type = "unknown";
    }
  }

  private async analyzePackageJson(): Promise<void> {
    const pkgPath = join(this.projectRoot, "package.json");
    try {
      const pkg = JSON.parse(await readFile(pkgPath, "utf-8"));
      this.model.packageManager = pkg.packageManager || "npm";

      const allDeps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
      this.model.dependencies = Object.entries(allDeps).map(([name, version]) => ({
        name,
        version: version as string,
        type: pkg.dependencies?.[name] ? "dependency" : pkg.devDependencies?.[name] ? "devDependency" : "peerDependency",
        category: this.categorizeDependency(name),
      }));
    } catch {
      // no package.json
    }
  }

  private categorizeDependency(name: string): DependencyInfo["category"] {
    const categories: Record<string, DependencyInfo["category"][]> = {
      framework: ["react", "vue", "svelte", "next", "remix", "vite", "express", "fastify", "hono", "nestjs", "angular"],
      ui: ["@radix-ui", "tailwindcss", "styled-components", "emotion", "chakra-ui", "mui", "antd", "bootstrap", "bulma"],
      state: ["redux", "zustand", "recoil", "jotai", "xstate", "mobx", "vuex", "pinia"],
      router: ["react-router", "vue-router", "next/router", "next/navigation", "wouter", "tanstack-router"],
      database: ["prisma", "drizzle-orm", "typeorm", "sequelize", "mongoose", "pg", "mysql2", "sqlite3", "better-sqlite3"],
      auth: ["next-auth", "auth0", "clerk", "supabase", "firebase", "passport", "jsonwebtoken", "bcrypt", "argon2"],
      testing: ["vitest", "jest", "playwright", "cypress", "testing-library", "msw", "supertest"],
      build: ["vite", "webpack", "rollup", "esbuild", "turbo", "tsup", "swc", "babel"],
      utility: ["lodash", "date-fns", "zod", "yup", "axios", "fetch", "ky", "ky-universal"],
    };

    for (const [category, packages] of Object.entries(categories)) {
      for (const pkg of packages) {
        if (pkg === name || name.startsWith(pkg + "/") || name.startsWith(pkg + "-")) {
          return category as DependencyInfo["category"];
        }
      }
    }
    return "other";
  }

  private async analyzeFileStructure(): Promise<void> {
    const structure = this.model.structure!;
    const scan = async (dir: string, prefix = "") => {
      try {
        const entries = await readdir(join(this.projectRoot, dir), { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "dist" || entry.name === "build" || entry.name === ".git") continue;

          const fullPath = join(dir, entry.name);
          const absPath = join(this.projectRoot, fullPath);

          if (entry.isDirectory()) {
            structure.directories.push(fullPath);
            await scan(fullPath, prefix + "  ");
          } else {
            const stats = await stat(absPath);
            const relPath = relative(this.projectRoot, absPath);
            const ext = extname(entry.name);
            const language = this.getLanguageFromExt(ext);

            const fileInfo: FileInfo = {
              path: absPath,
              relativePath: relPath,
              size: stats.size,
              lines: await this.countLines(absPath),
              language,
              type: this.classifyFile(relPath, ext),
              imports: [],
              exports: [],
              complexity: 0,
            };

            structure.files.push(fileInfo);
            structure.totalFiles++;
            structure.totalLines += fileInfo.lines;

            if (this.isEntryPoint(relPath)) structure.entryPoints.push(relPath);
            if (this.isConfigFile(relPath, ext)) structure.configFiles.push(relPath);
          }
        }
      } catch {
        // ignore
      }
    };

    await scan("");
  }

  private getLanguageFromExt(ext: string): string {
    const map: Record<string, string> = {
      ".ts": "typescript",
      ".tsx": "typescript",
      ".js": "javascript",
      ".jsx": "javascript",
      ".py": "python",
      ".rs": "rust",
      ".go": "go",
      ".java": "java",
      ".cpp": "cpp",
      ".c": "c",
      ".h": "c",
      ".hpp": "cpp",
      ".cs": "csharp",
      ".php": "php",
      ".rb": "ruby",
      ".swift": "swift",
      ".kt": "kotlin",
      ".scala": "scala",
      ".clj": "clojure",
      ".hs": "haskell",
      ".ml": "ocaml",
      ".fs": "fsharp",
      ".dart": "dart",
      ".lua": "lua",
      ".pl": "perl",
      ".sh": "bash",
      ".ps1": "powershell",
      ".sql": "sql",
      ".html": "html",
      ".css": "css",
      ".scss": "scss",
      ".less": "less",
      ".json": "json",
      ".yaml": "yaml",
      ".yml": "yaml",
      ".toml": "toml",
      ".ini": "ini",
      ".md": "markdown",
      ".txt": "text",
      ".xml": "xml",
      ".svg": "svg",
      ".graphql": "graphql",
      ".gql": "graphql",
      ".proto": "protobuf",
      ".dockerfile": "dockerfile",
      ".makefile": "makefile",
    };
    return map[ext] || "text";
  }

  private classifyFile(relPath: string, ext: string): FileInfo["type"] {
    if (relPath.match(/\.(test|spec)\.(ts|tsx|js|jsx)$/)) return "test";
    if (relPath.match(/\.(config|config\.(js|ts|json|yaml|yml|toml))$/)) return "config";
    if (ext === ".json" || ext === ".yaml" || ext === ".yml" || ext === ".toml" || ext === ".ini") return "config";
    if (ext === ".md" || ext === ".mdx" || ext === ".txt") return "documentation";
    if (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".gif" || ext === ".svg" || ext === ".ico" || ext === ".webp") return "asset";
    if (ext === ".css" || ext === ".scss" || ext === ".less" || ext === ".sass") return "asset";
    return "source";
  }

  private isEntryPoint(relPath: string): boolean {
    return (
      relPath === "main.tsx" ||
      relPath === "main.ts" ||
      relPath === "index.tsx" ||
      relPath === "index.ts" ||
      relPath === "app.tsx" ||
      relPath === "App.tsx" ||
      relPath === "main.py" ||
      relPath === "app.py" ||
      relPath === "server.ts" ||
      relPath === "server.js" ||
      relPath === "index.js"
    );
  }

  private isConfigFile(relPath: string, ext: string): boolean {
    const configFiles = [
      "package.json", "tsconfig.json", "tsconfig.*.json",
      "vite.config.ts", "vite.config.js",
      "webpack.config.js", "webpack.config.ts",
      "rollup.config.js", "rollup.config.ts",
      "jest.config.js", "jest.config.ts",
      "vitest.config.ts", "vitest.config.js",
      "playwright.config.ts", "playwright.config.js",
      "cypress.config.ts", "cypress.config.js",
      "eslint.config.js", "eslint.config.ts",
      "prettier.config.js", "prettier.config.ts",
      "tailwind.config.js", "tailwind.config.ts",
      "postcss.config.js", "postcss.config.ts",
      "next.config.js", "next.config.ts",
      "remix.config.js", "remix.config.ts",
      "vite.config.ts", "vite.config.js",
      "svelte.config.js", "svelte.config.ts",
      "astro.config.mjs", "astro.config.ts",
      "turbo.json", "nx.json",
      "dockerfile", "Dockerfile",
      ".eslintrc", ".prettierrc", ".babelrc",
    ];
    return configFiles.some(c => relPath === c || relPath.endsWith(c)) || ext === ".json" || ext === ".yaml" || ext === ".yml" || ext === ".toml";
  }

  private async countLines(filePath: string): Promise<number> {
    try {
      const content = await readFile(filePath, "utf-8");
      return content.split("\n").length;
    } catch {
      return 0;
    }
  }

  private async analyzeSourceFiles(): Promise<void> {
    const sourceFiles = this.model.structure!.files.filter(f => f.type === "source");
    for (const file of sourceFiles.slice(0, 100)) {
      try {
        const content = await readFile(file.path, "utf-8");
        file.imports = this.extractImports(content, file.language);
        file.exports = this.extractExports(content, file.language);
        file.complexity = this.calculateComplexity(content);
      } catch {
        // ignore
      }
    }
  }

  private extractImports(content: string, language: string): string[] {
    const imports: string[] = [];
    if (language === "typescript" || language === "javascript") {
      const importRegex = /import\s+(?:[^"']*\s+from\s+)?["']([^"']+)["']/g;
      let match;
      while ((match = importRegex.exec(content)) !== null) {
        imports.push(match[1]);
      }
      const requireRegex = /require\s*\(\s*["']([^"']+)["']\s*\)/g;
      let match;
      while ((match = requireRegex.exec(content)) !== null) {
        imports.push(match[1]);
      }
    } else if (language === "python") {
      const importRegex = /^(?:from\s+(\S+)\s+import|import\s+(\S+))/gm;
      let match;
      while ((match = importRegex.exec(content)) !== null) {
        imports.push(match[1] || match[2]);
      }
    }
    return imports;
  }

  private extractExports(content: string, language: string): string[] {
    const exports: string[] = [];
    if (language === "typescript" || language === "javascript") {
      const exportRegex = /export\s+(?:default\s+)?(?:class|function|const|let|var|interface|type|enum)\s+(\w+)/g;
      let match;
      while ((match = exportRegex.exec(content)) !== null) {
        exports.push(match[1]);
      }
      const exportDefaultRegex = /export\s+default\s+(?:class|function)?\s*(\w+)?/g;
      let match;
      while ((match = exportDefaultRegex.exec(content)) !== null) {
        if (match[1]) exports.push(match[1]);
      }
    }
    return exports;
  }

  private calculateComplexity(content: string): number {
    let complexity = 1;
    const patterns = [
      /\bif\b/g, /\belse\b/g, /\bfor\b/g, /\bwhile\b/g, /\bforEach\b/g,
      /\bmap\b/g, /\bfilter\b/g, /\breduce\b/g, /\bswitch\b/g, /\bcase\b/g,
      /\bcatch\b/g, /\btry\b/g, /\bthrow\b/g, /\breturn\b/g, /\?\./g,
      /\&\&/g, /\|\|/g, /\?\?/g,
    ];
    for (const pattern of patterns) {
      const matches = content.match(pattern);
      if (matches) complexity += matches.length;
    }
    return Math.min(complexity, 100);
  }

  private async analyzeArchitecture(): Promise<void> {
    const arch = this.model.architecture!;
    const sourceFiles = this.model.structure!.files.filter(f => f.type === "source");
    const directories = this.model.structure!.directories;

    if (directories.some(d => d.includes("app") || d.includes("src/app"))) {
      arch.pattern = "component";
    } else if (directories.some(d => d.includes("controllers") && d.includes("models") && d.includes("views"))) {
      arch.pattern = "mvc";
    } else if (directories.some(d => d.includes("services") && d.includes("repositories"))) {
      arch.pattern = "layered";
    } else if (directories.some(d => d.includes("features"))) {
      arch.pattern = "component";
    }

    arch.layers = this.identifyLayers(directories);
    arch.modules = this.identifyModules(sourceFiles);
    arch.dataFlow = this.identifyDataFlow(sourceFiles);
  }

  private identifyLayers(directories: string[]): ArchitectureLayer[] {
    const layerMap: Record<string, ArchitectureLayer> = {};
    const layerKeywords = {
      presentation: ["components", "pages", "views", "ui", "screens"],
      business: ["services", "hooks", "store", "context", "state", "logic"],
      data: ["api", "services", "repositories", "data", "database", "orm", "models"],
      infrastructure: ["config", "utils", "lib", "helpers", "common", "shared"],
    };

    for (const [layerName, keywords] of Object.entries(layerKeywords)) {
      const matchingDirs = keywords
        .map(k => directories.find(d => d.includes(k)))
        .filter(Boolean) as string[];
      if (matchingDirs.length > 0) {
        layerMap[layerName] = {
          name: layerName,
          description: `${layerName} layer`,
          files: matchingDirs,
          responsibilities: keywords,
        };
      }
    }
    return Object.values(layerMap);
  }

  private identifyModules(sourceFiles: FileInfo[]): ModuleInfo[] {
    const moduleMap = new Map<string, ModuleInfo>();
    for (const file of sourceFiles) {
      const parts = file.relativePath.split("/");
      if (parts.length < 2) continue;
      const moduleName = parts[0];
      if (!moduleMap.has(moduleName)) {
        moduleMap.set(moduleName, {
          name: moduleName,
          path: moduleName,
          type: this.inferModuleType(moduleName),
          dependencies: [],
          exports: [],
          files: [],
        });
      }
      const module = moduleMap.get(moduleName)!;
      module.files.push(file.relativePath);
      module.exports.push(...file.exports);
    }
    return Array.from(moduleMap.values());
  }

  private inferModuleType(name: string): ModuleInfo["type"] {
    const typeMap: Record<string, ModuleInfo["type"]> = {
      components: "component",
      pages: "page",
      views: "page",
      screens: "page",
      components: "component",
      hooks: "hook",
      contexts: "context",
      contexts: "context",
      store: "store",
      state: "store",
      services: "service",
      api: "api",
      utils: "utility",
      helpers: "utility",
      lib: "utility",
      common: "shared",
      shared: "shared",
      core: "core",
      features: "feature",
    };
    return typeMap[name] || "utility";
  }

  private identifyDataFlow(sourceFiles: FileInfo[]): DataFlow[] {
    const flows: DataFlow[] = [];
    for (const file of sourceFiles) {
      for (const imp of file.imports) {
        if (imp.startsWith(".") || imp.startsWith("@/") || imp.startsWith("src/")) {
          flows.push({
            from: file.relativePath,
            to: imp,
            type: "import",
            description: "Module import",
          });
        }
      }
    }
    return flows;
  }

  private async analyzeComponents(): Promise<void> {
    const sourceFiles = this.model.structure!.files.filter(f => f.type === "source" && (f.relativePath.endsWith(".tsx") || f.relativePath.endsWith(".jsx")));
    for (const file of sourceFiles.slice(0, 50)) {
      try {
        const content = await readFile(file.path, "utf-8");
        const component = this.parseComponent(file, content);
        if (component) this.model.components!.push(component);
      } catch {
        // ignore
      }
    }
  }

  private parseComponent(file: FileInfo, content: string): ComponentInfo | null {
    const componentRegex = /export\s+(?:default\s+)?(?:function|const)\s+(\w+)\s*(?:=|\().*?\{/s;
    const match = content.match(componentRegex);
    if (!match) return null;

    const name = match[1];
    const props: ComponentProp[] = [];
    const propRegex = /(\w+)(?:\?)?\s*:\s*([^,\n]+)/g;
    const propsMatch = content.match(/interface\s+\w+Props\s*\{([^}]+)\}/);
    if (propsMatch) {
      const propContent = propsMatch[1];
      let propMatch;
      while ((propMatch = propRegex.exec(propContent)) !== null) {
        props.push({
          name: propMatch[1],
          type: propMatch[2].trim(),
          required: !propContent.includes(propMatch[1] + "?"),
        });
      }
    }

    const hooks: string[] = [];
    const hookRegex = /use[A-Z]\w+/g;
    let hookMatch;
    while ((hookMatch = hookRegex.exec(content)) !== null) {
      hooks.push(hookMatch[0]);
    }

    return {
      name,
      path: file.relativePath,
      type: "functional",
      props,
      hooks,
      children: [],
      file: file.relativePath,
    };
  }

  private async analyzeRoutes(): Promise<void> {
    const sourceFiles = this.model.structure!.files.filter(f => f.type === "source");
    for (const file of sourceFiles.slice(0, 50)) {
      try {
        const content = await readFile(file.path, "utf-8");
        const routes = this.parseRoutes(file, content);
        this.model.routes!.push(...routes);
      } catch {
        // ignore
      }
    }
  }

  private parseRoutes(file: FileInfo, content: string): RouteInfo[] {
    const routes: RouteInfo[] = [];
    const routePatterns = [
      /app\.(get|post|put|patch|delete|head)\s*\(\s*["']([^"']+)["']/g,
      /router\.(get|post|put|patch|delete|head)\s*\(\s*["']([^"']+)["']/g,
      /<Route\s+path=["']([^"']+)["']/g,
      /<Route\s+path=\{["']([^"']+)["']\}/g,
      /createRoute\s*\(\s*["']([^"']+)["']/g,
    ];

    for (const pattern of routePatterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const method = match[1] || "GET";
        const path = match[2] || match[1];
        routes.push({
          path,
          method: method.toUpperCase(),
          file: file.relativePath,
        });
      }
    }
    return routes;
  }

  private async analyzeDatabase(): Promise<void> {
    const db = this.model.database!;
    const sourceFiles = this.model.structure!.files.filter(f =>
      f.type === "source" && (f.relativePath.includes("prisma") || f.relativePath.includes("drizzle") || f.relativePath.includes("schema"))
    );

    if (sourceFiles.length > 0) {
      db.type = "orm";
      for (const file of sourceFiles.slice(0, 10)) {
        try {
          const content = await readFile(file.path, "utf-8");
          if (content.includes("prisma")) db.provider = "prisma";
          else if (content.includes("drizzle")) db.provider = "drizzle";
          else if (content.includes("typeorm")) db.provider = "typeorm";
          else if (content.includes("sequelize")) db.provider = "sequelize";
        } catch { }
      }
    }
  }

  private async analyzeEnvironment(): Promise<void> {
    const env = this.model.environment!;
    const envFiles = this.model.structure!.files.filter(f => f.relativePath.startsWith(".env"));

    for (const file of envFiles) {
      try {
        const content = await readFile(file.path, "utf-8");
        const lines = content.split("\n");
        for (const line of lines) {
          const match = line.match(/^([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
          if (match) {
            env.variables.push({
              name: match[1],
              required: !match[2].startsWith("#"),
              defaultValue: match[2].replace(/^["']|["']$/g, ""),
            });
          }
        }
      } catch { }
    }

    const configFiles = this.model.structure!.files.filter(f => f.type === "config");
    for (const file of configFiles.slice(0, 20)) {
      try {
        const content = await readFile(file.path, "utf-8");
        env.configs.push({
          path: file.relativePath,
          type: this.getConfigType(file.relativePath),
          content: JSON.parse(content),
        });
      } catch { }
    }
  }

  private getConfigType(path: string): ConfigFile["type"] {
    if (path.endsWith(".json")) return "json";
    if (path.endsWith(".yaml") || path.endsWith(".yml")) return "yaml";
    if (path.endsWith(".toml")) return "toml";
    if (path.endsWith(".js") || path.endsWith(".ts")) return "js";
    if (path.endsWith(".ini")) return "ini";
    return "env";
  }

  private async analyzeGit(): Promise<void> {
    const git = this.model.git!;
    try {
      const { execAsync } = await import("../../tools/terminal");
      const { stdout: branchOut } = await execAsync("git rev-parse --abbrev-ref HEAD", { cwd: this.projectRoot });
      git.branch = branchOut.trim();
      git.isRepo = true;

      const { stdout: remoteOut } = await execAsync("git config --get remote.origin.url", { cwd: this.projectRoot });
      git.remote = remoteOut.trim() || undefined;

      const { stdout: statusOut } = await execAsync("git status --porcelain", { cwd: this.projectRoot });
      git.uncommittedChanges = statusOut.trim().split("\n").filter(Boolean).length;

      const { stdout: branchesOut } = await execAsync("git branch -a", { cwd: this.projectRoot });
      git.branches = branchesOut.trim().split("\n").map(b => b.trim().replace(/^\*?\s*/, "")).filter(Boolean);

      const { stdout: logOut } = await execAsync("git log -1 --format=%H|%s|%an|%at", { cwd: this.projectRoot });
      const [hash, message, author, dateStr] = logOut.trim().split("|");
      if (hash) {
        git.lastCommit = {
          hash,
          message,
          author,
          date: parseInt(dateStr) * 1000,
          files: [],
        };
      }
    } catch {
      git.isRepo = false;
    }
  }

  getModel(): Partial<ProjectWorldModel> {
    return this.model;
  }
}

export function createWorldModel(projectRoot: string): WorldModelBuilder {
  return new WorldModelBuilder(projectRoot);
}
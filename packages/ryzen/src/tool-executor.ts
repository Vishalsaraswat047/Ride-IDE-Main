import { type ToolExecutor, type Skill, type ToolCategory } from "./types";

export interface ToolExecutorOptions {
  agentBridgeTools?: Record<string, (input: unknown) => Promise<{ ok: boolean; output?: string; error?: string }>>;
  browserExecutor?: BrowserExecutor;
  computerExecutor?: ComputerExecutor;
  rideExecutor?: RideExecutor;
  terminalExecutor?: TerminalExecutor;
  apiExecutor?: ApiExecutor;
}

export interface BrowserExecutor {
  open(url: string): Promise<{ success: boolean; output?: string; error?: string }>;
  navigate(url: string): Promise<{ success: boolean; output?: string; error?: string }>;
  click(selector: string, index?: number): Promise<{ success: boolean; output?: string; error?: string }>;
  type(selector: string, text: string): Promise<{ success: boolean; output?: string; error?: string }>;
  select(selector: string, value: string): Promise<{ success: boolean; output?: string; error?: string }>;
  scroll(direction: string): Promise<{ success: boolean; output?: string; error?: string }>;
  extract(selector?: string): Promise<{ success: boolean; output?: string; error?: string }>;
  screenshot(selector?: string, fullPage?: boolean): Promise<{ success: boolean; output?: string; error?: string }>;
  search(query: string, engine?: string): Promise<{ success: boolean; output?: string; error?: string }>;
  wait(selector?: string, timeout?: number): Promise<{ success: boolean; output?: string; error?: string }>;
  close(): Promise<{ success: boolean; output?: string; error?: string }>;
  status(): Promise<{ success: boolean; output?: unknown; error?: string }>;
}

export interface ComputerExecutor {
  openApp(app: string): Promise<{ success: boolean; output?: string; error?: string }>;
  closeApp(app: string): Promise<{ success: boolean; output?: string; error?: string }>;
  switchWindow(title: string): Promise<{ success: boolean; output?: string; error?: string }>;
  click(x: number, y: number): Promise<{ success: boolean; output?: string; error?: string }>;
  type(text: string): Promise<{ success: boolean; output?: string; error?: string }>;
  keypress(keys: string): Promise<{ success: boolean; output?: string; error?: string }>;
  scroll(direction: string, amount?: number): Promise<{ success: boolean; output?: string; error?: string }>;
  listFiles(path: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  readFile(path: string): Promise<{ success: boolean; output?: string; error?: string }>;
  writeFile(path: string, content: string): Promise<{ success: boolean; output?: string; error?: string }>;
  moveFile(from: string, to: string): Promise<{ success: boolean; output?: string; error?: string }>;
  deleteFile(path: string): Promise<{ success: boolean; output?: string; error?: string }>;
  screenshot(region?: unknown): Promise<{ success: boolean; output?: string; error?: string }>;
  organize(plan: unknown): Promise<{ success: boolean; output?: string; error?: string }>;
  calendarCreate(event: unknown): Promise<{ success: boolean; output?: string; error?: string }>;
}

export interface RideExecutor {
  readFile(path: string): Promise<{ success: boolean; output?: string; error?: string }>;
  writeFile(path: string, content: string): Promise<{ success: boolean; output?: string; error?: string }>;
  deleteFile(path: string): Promise<{ success: boolean; output?: string; error?: string }>;
  listFiles(path?: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  search(query: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  grep(pattern: string, path?: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  runTerminal(command: string, cwd?: string): Promise<{ success: boolean; output?: string; error?: string }>;
  git(op: string, arg?: string): Promise<{ success: boolean; output?: string; error?: string }>;
  preview(op: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  plan(type: string, framework?: string, styling?: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  scaffold(template: string): Promise<{ success: boolean; output?: string; error?: string }>;
  analyze(target: string, file?: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  planChanges(analysis: unknown): Promise<{ success: boolean; output?: unknown; error?: string }>;
  edit(plan: unknown): Promise<{ success: boolean; output?: string; error?: string }>;
  createFile(path: string, template: string, data?: unknown): Promise<{ success: boolean; output?: string; error?: string }>;
  analyzeStructure(files: unknown[]): Promise<{ success: boolean; output?: unknown; error?: string }>;
  planOrganization(structure: unknown, criteria: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  transform(data: unknown, format: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  createMessage(recipient: string, channel: string): Promise<{ success: boolean; output?: string; error?: string }>;
  parseSchedule(event: string, time: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
  chat(prompt: string): Promise<{ success: boolean; output?: string; error?: string }>;
  prepareDeploy(platform: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
}

export interface TerminalExecutor {
  run(command: string, cwd?: string, env?: Record<string, string>): Promise<{ success: boolean; output?: string; error?: string }>;
  setup(cwd?: string): Promise<{ success: boolean; output?: string; error?: string }>;
  verify(expected: string): Promise<{ success: boolean; output?: boolean; error?: string }>;
  deploy(platform: string, command: string): Promise<{ success: boolean; output?: string; error?: string }>;
  resolve(packageName: string): Promise<{ success: boolean; output?: unknown; error?: string }>;
}

export interface ApiExecutor {
  get(url: string, headers?: Record<string, string>): Promise<{ success: boolean; output?: unknown; error?: string }>;
  post(url: string, body: unknown, headers?: Record<string, string>): Promise<{ success: boolean; output?: unknown; error?: string }>;
  put(url: string, body: unknown, headers?: Record<string, string>): Promise<{ success: boolean; output?: unknown; error?: string }>;
  delete(url: string, headers?: Record<string, string>): Promise<{ success: boolean; output?: unknown; error?: string }>;
  graphql(url: string, query: string, variables?: unknown): Promise<{ success: boolean; output?: unknown; error?: string }>;
  send(url: string, payload: unknown): Promise<{ success: boolean; output?: unknown; error?: string }>;
}

export class RyzenToolExecutor implements ToolExecutor {
  private options: ToolExecutorOptions;
  private skillExecutors: Map<string, (action: string, inputs: Record<string, unknown>) => Promise<{ success: boolean; output?: unknown; error?: string }>> = new Map();

  constructor(options: ToolExecutorOptions = {}) {
    this.options = options;
    this.registerBuiltinExecutors();
  }

  private registerBuiltinExecutors(): void {
    if (this.options.browserExecutor) {
      this.skillExecutors.set("browser", this.createBrowserExecutor(this.options.browserExecutor));
    }
    if (this.options.computerExecutor) {
      this.skillExecutors.set("computer", this.createComputerExecutor(this.options.computerExecutor));
    }
    if (this.options.rideExecutor) {
      this.skillExecutors.set("ride", this.createRideExecutor(this.options.rideExecutor));
    }
    if (this.options.terminalExecutor) {
      this.skillExecutors.set("terminal", this.createTerminalExecutor(this.options.terminalExecutor));
    }
    if (this.options.apiExecutor) {
      this.skillExecutors.set("api", this.createApiExecutor(this.options.apiExecutor));
    }
  }

  private createBrowserExecutor(executor: BrowserExecutor) {
    return async (action: string, inputs: Record<string, unknown>) => {
      switch (action) {
        case "open": return executor.open(inputs.url as string);
        case "navigate": return executor.navigate(inputs.url as string);
        case "click": return executor.click(inputs.selector as string, inputs.index as number);
        case "type": return executor.type(inputs.selector as string, inputs.text as string);
        case "select": return executor.select(inputs.selector as string, inputs.value as string);
        case "scroll": return executor.scroll(inputs.direction as string);
        case "extract": return executor.extract(inputs.selector as string);
        case "screenshot": return executor.screenshot(inputs.selector as string, inputs.fullPage as boolean);
        case "search": return executor.search(inputs.query as string, inputs.engine as string);
        case "wait": return executor.wait(inputs.selector as string, inputs.timeout as number);
        case "close": return executor.close();
        case "status": return executor.status();
        default: return { success: false, error: `Unknown browser action: ${action}` };
      }
    };
  }

  private createComputerExecutor(executor: ComputerExecutor) {
    return async (action: string, inputs: Record<string, unknown>) => {
      switch (action) {
        case "open_app": return executor.openApp(inputs.app as string);
        case "close_app": return executor.closeApp(inputs.app as string);
        case "switch_window": return executor.switchWindow(inputs.title as string);
        case "click": return executor.click(inputs.x as number, inputs.y as number);
        case "type": return executor.type(inputs.text as string);
        case "keypress": return executor.keypress(inputs.keys as string);
        case "scroll": return executor.scroll(inputs.direction as string, inputs.amount as number);
        case "list_files": return executor.listFiles(inputs.path as string);
        case "read_file": return executor.readFile(inputs.path as string);
        case "write_file": return executor.writeFile(inputs.path as string, inputs.content as string);
        case "move_file": return executor.moveFile(inputs.from as string, inputs.to as string);
        case "delete_file": return executor.deleteFile(inputs.path as string);
        case "screenshot": return executor.screenshot(inputs.region);
        case "organize": return executor.organize(inputs.plan);
        case "calendar_create": return executor.calendarCreate(inputs.event);
        default: return { success: false, error: `Unknown computer action: ${action}` };
      }
    };
  }

  private createRideExecutor(executor: RideExecutor) {
    return async (action: string, inputs: Record<string, unknown>) => {
      switch (action) {
        case "read_file": return executor.readFile(inputs.path as string);
        case "write_file": return executor.writeFile(inputs.path as string, inputs.content as string);
        case "delete_file": return executor.deleteFile(inputs.path as string);
        case "list_files": return executor.listFiles(inputs.path as string);
        case "search": return executor.search(inputs.query as string);
        case "grep": return executor.grep(inputs.pattern as string, inputs.path as string);
        case "run_terminal": return executor.runTerminal(inputs.command as string, inputs.cwd as string);
        case "git": return executor.git(inputs.op as string, inputs.arg as string);
        case "preview": return executor.preview(inputs.op as string);
        case "plan": return executor.plan(inputs.type as string, inputs.framework as string, inputs.styling as string);
        case "scaffold": return executor.scaffold(inputs.template as string);
        case "analyze": return executor.analyze(inputs.target as string, inputs.file as string);
        case "plan_changes": return executor.planChanges(inputs.analysis);
        case "edit": return executor.edit(inputs.plan);
        case "create_file": return executor.createFile(inputs.path as string, inputs.template as string, inputs.data);
        case "analyze_structure": return executor.analyzeStructure(inputs.files as unknown[]);
        case "plan_organization": return executor.planOrganization(inputs.structure, inputs.criteria as string);
        case "transform": return executor.transform(inputs.data, inputs.format as string);
        case "create_message": return executor.createMessage(inputs.recipient as string, inputs.channel as string);
        case "parse_schedule": return executor.parseSchedule(inputs.event as string, inputs.time as string);
        case "chat": return executor.chat(inputs.prompt as string);
        case "prepare_deploy": return executor.prepareDeploy(inputs.platform as string);
        default: return { success: false, error: `Unknown ride action: ${action}` };
      }
    };
  }

  private createTerminalExecutor(executor: TerminalExecutor) {
    return async (action: string, inputs: Record<string, unknown>) => {
      switch (action) {
        case "run": return executor.run(inputs.command as string, inputs.cwd as string, inputs.env as Record<string, string>);
        case "setup": return executor.setup(inputs.cwd as string);
        case "verify": return executor.verify(inputs.expected as string);
        case "deploy": return executor.deploy(inputs.platform as string, inputs.command as string);
        case "resolve": return executor.resolve(inputs.package as string);
        default: return { success: false, error: `Unknown terminal action: ${action}` };
      }
    };
  }

  private createApiExecutor(executor: ApiExecutor) {
    return async (action: string, inputs: Record<string, unknown>) => {
      switch (action) {
        case "get": return executor.get(inputs.url as string, inputs.headers as Record<string, string>);
        case "post": return executor.post(inputs.url as string, inputs.body, inputs.headers as Record<string, string>);
        case "put": return executor.put(inputs.url as string, inputs.body, inputs.headers as Record<string, string>);
        case "delete": return executor.delete(inputs.url as string, inputs.headers as Record<string, string>);
        case "graphql": return executor.graphql(inputs.url as string, inputs.query as string, inputs.variables);
        case "send": return executor.send(inputs.url as string, inputs.payload);
        default: return { success: false, error: `Unknown api action: ${action}` };
      }
    };
  }

  async execute(skill: string, action: string, inputs: Record<string, unknown>): Promise<{ success: boolean; output?: unknown; error?: string }> {
    const executor = this.skillExecutors.get(skill);
    if (!executor) {
      return { success: false, error: `No executor for skill: ${skill}` };
    }

    try {
      return await executor(action, inputs);
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  registerSkillExecutor(skill: string, executor: (action: string, inputs: Record<string, unknown>) => Promise<{ success: boolean; output?: unknown; error?: string }>): void {
    this.skillExecutors.set(skill, executor);
  }

  hasSkill(skill: string): boolean {
    return this.skillExecutors.has(skill);
  }

  getAvailableSkills(): string[] {
    return Array.from(this.skillExecutors.keys());
  }
}

export function createToolExecutor(options: ToolExecutorOptions): RyzenToolExecutor {
  return new RyzenToolExecutor(options);
}
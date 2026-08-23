import { ToolDefinition, ToolName, ToolContext, ToolResult } from "./types";

export class ToolRegistry {
  private tools = new Map<ToolName, ToolDefinition>();
  private categoryIndex = new Map<string, ToolName[]>();

  register(tool: ToolDefinition): void {
    if (this.tools.has(tool.name)) {
      console.warn(`Tool ${tool.name} already registered, overwriting`);
    }
    this.tools.set(tool.name, tool);
    const category = tool.category;
    if (!this.categoryIndex.has(category)) {
      this.categoryIndex.set(category, []);
    }
    this.categoryIndex.get(category)!.push(tool.name);
  }

  get(name: ToolName): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  getByCategory(category: string): ToolName[] {
    return this.categoryIndex.get(category) || [];
  }

  listAll(): ToolName[] {
    return Array.from(this.tools.keys());
  }

  listByCategories(categories: string[]): ToolName[] {
    const result: ToolName[] = [];
    for (const cat of categories) {
      result.push(...this.getByCategory(cat));
    }
    return result;
  }

  has(name: ToolName): boolean {
    return this.tools.has(name);
  }

  async execute(name: ToolName, args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        callId: `call_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        success: false,
        error: `Tool ${name} not found`,
        durationMs: 0,
      };
    }

    const startTime = Date.now();
    try {
      // Cast args to the expected type for the tool
      const result = await tool.execute(args as any, context);
      return {
        ...result,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        callId: `call_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        durationMs: Date.now() - startTime,
      };
    }
  }

  getAvailableTools(capabilities: { canUseBrowser: boolean; canUseComputer: boolean; canUseGitHub: boolean; canDeploy: boolean }): ToolName[] {
    const available: ToolName[] = [];

    available.push(...this.getByCategory("files"));
    available.push(...this.getByCategory("terminal"));

    if (capabilities.canUseBrowser) {
      available.push(...this.getByCategory("browser"));
    }
    if (capabilities.canUseComputer) {
      available.push(...this.getByCategory("system"));
    }
    if (capabilities.canUseGitHub) {
      available.push(...this.getByCategory("github"));
    }
    if (capabilities.canDeploy) {
      available.push(...this.getByCategory("deploy"));
    }

    return available;
  }
}

export const toolRegistry = new ToolRegistry();
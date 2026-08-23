import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type Skill, type SkillRegistry, type ToolCategory, type RiskLevel, SkillSchema, SkillRegistrySchema } from "./types";
import * as fs from "fs/promises";
import * as path from "path";

const BUILTIN_SKILLS: Skill[] = [
  {
    name: "web-design-guidelines",
    description: "Web design guidelines and best practices for creating beautiful, accessible, and performant web interfaces",
    category: "web",
    version: "1.0.0",
    inputs: {
      query: { type: "string", description: "Design question or topic", required: true },
      context: { type: "object", description: "Project context", required: false },
    },
    actions: [
      { name: "get_guidelines", description: "Get design guidelines for a topic", parameters: { topic: "string" }, returns: { type: "string", description: "Design guidelines" } },
      { name: "check_accessibility", description: "Check accessibility compliance", parameters: { html: "string" }, returns: { type: "object", description: "Accessibility report" } },
      { name: "get_color_palette", description: "Get color palette recommendations", parameters: { brand: "string", mood: "string" }, returns: { type: "object", description: "Color palette" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["guidelines_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { capabilities: ["design_guidelines", "accessibility", "color_theory", "typography", "spacing", "layout"] },
  },
  {
    name: "tailwind-4-docs",
    description: "Tailwind CSS v4 documentation and best practices",
    category: "web",
    version: "1.0.0",
    inputs: {
      query: { type: "string", description: "Tailwind CSS question", required: true },
      version: { type: "string", description: "Tailwind version", required: false, default: "v4" },
    },
    actions: [
      { name: "get_docs", description: "Get Tailwind CSS documentation", parameters: { topic: "string" }, returns: { type: "string", description: "Documentation" } },
      { name: "get_examples", description: "Get code examples", parameters: { component: "string" }, returns: { type: "string", description: "Code examples" } },
      { name: "migrate_v3_to_v4", description: "Get migration guide", parameters: { code: "string" }, returns: { type: "string", description: "Migration guide" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["docs_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { capabilities: ["tailwind_v4", "migration", "components", "utilities", "configuration"] },
  },
  {
    name: "shadcn-ui",
    description: "shadcn/ui component library - accessible components with Radix UI and Tailwind CSS",
    category: "web",
    version: "1.0.0",
    inputs: {
      component: { type: "string", description: "Component name", required: true },
      action: { type: "string", enum: ["get_code", "get_examples", "get_docs", "customize"], description: "Action to perform", required: true },
      props: { type: "object", description: "Component props", required: false },
    },
    actions: [
      { name: "get_component", description: "Get component code", parameters: { component: "string" }, returns: { type: "string", description: "Component code" } },
      { name: "get_examples", description: "Get usage examples", parameters: { component: "string" }, returns: { type: "string", description: "Examples" } },
      { name: "get_docs", description: "Get documentation", parameters: { component: "string" }, returns: { type: "string", description: "Documentation" } },
      { name: "customize", description: "Customize component", parameters: { component: "string", modifications: "object" }, returns: { type: "string", description: "Customized component" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["component_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { capabilities: ["components", "patterns", "theming", "accessibility", "forms", "layout"] },
  },
  {
    name: "galaxy",
    description: "Galaxy (uiverse.io) - 3,800+ community UI components from uiverse.io",
    category: "web",
    version: "1.0.0",
    inputs: {
      query: { type: "string", description: "Search query", required: true },
      category: { type: "string", description: "Component category", required: false },
      framework: { type: "string", description: "Target framework", required: false },
    },
    actions: [
      { name: "search", description: "Search components", parameters: { query: "string", category: "string?", limit: "number?" }, returns: { type: "array", description: "Search results" } },
      { name: "get_component", description: "Get component code", parameters: { id: "string", framework: "string?" }, returns: { type: "object", description: "Component code" } },
      { name: "get_categories", description: "Get categories", parameters: {}, returns: { type: "array", description: "Categories" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["results_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "array", error: "string?" } },
    metadata: { capabilities: ["search", "components", "categories", "code_generation", "framework_adaptation"] },
  },
  {
    name: "ui-libraries",
    description: "UI Libraries integration for web generation - MagicUI, shadcn/ui, Galaxy, Radix UI, etc.",
    category: "web",
    version: "1.0.0",
    inputs: {
      task: { type: "string", description: "Web generation task", required: true },
      library: { type: "string", enum: ["auto", "magicui", "shadcn", "galaxy", "radix", "headless", "daisyui", "flowbite", "tailwindui", "daisyui", "acernity"], description: "UI library to use", required: false, default: "auto" },
      requirements: { type: "object", description: "Requirements", required: false },
    },
    actions: [
      { name: "list_libraries", description: "List available UI libraries", parameters: {}, returns: { type: "array", description: "Available libraries" } },
      { name: "search_components", description: "Search components across libraries", parameters: { query: "string", filters: "object?" }, returns: { type: "array", description: "Components" } },
      { name: "generate_with_library", description: "Generate code using library", parameters: { library: "string", requirements: "object", component: "string?" }, returns: { type: "object", description: "Generated code" } },
      { name: "get_library_info", description: "Get library info", parameters: { library: "string" }, returns: { type: "object", description: "Library info" } },
    ],
    tools: ["browser", "ride"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }, { tool: "ride", riskLevel: "medium", requiresConfirmation: true }],
    validation: { preConditions: [], postConditions: ["code_generated"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "frodge" },
    outputSchema: { type: "object", properties: { success: "boolean", code: "string", files: "array", error: "string?" } },
    metadata: { capabilities: ["web_generation", "library_selection", "component_generation", "theming", "accessibility"] },
  },
  {
    name: "browser",
    description: "Full browser automation - navigate, click, type, extract, screenshot",
    category: "browser",
    version: "1.0.0",
    inputs: {
      url: { type: "string", description: "URL to navigate to", required: true },
      selector: { type: "string", description: "CSS selector for element interactions", required: false },
      text: { type: "string", description: "Text to type", required: false },
      direction: { type: "string", description: "Scroll direction", required: false },
    },
    actions: [
      { name: "open", description: "Open a URL in browser", parameters: { url: "string" }, returns: { type: "string", description: "Page status" } },
      { name: "navigate", description: "Navigate to URL", parameters: { url: "string" }, returns: { type: "string", description: "Page status" } },
      { name: "click", description: "Click element", parameters: { selector: "string", index: "number?" }, returns: { type: "string", description: "Click result" } },
      { name: "type", description: "Type text into element", parameters: { selector: "string", text: "string" }, returns: { type: "string", description: "Type result" } },
      { name: "select", description: "Select option from dropdown", parameters: { selector: "string", value: "string" }, returns: { type: "string", description: "Select result" } },
      { name: "scroll", description: "Scroll page", parameters: { direction: "down|up|top|bottom" }, returns: { type: "string", description: "Scroll result" } },
      { name: "extract", description: "Extract content from page", parameters: { selector: "string?" }, returns: { type: "string", description: "Extracted content" } },
      { name: "screenshot", description: "Take screenshot", parameters: { selector: "string?", fullPage: "boolean?" }, returns: { type: "string", description: "Screenshot path" } },
      { name: "search", description: "Search on page or search engine", parameters: { query: "string", engine: "google|duckduckgo|bing?" }, returns: { type: "string", description: "Search results" } },
      { name: "wait", description: "Wait for element or timeout", parameters: { selector: "string?", timeout: "number?" }, returns: { type: "string", description: "Wait result" } },
      { name: "close", description: "Close browser", parameters: {}, returns: { type: "string", description: "Close result" } },
      { name: "status", description: "Get browser status", parameters: {}, returns: { type: "object", description: "Browser status" } },
    ],
    tools: ["browser"],
    permissions: [
      { tool: "browser", riskLevel: "low", requiresConfirmation: false },
    ],
    validation: {
      preConditions: ["browser_available"],
      postConditions: ["action_completed"],
    },
    errorHandling: {
      retryableErrors: ["timeout", "element_not_found", "navigation_failed"],
      fallbackActions: ["retry_with_wait", "use_vision_fallback"],
      escalation: "local_model",
    },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { headless: true, viewport: "1280x720" },
  },
  {
    name: "computer",
    description: "Desktop automation - apps, windows, files, keyboard, mouse",
    category: "computer",
    version: "1.0.0",
    inputs: {
      app: { type: "string", description: "Application name or path", required: false },
      path: { type: "string", description: "File or directory path", required: false },
      keys: { type: "string", description: "Keyboard shortcut", required: false },
      coordinates: { type: "object", description: "Screen coordinates", required: false },
    },
    actions: [
      { name: "open_app", description: "Open desktop application", parameters: { app: "string" }, returns: { type: "string", description: "App status" } },
      { name: "close_app", description: "Close application", parameters: { app: "string" }, returns: { type: "string", description: "Close result" } },
      { name: "switch_window", description: "Switch to window", parameters: { title: "string" }, returns: { type: "string", description: "Switch result" } },
      { name: "click", description: "Click at coordinates", parameters: { x: "number", y: "number" }, returns: { type: "string", description: "Click result" } },
      { name: "type", description: "Type text", parameters: { text: "string" }, returns: { type: "string", description: "Type result" } },
      { name: "keypress", description: "Press keyboard shortcut", parameters: { keys: "string" }, returns: { type: "string", description: "Keypress result" } },
      { name: "scroll", description: "Scroll in active window", parameters: { direction: "string", amount: "number?" }, returns: { type: "string", description: "Scroll result" } },
      { name: "list_files", description: "List files in directory", parameters: { path: "string" }, returns: { type: "array", description: "File list" } },
      { name: "read_file", description: "Read file content", parameters: { path: "string" }, returns: { type: "string", description: "File content" } },
      { name: "write_file", description: "Write file content", parameters: { path: "string", content: "string" }, returns: { type: "string", description: "Write result" } },
      { name: "move_file", description: "Move/rename file", parameters: { from: "string", to: "string" }, returns: { type: "string", description: "Move result" } },
      { name: "delete_file", description: "Delete file", parameters: { path: "string" }, returns: { type: "string", description: "Delete result" } },
      { name: "screenshot", description: "Take screen screenshot", parameters: { region: "object?" }, returns: { type: "string", description: "Screenshot path" } },
      { name: "organize", description: "Organize files by plan", parameters: { plan: "object" }, returns: { type: "string", description: "Organization result" } },
      { name: "calendar_create", description: "Create calendar event", parameters: { event: "object" }, returns: { type: "string", description: "Event created" } },
    ],
    tools: ["computer"],
    permissions: [
      { tool: "computer", riskLevel: "medium", requiresConfirmation: true },
    ],
    validation: {
      preConditions: ["os_accessibility_enabled"],
      postConditions: ["action_completed"],
    },
    errorHandling: {
      retryableErrors: ["app_not_found", "window_not_found", "permission_denied"],
      fallbackActions: ["use_vision_fallback", "retry_with_accessibility"],
      escalation: "local_model",
    },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { requiresAccessibility: true },
  },
  {
    name: "ride",
    description: "RIDE IDE integration - files, code, terminal, git, preview, debug",
    category: "ride",
    version: "1.0.0",
    inputs: {
      path: { type: "string", description: "File path", required: false },
      content: { type: "string", description: "File content", required: false },
      command: { type: "string", description: "Terminal command", required: false },
      query: { type: "string", description: "Search query", required: false },
    },
    actions: [
      { name: "read_file", description: "Read file from workspace", parameters: { path: "string" }, returns: { type: "string", description: "File content" } },
      { name: "write_file", description: "Write file to workspace", parameters: { path: "string", content: "string" }, returns: { type: "string", description: "Write result" } },
      { name: "delete_file", description: "Delete file", parameters: { path: "string" }, returns: { type: "string", description: "Delete result" } },
      { name: "list_files", description: "List workspace files", parameters: { path: "string?" }, returns: { type: "array", description: "File list" } },
      { name: "search", description: "Search codebase", parameters: { query: "string" }, returns: { type: "array", description: "Search results" } },
      { name: "grep", description: "Regex search in codebase", parameters: { pattern: "string", path: "string?" }, returns: { type: "array", description: "Matches" } },
      { name: "run_terminal", description: "Run terminal command", parameters: { command: "string", cwd: "string?" }, returns: { type: "string", description: "Command output" } },
      { name: "git", description: "Git operations", parameters: { op: "string", arg: "string?" }, returns: { type: "string", description: "Git result" } },
      { name: "preview", description: "Control preview server", parameters: { op: "status|start|stop" }, returns: { type: "object", description: "Preview status" } },
      { name: "plan", description: "Plan project structure", parameters: { type: "string", framework: "string?", styling: "string?" }, returns: { type: "object", description: "Project plan" } },
      { name: "scaffold", description: "Scaffold project from template", parameters: { template: "string" }, returns: { type: "string", description: "Scaffold result" } },
      { name: "analyze", description: "Analyze code files", parameters: { target: "string", file: "string?" }, returns: { type: "object", description: "Analysis result" } },
      { name: "plan_changes", description: "Plan code changes", parameters: { analysis: "object" }, returns: { type: "object", description: "Change plan" } },
      { name: "edit", description: "Apply code edits", parameters: { plan: "object" }, returns: { type: "string", description: "Edit result" } },
      { name: "create_file", description: "Create file from template", parameters: { path: "string", template: "string", data: "object?" }, returns: { type: "string", description: "File created" } },
      { name: "analyze_structure", description: "Analyze file structure", parameters: { files: "array" }, returns: { type: "object", description: "Structure analysis" } },
      { name: "plan_organization", description: "Plan file organization", parameters: { structure: "object", criteria: "string" }, returns: { type: "object", description: "Organization plan" } },
      { name: "transform", description: "Transform data format", parameters: { data: "unknown", format: "string" }, returns: { type: "unknown", description: "Transformed data" } },
      { name: "create_message", description: "Create message draft", parameters: { recipient: "string", channel: "string" }, returns: { type: "string", description: "Message draft" } },
      { name: "parse_schedule", description: "Parse natural language schedule", parameters: { event: "string", time: "string" }, returns: { type: "object", description: "Parsed schedule" } },
      { name: "chat", description: "Chat response", parameters: { prompt: "string" }, returns: { type: "string", description: "Response" } },
      { name: "prepare_deploy", description: "Prepare deployment config", parameters: { platform: "string" }, returns: { type: "object", description: "Deploy config" } },
    ],
    tools: ["read", "write", "delete", "list", "search", "grep", "bash", "git", "preview"],
    permissions: [
      { tool: "read", riskLevel: "low", requiresConfirmation: false },
      { tool: "write", riskLevel: "medium", requiresConfirmation: true },
      { tool: "delete", riskLevel: "high", requiresConfirmation: true },
      { tool: "bash", riskLevel: "medium", requiresConfirmation: true },
      { tool: "git", riskLevel: "medium", requiresConfirmation: true },
    ],
    validation: {
      preConditions: ["workspace_open"],
      postConditions: ["action_completed"],
    },
    errorHandling: {
      retryableErrors: ["file_not_found", "permission_denied", "command_failed"],
      fallbackActions: ["retry_with_sudo", "check_permissions"],
      escalation: "frodge",
    },
    outputSchema: { type: "object", properties: { success: "boolean", data: "unknown", error: "string?" } },
    metadata: { privileged: true },
  },
  {
    name: "terminal",
    description: "Terminal/shell command execution",
    category: "terminal",
    version: "1.0.0",
    inputs: {
      command: { type: "string", description: "Command to run", required: true },
      cwd: { type: "string", description: "Working directory", required: false },
      env: { type: "object", description: "Environment variables", required: false },
    },
    actions: [
      { name: "run", description: "Run shell command", parameters: { command: "string", cwd: "string?", env: "object?" }, returns: { type: "string", description: "Command output" } },
      { name: "setup", description: "Setup environment", parameters: { cwd: "string?" }, returns: { type: "string", description: "Setup result" } },
      { name: "verify", description: "Verify command output", parameters: { expected: "string" }, returns: { type: "boolean", description: "Verification result" } },
      { name: "deploy", description: "Deploy application", parameters: { platform: "string", command: "string" }, returns: { type: "string", description: "Deploy result" } },
      { name: "resolve", description: "Resolve package info", parameters: { package: "string" }, returns: { type: "object", description: "Package info" } },
    ],
    tools: ["bash"],
    permissions: [
      { tool: "bash", riskLevel: "medium", requiresConfirmation: true },
    ],
    validation: {
      preConditions: ["shell_available"],
      postConditions: ["command_completed"],
    },
    errorHandling: {
      retryableErrors: ["command_not_found", "permission_denied", "timeout"],
      fallbackActions: ["check_path", "retry_with_full_path"],
      escalation: "local_model",
    },
    outputSchema: { type: "object", properties: { success: "boolean", stdout: "string", stderr: "string", code: "number" } },
    metadata: { shell: "auto" },
  },
  {
    name: "api",
    description: "API interactions - REST, GraphQL, webhooks",
    category: "api",
    version: "1.0.0",
    inputs: {
      url: { type: "string", description: "API endpoint", required: true },
      method: { type: "string", description: "HTTP method", required: false },
      headers: { type: "object", description: "Request headers", required: false },
      body: { type: "object", description: "Request body", required: false },
    },
    actions: [
      { name: "get", description: "GET request", parameters: { url: "string", headers: "object?" }, returns: { type: "object", description: "Response" } },
      { name: "post", description: "POST request", parameters: { url: "string", body: "object", headers: "object?" }, returns: { type: "object", description: "Response" } },
      { name: "put", description: "PUT request", parameters: { url: "string", body: "object", headers: "object?" }, returns: { type: "object", description: "Response" } },
      { name: "delete", description: "DELETE request", parameters: { url: "string", headers: "object?" }, returns: { type: "object", description: "Response" } },
      { name: "graphql", description: "GraphQL query/mutation", parameters: { url: "string", query: "string", variables: "object?" }, returns: { type: "object", description: "Response" } },
      { name: "send", description: "Send webhook/message", parameters: { url: "string", payload: "object" }, returns: { type: "object", description: "Response" } },
    ],
    tools: ["api"],
    permissions: [
      { tool: "api", riskLevel: "high", requiresConfirmation: true },
    ],
    validation: {
      preConditions: ["network_available", "valid_endpoint"],
      postConditions: ["response_received"],
    },
    errorHandling: {
      retryableErrors: ["timeout", "network_error", "rate_limited", "5xx"],
      fallbackActions: ["retry_with_backoff", "use_alternative_endpoint"],
      escalation: "ryzen",
    },
    outputSchema: { type: "object", properties: { success: "boolean", data: "object", status: "number", error: "string?" } },
    metadata: { timeout: 30000 },
  },
  {
    name: "memory",
    description: "Memory management - task, project, user, workflow, skill memory",
    category: "memory",
    version: "1.0.0",
    inputs: {
      key: { type: "string", description: "Memory key", required: true },
      value: { type: "unknown", description: "Value to store", required: false },
      layer: { type: "string", description: "Memory layer", required: false },
    },
    actions: [
      { name: "store", description: "Store value in memory", parameters: { key: "string", value: "unknown", layer: "task|project|user|workflow|skill" }, returns: { type: "string", description: "Store result" } },
      { name: "retrieve", description: "Retrieve value from memory", parameters: { key: "string", layer: "task|project|user|workflow|skill" }, returns: { type: "unknown", description: "Retrieved value" } },
      { name: "delete", description: "Delete from memory", parameters: { key: "string", layer: "task|project|user|workflow|skill" }, returns: { type: "string", description: "Delete result" } },
      { name: "list", description: "List memory keys", parameters: { layer: "task|project|user|workflow|skill" }, returns: { type: "array", description: "Keys" } },
      { name: "clear", description: "Clear memory layer", parameters: { layer: "task|project|user|workflow|skill" }, returns: { type: "string", description: "Clear result" } },
    ],
    tools: ["memory"],
    permissions: [
      { tool: "memory", riskLevel: "low", requiresConfirmation: false },
    ],
    validation: {
      preConditions: [],
      postConditions: ["operation_completed"],
    },
    errorHandling: {
      retryableErrors: [],
      fallbackActions: [],
      escalation: "deterministic",
    },
    outputSchema: { type: "object", properties: { success: "boolean", data: "unknown" } },
    metadata: { persistent: true },
  },
];
 
const ADVANCED_SKILLS: Skill[] = [
  {
    name: "web-design-guidelines",
    description: "Web design guidelines and best practices for creating beautiful, accessible, and performant web interfaces",
    category: "web",
    version: "1.0.0",
    inputs: {
      query: { type: "string", description: "Design question or topic", required: true },
      context: { type: "object", description: "Project context", required: false },
    },
    actions: [
      { name: "get_guidelines", description: "Get design guidelines for a topic", parameters: { topic: "string" }, returns: { type: "string", description: "Design guidelines" } },
      { name: "check_accessibility", description: "Check accessibility compliance", parameters: { html: "string" }, returns: { type: "object", description: "Accessibility report" } },
      { name: "get_color_palette", description: "Get color palette recommendations", parameters: { brand: "string", mood: "string" }, returns: { type: "object", description: "Color palette" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["guidelines_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { capabilities: ["design_guidelines", "accessibility", "color_theory", "typography", "spacing", "layout"] },
  },
  {
    name: "tailwind-4-docs",
    description: "Tailwind CSS v4 documentation and best practices",
    category: "web",
    version: "1.0.0",
    inputs: {
      query: { type: "string", description: "Tailwind CSS question", required: true },
      version: { type: "string", description: "Tailwind version", required: false, default: "v4" },
    },
    actions: [
      { name: "get_docs", description: "Get Tailwind CSS documentation", parameters: { topic: "string" }, returns: { type: "string", description: "Documentation" } },
      { name: "get_examples", description: "Get code examples", parameters: { component: "string" }, returns: { type: "string", description: "Examples" } },
      { name: "migrate_v3_to_v4", description: "Get migration guide", parameters: { code: "string" }, returns: { type: "string", description: "Migration guide" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["docs_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { capabilities: ["tailwind_v4", "migration", "components", "utilities", "configuration"] },
  },
  {
    name: "shadcn-ui",
    description: "shadcn/ui component library - accessible components with Radix UI and Tailwind CSS",
    category: "web",
    version: "1.0.0",
    inputs: {
      component: { type: "string", description: "Component name", required: true },
      action: { type: "string", enum: ["get_code", "get_examples", "get_docs", "customize"], description: "Action to perform", required: true },
      props: { type: "object", description: "Component props", required: false },
    },
    actions: [
      { name: "get_component", description: "Get component code", parameters: { component: "string" }, returns: { type: "string", description: "Component code" } },
      { name: "get_examples", description: "Get usage examples", parameters: { component: "string" }, returns: { type: "string", description: "Examples" } },
      { name: "get_docs", description: "Get documentation", parameters: { component: "string" }, returns: { type: "string", description: "Documentation" } },
      { name: "customize", description: "Customize component", parameters: { component: "string", modifications: "object" }, returns: { type: "object", description: "Customized component" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["component_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "string", error: "string?" } },
    metadata: { capabilities: ["components", "patterns", "theming", "accessibility", "forms", "layout"] },
  },
  {
    name: "galaxy",
    description: "Galaxy (uiverse.io) - 3,800+ community UI components from uiverse.io",
    category: "web",
    version: "1.0.0",
    inputs: {
      query: { type: "string", description: "Search query", required: true },
      category: { type: "string", description: "Component category", required: false },
      framework: { type: "string", description: "Target framework", required: false },
    },
    actions: [
      { name: "search", description: "Search components", parameters: { query: "string", category: "string?", limit: "number?" }, returns: { type: "array", description: "Search results" } },
      { name: "get_component", description: "Get component code", parameters: { id: "string", framework: "string?" }, returns: { type: "object", description: "Component code" } },
      { name: "get_categories", description: "Get categories", parameters: {}, returns: { type: "array", description: "Categories" } },
    ],
    tools: ["browser"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }],
    validation: { preConditions: [], postConditions: ["results_provided"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "local_model" },
    outputSchema: { type: "object", properties: { success: "boolean", data: "array", error: "string?" } },
    metadata: { capabilities: ["search", "components", "categories", "code_generation", "framework_adaptation"] },
  },
  {
    name: "ui-libraries",
    description: "UI Libraries integration for web generation - MagicUI, shadcn/ui, Galaxy, Radix UI, etc.",
    category: "web",
    version: "1.0.0",
    inputs: {
      task: { type: "string", description: "Web generation task", required: true },
      library: { type: "string", enum: ["auto", "magicui", "shadcn", "galaxy", "radix", "headless", "daisyui", "flowbite", "tailwindui", "daisyui", "acernity"], description: "UI library to use", required: false, default: "auto" },
      requirements: { type: "object", description: "Requirements", required: false },
    },
    actions: [
      { name: "list_libraries", description: "List available UI libraries", parameters: {}, returns: { type: "array", description: "Available libraries" } },
      { name: "search_components", description: "Search components across libraries", parameters: { query: "string", filters: "object?" }, returns: { type: "array", description: "Components" } },
      { name: "generate_with_library", description: "Generate code using library", parameters: { library: "string", requirements: "object", component: "string?" }, returns: { type: "object", description: "Generated code" } },
      { name: "get_library_info", description: "Get library info", parameters: { library: "string" }, returns: { type: "object", description: "Library info" } },
    ],
    tools: ["browser", "ride"],
    permissions: [{ tool: "browser", riskLevel: "low", requiresConfirmation: false }, { tool: "ride", riskLevel: "medium", requiresConfirmation: true }],
    validation: { preConditions: [], postConditions: ["code_generated"] },
    errorHandling: { retryableErrors: [], fallbackActions: [], escalation: "frodge" },
    outputSchema: { type: "object", properties: { success: "boolean", code: "string", files: "array", error: "string?" } },
    metadata: { capabilities: ["web_generation", "library_selection", "component_generation", "theming", "accessibility"] },
  },
  {
    name: "frodge",
    description: "FROGDE - Advanced code intelligence for generation, analysis, refactoring, and debugging",
    category: "ride",
    version: "1.0.0",
    inputs: {
      taskType: { type: "string", description: "Type of code task: plan|scaffold|generate|modify|analyze|refactor|test|debug", required: true },
      context: { type: "object", description: "Project context: framework, language, styling, database, auth, existingCode, fileStructure", required: true },
      prompt: { type: "string", description: "Specific task prompt", required: true },
      outputFormat: { type: "string", description: "Output format: files|diff|plan|analysis", required: false },
      mode: { type: "string", description: "Execution mode: precise|creative|minimal|comprehensive", required: false },
    },
    actions: [
      { name: "plan", description: "Create detailed implementation plan", parameters: { context: "object", requirements: "string[]" }, returns: { type: "object", description: "Implementation plan with steps, files, dependencies" } },
      { name: "scaffold", description: "Scaffold project structure and boilerplate", parameters: { context: "object", templates: "string[]" }, returns: { type: "object", description: "Generated files with paths and content" } },
      { name: "generate", description: "Generate code for features/components", parameters: { context: "object", specification: "string", files: "string[]" }, returns: { type: "object", description: "Generated code files" } },
      { name: "modify", description: "Modify existing code with precision", parameters: { files: "string[]", changes: "object", mode: "string" }, returns: { type: "object", description: "Modified files with diffs" } },
      { name: "analyze", description: "Deep code analysis", parameters: { target: "string", scope: "string", includeTests: "boolean", includeConfigs: "boolean" }, returns: { type: "object", description: "Analysis results: structure, patterns, issues, metrics" } },
      { name: "refactor", description: "Refactor code with safety", parameters: { target: "string", pattern: "string", safetyChecks: "string[]" }, returns: { type: "object", description: "Refactored code with diffs" } },
      { name: "test", description: "Generate comprehensive tests", parameters: { target: "string", framework: "string", coverage: "string" }, returns: { type: "object", description: "Generated test files" } },
      { name: "debug", description: "Debug and find root cause", parameters: { error: "string", logs: "string", codebase: "object" }, returns: { type: "object", description: "Root cause analysis and fix suggestions" } },
      { name: "review", description: "Code review with best practices", parameters: { files: "string[]", standards: "string[]" }, returns: { type: "object", description: "Review findings and suggestions" } },
    ],
    tools: ["ride", "terminal"],
    permissions: [
      { tool: "ride", riskLevel: "medium", requiresConfirmation: true },
      { tool: "terminal", riskLevel: "medium", requiresConfirmation: true },
    ],
    validation: {
      preConditions: ["workspace_open", "frodge_endpoint_configured"],
      postConditions: ["code_generated", "tests_pass", "build_succeeds"],
    },
    errorHandling: {
      retryableErrors: ["timeout", "model_error", "context_too_large"],
      fallbackActions: ["reduce_context", "fallback_to_local_model", "split_task"],
      escalation: "ryzen",
    },
    outputSchema: { type: "object", properties: { success: "boolean", files: "object", diffs: "array", analysis: "object", tests: "array", error: "string?" } },
    metadata: { 
      expertModel: "frodge",
      capabilities: ["code_generation", "code_analysis", "refactoring", "testing", "debugging", "architecture_design"],
      contextWindow: 128000,
    },
  },
  {
    name: "code_intelligence",
    description: "Code intelligence - semantic analysis, call graphs, dependency tracking, impact analysis",
    category: "ride",
    version: "1.0.0",
    inputs: {
      projectRoot: { type: "string", description: "Project root directory", required: true },
      language: { type: "string", description: "Primary language", required: false },
    },
    actions: [
      { name: "build_index", description: "Build semantic code index", parameters: { projectRoot: "string", incremental: "boolean?" }, returns: { type: "object", description: "Index build status" } },
      { name: "find_references", description: "Find all references to symbol", parameters: { symbol: "string", file: "string?" }, returns: { type: "array", description: "Reference locations" } },
      { name: "get_call_graph", description: "Get function call graph", parameters: { function: "string", depth: "number?" }, returns: { type: "object", description: "Call graph" } },
      { name: "get_dependencies", description: "Get file/module dependencies", parameters: { file: "string" }, returns: { type: "object", description: "Dependency graph" } },
      { name: "analyze_impact", description: "Analyze impact of changes", parameters: { files: "string[]", changeType: "string" }, returns: { type: "object", description: "Impact analysis" } },
      { name: "find_similar", description: "Find similar code patterns", parameters: { code: "string", threshold: "number?" }, returns: { type: "array", description: "Similar code snippets" } },
      { name: "get_metrics", description: "Get code metrics", parameters: { scope: "string", metrics: "string[]" }, returns: { type: "object", description: "Code metrics" } },
    ],
    tools: ["ride", "terminal"],
    permissions: [
      { tool: "ride", riskLevel: "low", requiresConfirmation: false },
    ],
    validation: {
      preConditions: ["workspace_open"],
      postConditions: ["analysis_complete"],
    },
    errorHandling: {
      retryableErrors: ["index_not_ready", "timeout"],
      fallbackActions: ["rebuild_index", "partial_analysis"],
      escalation: "local_model",
    },
    outputSchema: { type: "object", properties: { success: "boolean", data: "unknown", error: "string?" } },
    metadata: { 
      capabilities: ["semantic_indexing", "call_graphs", "dependency_analysis", "impact_analysis", "pattern_matching"],
    },
  },
  {
    name: "testing",
    description: "Advanced testing - generation, execution, coverage, mutation testing",
    category: "ride",
    version: "1.0.0",
    inputs: {
      projectRoot: { type: "string", description: "Project root", required: true },
      framework: { type: "string", description: "Test framework", required: false },
    },
    actions: [
      { name: "generate_unit", description: "Generate unit tests", parameters: { files: "string[]", framework: "string", coverage: "string" }, returns: { type: "object", description: "Generated test files" } },
      { name: "generate_integration", description: "Generate integration tests", parameters: { targets: "string[]", framework: "string" }, returns: { type: "object", description: "Generated test files" } },
      { name: "generate_e2e", description: "Generate E2E tests", parameters: { flows: "string[]", framework: "string" }, returns: { type: "object", description: "Generated test files" } },
      { name: "run", description: "Run tests with options", parameters: { command: "string", coverage: "boolean", watch: "boolean" }, returns: { type: "object", description: "Test results" } },
      { name: "coverage", description: "Get coverage report", parameters: { format: "string", threshold: "number?" }, returns: { type: "object", description: "Coverage report" } },
      { name: "mutation", description: "Run mutation testing", parameters: { files: "string[]", mutators: "string[]" }, returns: { type: "object", description: "Mutation test results" } },
      { name: "flakiness", description: "Detect flaky tests", parameters: { runs: "number" }, returns: { type: "object", description: "Flakiness report" } },
    ],
    tools: ["ride", "terminal"],
    permissions: [
      { tool: "ride", riskLevel: "medium", requiresConfirmation: true },
      { tool: "terminal", riskLevel: "medium", requiresConfirmation: true },
    ],
    validation: {
      preConditions: ["workspace_open", "test_framework_configured"],
      postConditions: ["tests_generated", "tests_pass"],
    },
    errorHandling: {
      retryableErrors: ["test_failure", "timeout", "flaky_test"],
      fallbackActions: ["retry_failed", "isolate_flaky", "reduce_scope"],
      escalation: "frodge",
    },
    outputSchema: { type: "object", properties: { success: "boolean", results: "object", coverage: "object", error: "string?" } },
    metadata: { 
      capabilities: ["unit_testing", "integration_testing", "e2e_testing", "mutation_testing", "coverage_analysis"],
    },
  },
  {
    name: "debugging",
    description: "Advanced debugging - breakpoints, watch expressions, call stacks, time-travel",
    category: "ride",
    version: "1.0.0",
    inputs: {
      projectRoot: { type: "string", description: "Project root", required: true },
      debugConfig: { type: "object", description: "Debug configuration", required: false },
    },
    actions: [
      { name: "start_session", description: "Start debug session", parameters: { config: "object" }, returns: { type: "object", description: "Session info" } },
      { name: "set_breakpoint", description: "Set breakpoint", parameters: { file: "string", line: "number", condition: "string?" }, returns: { type: "object", description: "Breakpoint info" } },
      { name: "step", description: "Step through code", parameters: { action: "step_over|step_into|step_out|continue" }, returns: { type: "object", description: "New state" } },
      { name: "inspect", description: "Inspect variables", parameters: { scope: "local|global|closure", frame: "number?" }, returns: { type: "object", description: "Variable values" } },
      { name: "watch", description: "Add watch expression", parameters: { expression: "string" }, returns: { type: "object", description: "Watch value" } },
      { name: "call_stack", description: "Get call stack", parameters: {}, returns: { type: "array", description: "Stack frames" } },
      { name: "evaluate", description: "Evaluate expression", parameters: { expression: "string" }, returns: { type: "object", description: "Result" } },
    ],
    tools: ["ride", "terminal"],
    permissions: [
      { tool: "ride", riskLevel: "medium", requiresConfirmation: true },
    ],
    validation: {
      preConditions: ["workspace_open", "debug_adapter_available"],
      postConditions: ["debug_session_active"],
    },
    errorHandling: {
      retryableErrors: ["adapter_not_connected", "breakpoint_not_hit"],
      fallbackActions: ["reconnect_adapter", "restart_session"],
      escalation: "frodge",
    },
    outputSchema: { type: "object", properties: { success: "boolean", state: "object", error: "string?" } },
    metadata: { 
      capabilities: ["breakpoints", "stepping", "inspection", "watch_expressions", "call_stacks", "expression_evaluation"],
    },
  },
];

export class SkillRegistryManager {
  private registry: SkillRegistry;

  constructor(initialSkills: Skill[] = []) {
    this.registry = {
      skills: [...BUILTIN_SKILLS, ...ADVANCED_SKILLS, ...initialSkills],
      categories: this.categorizeSkills([...BUILTIN_SKILLS, ...ADVANCED_SKILLS, ...initialSkills]),
      version: "1.0.0",
    };
  }

  private categorizeSkills(skills: Skill[]): Record<string, string[]> {
    const categories: Record<string, string[]> = {};
    for (const skill of skills) {
      const cat = skill.category;
      if (!categories[cat]) categories[cat] = [];
      categories[cat]!.push(skill.name);
    }
    return categories;
  }

  getRegistry(): SkillRegistry {
    return this.registry;
  }

  getSkill(name: string): Skill | undefined {
    return this.registry.skills.find((s) => s.name === name);
  }

  getSkillsByCategory(category: ToolCategory): Skill[] {
    return this.registry.skills.filter((s) => s.category === category);
  }

  getSkillsForIntent(intent: string, requiredTools: ToolCategory[]): Skill[] {
    return this.registry.skills.filter((s) => requiredTools.includes(s.category));
  }

  registerSkill(skill: Skill): void {
    const existingIndex = this.registry.skills.findIndex((s) => s.name === skill.name);
    if (existingIndex >= 0) {
      this.registry.skills[existingIndex] = skill;
    } else {
      this.registry.skills.push(skill);
    }
    this.registry.categories = this.categorizeSkills(this.registry.skills);
    this.registry.version = `${parseFloat(this.registry.version) + 0.1}`.replace(/\.0$/, "");
  }

  unregisterSkill(name: string): boolean {
    const index = this.registry.skills.findIndex((s) => s.name === name);
    if (index >= 0) {
      this.registry.skills.splice(index, 1);
      this.registry.categories = this.categorizeSkills(this.registry.skills);
      return true;
    }
    return false;
  }

  validateSkill(skill: Skill): { valid: boolean; errors: string[] } {
    const result = SkillSchema.safeParse(skill);
    return {
      valid: result.success,
      errors: result.success ? [] : result.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
    };
  }

  getAllSkillNames(): string[] {
    return this.registry.skills.map((s) => s.name);
  }

  getCapabilities(): string[] {
    return this.registry.skills.flatMap((s) => s.actions.map((a) => `${s.name}.${a.name}`));
  }
}

export function createSkillRegistry(initialSkills?: Skill[]): SkillRegistryManager {
  return new SkillRegistryManager(initialSkills);
}

export { BUILTIN_SKILLS };
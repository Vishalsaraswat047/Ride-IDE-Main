import type { ToolDefinition, ToolContext, ToolResult } from "../agent/types";
import { toolRegistry } from "./registry";

interface BrowserSession {
  browser: unknown;
  page: unknown;
  context: unknown;
  url: string;
  createdAt: number;
}

const browserSessions = new Map<string, BrowserSession>();

async function getPlaywright() {
  const pw = await import("playwright");
  return pw.default || pw;
}

const openBrowserTool: ToolDefinition = {
  name: "browser.open",
  description: "Open a browser session",
  schema: {
    type: "object",
    properties: {
      url: { type: "string", description: "Initial URL to navigate to" },
      headless: { type: "boolean", description: "Run in headless mode" },
      viewport: {
        type: "object",
        properties: {
          width: { type: "number" },
          height: { type: "number" },
        },
      },
      sessionId: { type: "string", description: "Optional session ID to reuse" },
    },
    required: ["url"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { url: string; headless?: boolean; viewport?: { width: number; height: number }; sessionId?: string };
    try {
      const playwright = await getPlaywright();
      const browser = await playwright.chromium.launch({ headless: a.headless ?? true });
      const browserContext = await browser.newContext({
        viewport: a.viewport || { width: 1280, height: 720 },
      });
      const page = await browserContext.newPage();
      await page.goto(a.url, { waitUntil: "domcontentloaded", timeout: 30000 });
      const sessionId = a.sessionId || `browser_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      browserSessions.set(sessionId, { browser, page, context: browserContext, url: a.url, createdAt: Date.now() });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { sessionId, url: a.url, title: await page.title() },
        durationMs: 0,
      };
    } catch (error) {
      return {
        callId: `call_${Date.now()}`,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        durationMs: 0,
      };
    }
  },
};

const navigateTool: ToolDefinition = {
  name: "browser.navigate",
  description: "Navigate to a URL in an existing browser session",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID" },
      url: { type: "string", description: "URL to navigate to" },
      waitUntil: { type: "string", description: "Wait condition", enum: ["load", "domcontentloaded", "networkidle"] },
      timeout: { type: "number", description: "Timeout in ms" },
    },
    required: ["sessionId", "url"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string; url: string; waitUntil?: "load" | "domcontentloaded" | "networkidle"; timeout?: number };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const page = session.page as { goto: (url: string, options: { waitUntil: string; timeout: number }) => Promise<void>; title: () => Promise<string>; url: () => string };
      await page.goto(a.url, { waitUntil: a.waitUntil || "domcontentloaded", timeout: a.timeout || 30000 });
      session.url = a.url;
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { url: page.url(), title: await page.title() },
        durationMs: 0,
      };
    } catch (error) {
      return {
        callId: `call_${Date.now()}`,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        durationMs: 0,
      };
    }
  },
};

const clickTool: ToolDefinition = {
  name: "browser.click",
  description: "Click an element on the page",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID" },
      selector: { type: "string", description: "CSS selector of element to click" },
      button: { type: "string", description: "Mouse button", enum: ["left", "right", "middle"] },
      count: { type: "number", description: "Number of clicks" },
    },
    required: ["sessionId", "selector"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string; selector: string; button?: "left" | "right" | "middle"; count?: number };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const page = session.page as { click: (selector: string, options: { button: string; clickCount: number }) => Promise<void> };
      await page.click(a.selector, { button: a.button || "left", clickCount: a.count || 1 });
      return { callId: `call_${Date.now()}`, success: true, data: { clicked: true, selector: a.selector }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

const typeTool: ToolDefinition = {
  name: "browser.type",
  description: "Type text into an input field",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID" },
      selector: { type: "string", description: "CSS selector of input element" },
      text: { type: "string", description: "Text to type" },
      delay: { type: "number", description: "Delay between keystrokes in ms" },
    },
    required: ["sessionId", "selector", "text"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string; selector: string; text: string; delay?: number };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const page = session.page as { fill: (selector: string, text: string) => Promise<void>; type: (selector: string, text: string, options: { delay: number }) => Promise<void> };
      await page.fill(a.selector, "");
      await page.type(a.selector, a.text, { delay: a.delay || 50 });
      return { callId: `call_${Date.now()}`, success: true, data: { typed: true, selector: a.selector }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

const scrollTool: ToolDefinition = {
  name: "browser.scroll",
  description: "Scroll the page",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID" },
      direction: { type: "string", description: "Scroll direction", enum: ["up", "down", "left", "right"] },
      amount: { type: "number", description: "Pixels to scroll" },
    },
    required: ["sessionId", "direction"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string; direction: "up" | "down" | "left" | "right"; amount?: number };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const page = session.page as { evaluate: (fn: string) => Promise<void> };
      const amount = a.amount || 500;
      const directions = { up: `-${amount}`, down: amount, left: `-${amount}`, right: amount };
      await page.evaluate(`window.scrollBy(0, ${directions[a.direction as keyof typeof directions]})`);
      return { callId: `call_${Date.now()}`, success: true, data: { scrolled: true, direction: a.direction, amount }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

const extractTool: ToolDefinition = {
  name: "browser.extract",
  description: "Extract data from the page using a selector",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID" },
      selector: { type: "string", description: "CSS selector" },
      attribute: { type: "string", description: "Attribute to extract" },
      multiple: { type: "boolean", description: "Extract multiple elements" },
    },
    required: ["sessionId", "selector"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string; selector: string; attribute?: string; multiple?: boolean };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const page = session.page as { $$eval: (selector: string, fn: string) => Promise<unknown>; $eval: (selector: string, fn: string) => Promise<unknown> };
      const attr = a.attribute || "textContent";
      const script = `el => el.${attr}`;
      const result = a.multiple
        ? await (page as { $$eval: (selector: string, fn: string) => Promise<unknown[]> }).$$eval(a.selector, `(els) => els.map(${script})`)
        : await (page as { $eval: (selector: string, fn: string) => Promise<unknown> }).$eval(a.selector, script);
      return { callId: `call_${Date.now()}`, success: true, data: { data: result }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

const screenshotTool: ToolDefinition = {
  name: "browser.screenshot",
  description: "Take a screenshot of the page",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID" },
      fullPage: { type: "boolean" },
      path: { type: "string", description: "Path to save screenshot (optional)" },
    },
    required: ["sessionId"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string; fullPage?: boolean; path?: string };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const page = session.page as { screenshot: (options: { fullPage: boolean; path?: string }) => Promise<Buffer> };
      const buffer = await page.screenshot({ fullPage: a.fullPage || false, path: a.path });
      return { callId: `call_${Date.now()}`, success: true, data: { screenshot: buffer.toString("base64"), format: "png" }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

const waitTool: ToolDefinition = {
  name: "browser.wait",
  description: "Wait for a condition",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID" },
      condition: { type: "string", description: "Wait condition", enum: ["selector", "navigation", "function", "timeout"] },
      selector: { type: "string", description: "Selector to wait for" },
      timeout: { type: "number" },
      function: { type: "string", description: "JavaScript function to evaluate" },
    },
    required: ["sessionId", "condition"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string; condition: "selector" | "navigation" | "function" | "timeout"; selector?: string; timeout?: number; function?: string };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const page = session.page as { waitForSelector: (selector: string, options: { timeout: number }) => Promise<void>; waitForNavigation: (options: { timeout: number }) => Promise<void>; waitForFunction: (fn: string, options: { timeout: number }) => Promise<void> };
      switch (a.condition) {
        case "selector":
          if (!a.selector) throw new Error("Selector required for selector condition");
          await page.waitForSelector(a.selector, { timeout: a.timeout || 30000 });
          break;
        case "navigation":
          await page.waitForNavigation({ timeout: a.timeout || 30000 });
          break;
        case "function":
          if (!a.function) throw new Error("Function required for function condition");
          await page.waitForFunction(a.function, {}, { timeout: a.timeout || 30000 });
          break;
        case "timeout":
          await new Promise((r) => setTimeout(r, a.timeout || 1000));
          break;
      }
      return { callId: `call_${Date.now()}`, success: true, data: { waited: true }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

const closeBrowserTool: ToolDefinition = {
  name: "browser.close",
  description: "Close a browser session",
  schema: {
    type: "object",
    properties: {
      sessionId: { type: "string", description: "Browser session ID to close" },
    },
    required: ["sessionId"],
  },
  category: "browser",
  requiredPermissions: ["browser.access"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { sessionId: string };
    const session = browserSessions.get(a.sessionId);
    if (!session) {
      return { callId: `call_${Date.now()}`, success: false, error: "Session not found", durationMs: 0 };
    }
    try {
      const browser = session.browser as { close: () => Promise<void> };
      await browser.close();
      browserSessions.delete(a.sessionId);
      return { callId: `call_${Date.now()}`, success: true, data: { closed: true }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

toolRegistry.register(openBrowserTool);
toolRegistry.register(navigateTool);
toolRegistry.register(clickTool);
toolRegistry.register(typeTool);
toolRegistry.register(scrollTool);
toolRegistry.register(extractTool);
toolRegistry.register(screenshotTool);
toolRegistry.register(waitTool);
toolRegistry.register(closeBrowserTool);
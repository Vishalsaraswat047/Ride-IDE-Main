import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Which Chromium the frame renderer should use.
 *
 * Remotion wants a Chromium build. Downloading its ~102 MB headless shell on
 * first render is fine on a dev machine but awful on a user's laptop (slow
 * networks, proxies, no admin rights). Almost every machine already has Chrome
 * or Edge, so we look for one first and only fall back to the download.
 *
 * `browserExecutable: null` in Remotion means "download and manage it myself",
 * so returning null here is the honest "no local browser" answer.
 */
const WINDOWS = [
  join(process.env["PROGRAMFILES"] ?? "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"),
  join(process.env["PROGRAMFILES(X86)"] ?? "C:\\Program Files (x86)", "Google", "Chrome", "Application", "chrome.exe"),
  join(process.env["LOCALAPPDATA"] ?? join(homedir(), "AppData", "Local"), "Google", "Chrome", "Application", "chrome.exe"),
  join(process.env["PROGRAMFILES"] ?? "C:\\Program Files", "Microsoft", "Edge", "Application", "msedge.exe"),
  join(process.env["PROGRAMFILES(X86)"] ?? "C:\\Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe"),
  join(process.env["LOCALAPPDATA"] ?? join(homedir(), "AppData", "Local"), "Microsoft", "Edge", "Application", "msedge.exe"),
];

const MACOS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
];

const LINUX = [
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/microsoft-edge",
  "/snap/bin/chromium",
];

function candidates(): string[] {
  const explicit = [process.env["SLASH_CHROME_PATH"], process.env["REMOTION_BROWSER_EXECUTABLE"]];
  const platform =
    process.platform === "win32" ? WINDOWS : process.platform === "darwin" ? MACOS : LINUX;
  return [...explicit, ...platform].filter((entry): entry is string => Boolean(entry && entry.trim()));
}

let cached: string | null | undefined;

/** Absolute path to a local Chromium, or null when Remotion must fetch one. */
export function resolveBrowserExecutable(): string | null {
  if (cached !== undefined) return cached;
  cached = candidates().find((candidate) => existsSync(candidate)) ?? null;
  return cached;
}

/** Test seam: forget the memoised detection result. */
export function resetBrowserDetection(): void {
  cached = undefined;
}

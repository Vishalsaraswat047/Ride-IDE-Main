import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, CornerDownLeft, Search } from "lucide-react";
import { commands, bindingLabel } from "@ride/ide-core";
import { useWorkspace } from "../lib/hooks";
import { openFileInWorkspace } from "../lib/hooks";

function flattenTree(nodes: { path: string; name: string; type: "file" | "dir"; children?: { path: string; name: string; type: "file" | "dir"; children?: unknown[] }[] }[]): string[] {
  const out: string[] = [];
  const walk = (ns: unknown[]) => {
    for (const n of ns as { path: string; type: string; children?: unknown[] }[]) {
      if (n.type === "file") out.push(n.path);
      else if (n.children) walk(n.children);
    }
  };
  walk(nodes as unknown[]);
  return out;
}

interface QuickOpenProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Mode = "file" | "command" | "line" | "symbol";

export function QuickOpen({ open, onOpenChange }: QuickOpenProps) {
  const ws = useWorkspace();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const mode: Mode = query.startsWith(">") ? "command" : query.startsWith(":") ? "line" : query.startsWith("@") ? "symbol" : "file";
  const needle = mode === "file" ? query : query.slice(1);

  const files = useMemo(() => flattenTree(ws.tree), [ws.tree]);

  const fileItems = useMemo(() => {
    const q = needle.toLowerCase();
    if (!q) return files.slice(0, 30);
    return files
      .filter((p) => p.toLowerCase().includes(q) || (p.split(/[\\/]/).pop() ?? "").toLowerCase().includes(q))
      .slice(0, 30);
  }, [files, needle]);

  const commandItems = useMemo(() => {
    const q = needle.toLowerCase();
    const all = commands
      .all()
      .filter((c) => !c.id.startsWith("theme:"))
      .sort((a, b) => a.title.localeCompare(b.title));
    if (!q) return all.slice(0, 30);
    return all.filter((c) => c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)).slice(0, 30);
  }, [needle]);

  const items: { id: string; label: string; detail?: string; shortcut?: string; run: () => void }[] = useMemo(() => {
    if (mode === "command") {
      return commandItems.map((c) => ({
        id: c.id,
        label: c.title,
        detail: c.id,
        shortcut: c.keybinding ? bindingLabel(c.keybinding) : undefined,
        run: () => void commands.execute(c.id),
      }));
    }
    if (mode === "line") {
      return [
        {
          id: "line",
          label: `Go to Line${needle ? ` ${needle}` : ""}`,
          detail: "Press Enter to jump",
          run: () => {
            const lineNumber = Math.max(1, parseInt(needle, 10) || 1);
            window.dispatchEvent(new CustomEvent("ride:editor-command", { detail: { actionId: "actions.gotoLine", args: { lineNumber } } }));
          },
        },
      ];
    }
    if (mode === "symbol") {
      return [{ id: "symbol", label: "Symbol search is coming soon", run: () => {} }];
    }
    return fileItems.map((p) => ({
      id: p,
      label: (p.split(/[\\/]/).pop() ?? p) + (ws.tabs.some((t) => t.path === p && t.dirty) ? " •" : ""),
      detail: p,
      run: () => void openFileInWorkspace(ws, p),
    }));
  }, [mode, commandItems, fileItems, needle, ws]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setIndex(0);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [query, mode]);

  if (!open) return null;

  const select = (i: number) => {
    const item = items[i];
    if (!item) return;
    onOpenChange(false);
    item.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onOpenChange(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, items.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      select(index);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/40 pt-[15vh]" onMouseDown={() => onOpenChange(false)}>
      <div className="w-[560px] max-w-[90vw] overflow-hidden rounded-lg border bg-bg shadow-2xl dark:bg-panel" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-black/5 px-3 dark:border-white/10">
          {mode === "file" && <Search className="h-4 w-4 shrink-0 text-mute" />}
          {mode === "command" && <span className="text-xs font-semibold text-accent">&gt;_</span>}
          {mode === "line" && <span className="text-xs font-semibold text-accent">:</span>}
          {mode === "symbol" && <span className="text-xs font-semibold text-accent">@</span>}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={
              mode === "file"
                ? "Go to file…  (> commands, : line, @ symbol)"
                : mode === "command"
                  ? "Type a command…"
                  : mode === "line"
                    ? "Go to line…"
                    : "Go to symbol…"
            }
            className="h-10 w-full bg-transparent text-[13px] outline-none placeholder:text-mute"
          />
          {mode === "file" && <span className="shrink-0 rounded bg-black/5 px-1.5 py-0.5 text-[10px] text-mute dark:bg-white/10">Ctrl+P</span>}
        </div>
        <div ref={listRef} className="max-h-72 overflow-y-auto py-1">
          {items.length === 0 && <div className="px-3 py-4 text-center text-[12px] text-mute">No results</div>}
          {items.map((item, i) => (
            <button
              key={item.id + i}
              className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12.5px] ${i === index ? "bg-accent/15 text-fg" : "text-fg"}`}
              onMouseEnter={() => setIndex(i)}
              onClick={() => select(i)}
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-mute" />
              <span className="truncate">{item.label}</span>
              {item.detail && item.detail !== item.label && <span className="ml-auto truncate pl-3 text-[10.5px] text-mute">{item.detail}</span>}
              {item.shortcut && !item.detail && <span className="ml-auto pl-3 text-[10.5px] text-mute">{item.shortcut}</span>}
              {i === index && <CornerDownLeft className="ml-1 h-3 w-3 shrink-0 text-mute" />}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t border-black/5 px-3 py-1.5 text-[10.5px] text-mute dark:border-white/10">
          <span className="flex items-center gap-1"><CornerDownLeft className="h-3 w-3" /> open</span>
          <span className="flex items-center gap-1">↑↓ navigate</span>
          <span className="flex items-center gap-1">Esc dismiss</span>
          <span className="ml-auto">{mode === "file" ? `${fileItems.length} files` : `${items.length} results`}</span>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { commands, bindingLabel } from "@ride/ide-core";
import { useSettings, useWorkspace } from "../lib/hooks";
import { getMenus, resolveCommand, type MenuDef, type MenuEntry } from "../lib/menuRegistry";
import { openFileInWorkspace } from "../lib/hooks";

function separator() {
  return <div className="mx-1 my-1 h-px bg-black/10 dark:bg-white/10" />;
}

function EntryItem({
  entry,
  depth,
  onClose,
}: {
  entry: Exclude<MenuEntry, { type: "sep" }>;
  depth: number;
  onClose: () => void;
}) {
  const ws = useWorkspace();

  if (entry.type === "label") {
    return (
      <div className="px-2.5 pb-0.5 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-mute">
        {entry.label}
      </div>
    );
  }

  if (entry.type === "cmd") {
    const { title, shortcut, available } = resolveCommand(entry.id);
    return (
      <button
        className="ride-dropdown-item w-full justify-between gap-4 text-left"
        disabled={!available}
        onClick={() => {
          if (!available) return;
          onClose();
          void commands.execute(entry.id);
        }}
      >
        <span className="flex items-center gap-2">
          <span className="w-1.5 shrink-0 text-[9px] text-accent">{available ? "" : "•"}</span>
          {title}
          {!available && <span className="rounded bg-black/5 px-1 py-px text-[9px] font-medium text-mute dark:bg-white/10">Soon</span>}
        </span>
        {shortcut && <span className="text-[10px] text-mute">{bindingLabel(shortcut)}</span>}
      </button>
    );
  }

  if (entry.type === "submenu") {
    return (
      <div className="group relative">
        <button className="ride-dropdown-item w-full justify-between text-left">
          {entry.label}
          <ChevronRight className="h-3 w-3 text-mute" />
        </button>
        <div className="invisible absolute left-full top-0 z-50 w-56 rounded-md border shadow-lg group-hover:visible ride-dropdown" tabIndex={-1}>
          <MenuEntries entries={entry.entries} depth={depth + 1} onClose={onClose} />
        </div>
      </div>
    );
  }

  // dynamic menus rendered from live state
  return <DynamicEntry entry={entry} onClose={onClose} ws={ws} />;
}

function DynamicEntry({
  entry,
  onClose,
  ws,
}: {
  entry: { type: "recent" | "autosave" | "themes" | "layout" };
  onClose: () => void;
  ws: ReturnType<typeof useWorkspace>;
}) {
  const { settings, update } = useSettings();

  if (entry.type === "recent") {
    const recent = settings?.recentProjects ?? [];
    if (recent.length === 0) {
      return <div className="px-2.5 py-1.5 text-[11px] text-mute">No recent projects</div>;
    }
    return (
      <>
        {recent.map((p) => (
          <button
            key={p.root}
            className="ride-dropdown-item w-full justify-between gap-4 text-left"
            onClick={() => {
              onClose();
              void window.ride.workspace.open(p.root).then(async (r) => {
                ws.setWorkspace(r);
                const tree = await window.ride.workspace.listFiles();
                ws.setTree(tree);
              });
            }}
          >
            <span className="truncate">{p.name}</span>
            <span className="ml-3 max-w-28 truncate text-[10px] text-mute">{p.root}</span>
          </button>
        ))}
        {separator()}
        <button
          className="ride-dropdown-item w-full text-left"
          onClick={() => {
            onClose();
            void update({ recentProjects: [] });
          }}
        >
          Clear Recently Opened
        </button>
      </>
    );
  }

  if (entry.type === "autosave") {
    const modes: { value: RideAutoSave; label: string }[] = [
      { value: "off", label: "Off" },
      { value: "afterDelay", label: "After Delay" },
      { value: "onFocusChange", label: "On Focus Change" },
      { value: "onWindowChange", label: "On Window Change" },
    ];
    const current = settings?.files?.autoSave ?? "off";
    return (
      <>
        {modes.map((m) => (
          <button
            key={m.value}
            className="ride-dropdown-item w-full justify-between text-left"
            onClick={() => {
              if (!settings) return;
              onClose();
              void update({ files: { ...settings.files, autoSave: m.value } });
            }}
          >
            {m.label}
            {current === m.value && <span className="text-accent">✓</span>}
          </button>
        ))}
      </>
    );
  }

  if (entry.type === "themes") {
    const themeCommands = commands.all().filter((c) => c.id.startsWith("theme:"));
    if (themeCommands.length === 0) {
      return <div className="px-2.5 py-1.5 text-[11px] text-mute">No themes</div>;
    }
    return (
      <>
        {themeCommands.map((c) => (
          <button
            key={c.id}
            className="ride-dropdown-item w-full justify-between text-left"
            onClick={() => {
              onClose();
              void commands.execute(c.id);
            }}
          >
            {c.title.replace(/^Theme:\s*/, "")}
          </button>
        ))}
      </>
    );
  }

  // layout: code / preview / split
  return (
    <>
      {(["code", "preview", "split"] as const).map((mode) => (
        <button
          key={mode}
          className="ride-dropdown-item w-full justify-between text-left capitalize"
          onClick={() => {
            onClose();
            window.dispatchEvent(new CustomEvent("ride:layout-mode", { detail: { mode } }));
          }}
        >
          {mode === "code" ? "Code View" : mode === "preview" ? "Preview View" : "Split View"}
        </button>
      ))}
    </>
  );
}

function MenuEntries({ entries, depth, onClose }: { entries: MenuEntry[]; depth: number; onClose: () => void }) {
  return (
    <>
      {entries.map((entry, i) =>
        entry.type === "sep" ? (
          <div key={i}>{separator()}</div>
        ) : (
          <EntryItem key={i} entry={entry} depth={depth} onClose={onClose} />
        ),
      )}
    </>
  );
}

export function MenuBar() {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const menus = useMemo(() => getMenus(), []);

  useEffect(() => {
    if (!openMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [openMenu]);

  return (
    <div
      ref={barRef}
      className="ride-menubar flex select-none items-stretch gap-0.5 border-b border-black/5 bg-black/[0.02] px-1.5 dark:border-white/5 dark:bg-white/[0.02]"
      style={{ height: 26 }}
      onMouseLeave={(e) => {
        const rel = e.relatedTarget as Node | null;
        if (rel && !barRef.current?.contains(rel)) setOpenMenu(null);
      }}
    >
      {menus.map((menu) => (
        <MenuButton key={menu.id} menu={menu} isOpen={openMenu === menu.id} onToggle={() => setOpenMenu(openMenu === menu.id ? null : menu.id)} onClose={() => setOpenMenu(null)} />
      ))}
    </div>
  );
}

function MenuButton({ menu, isOpen, onToggle, onClose }: { menu: MenuDef; isOpen: boolean; onToggle: () => void; onClose: () => void }) {
  const [hovered, setHovered] = useState(false);
  const show = isOpen || hovered;
  const wasOpen = useRef(isOpen);
  if (isOpen !== wasOpen.current) {
    wasOpen.current = isOpen;
    if (isOpen) setHovered(false);
  }

  return (
    <div className="relative flex items-center" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <button
        className="rounded px-2 text-[11.5px] text-fg hover:bg-black/5 dark:hover:bg-white/10"
        style={{ lineHeight: "20px" }}
        onClick={() => {
          onToggle();
          setHovered(false);
        }}
      >
        {menu.label}
      </button>
      {show && (
        <div className="ride-dropdown absolute left-0 top-full z-50 w-56 rounded-md border py-0.5 shadow-xl" tabIndex={-1}>
          <MenuEntries entries={menu.entries} depth={0} onClose={onClose} />
        </div>
      )}
    </div>
  );
}

type RideAutoSave = "off" | "afterDelay" | "onFocusChange" | "onWindowChange";

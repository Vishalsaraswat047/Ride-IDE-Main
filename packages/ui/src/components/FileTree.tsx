import * as React from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronRight,
  File,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Pencil,
  RefreshCw,
  Trash2,
  X,
  Check,
} from "lucide-react";
import type { FileNode } from "@ride/contracts";
import { cn } from "../lib/cn";

export interface FileTreeProps {
  tree: FileNode[];
  activePath?: string;
  onOpen: (path: string) => void;
  onRefresh?: () => void;
  gitStatus?: Record<string, string>;
  onCreateFile?: (parentPath: string, name: string) => Promise<string | null> | string | null | void;
  onCreateFolder?: (parentPath: string, name: string) => Promise<string | null> | string | null | void;
  onRename?: (path: string, newName: string) => Promise<void> | void;
  onDelete?: (path: string) => Promise<void> | void;
}

type MenuState = { x: number; y: number; path: string; name: string; isDir: boolean } | null;
type EditState = { kind: "rename"; path: string; name: string } | null;

function dirOf(path: string): string {
  const i = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  return i > 0 ? path.slice(0, i) : path;
}

function joinPath(parent: string, name: string): string {
  return parent.replace(/[\\/]+$/, "") + "\\" + name.replace(/\//g, "\\");
}

export function FileTree({ tree, activePath, onOpen, onRefresh, gitStatus, onCreateFile, onCreateFolder, onRename, onDelete }: FileTreeProps) {
  const [menu, setMenu] = React.useState<MenuState>(null);
  const [edit, setEdit] = React.useState<EditState>(null);
  const [busy, setBusy] = React.useState(false);

  const hasActions = Boolean(onCreateFile || onCreateFolder || onRename || onDelete);

  const openMenu = (e: React.MouseEvent, node: FileNode) => {
    if (!hasActions) return;
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, path: node.path, name: node.name, isDir: node.type === "dir" });
  };

  const closeMenu = () => setMenu(null);

  const startNewFile = async () => {
    if (!menu) return;
    const parent = menu.isDir ? menu.path : dirOf(menu.path);
    closeMenu();
    setBusy(true);
    try {
      const created = await onCreateFile?.(parent, "untitled.txt");
      if (created) setEdit({ kind: "rename", path: created, name: "untitled.txt" });
    } finally {
      setBusy(false);
    }
  };

  const startNewFolder = async () => {
    if (!menu) return;
    const parent = menu.isDir ? menu.path : dirOf(menu.path);
    closeMenu();
    setBusy(true);
    try {
      const created = await onCreateFolder?.(parent, "New Folder");
      if (created) setEdit({ kind: "rename", path: created, name: "New Folder" });
    } finally {
      setBusy(false);
    }
  };

  const startRename = () => {
    if (!menu) return;
    setEdit({ kind: "rename", path: menu.path, name: menu.name });
    closeMenu();
  };

  const startDelete = async () => {
    if (!menu) return;
    const target = menu;
    closeMenu();
    if (!window.confirm(`Delete "${target.name}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await onDelete?.(target.path);
    } finally {
      setBusy(false);
    }
  };

  const commitRename = async (path: string, nextName: string) => {
    setEdit(null);
    const clean = nextName.trim();
    if (!clean) return;
    const next = joinPath(dirOf(path), clean);
    if (next === path) return;
    setBusy(true);
    try {
      await onRename?.(path, next);
    } finally {
      setBusy(false);
    }
  };

  React.useEffect(() => {
    if (!menu) return;
    const close = () => closeMenu();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeMenu(); };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", close);
    };
  }, [menu]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-hairline px-3">
        <span className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-body uppercase">Explorer</span>
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="flex h-6 w-6 items-center justify-center rounded-sm text-mute transition-colors hover:bg-canvas-soft hover:text-ink"
            title="Refresh"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5" onContextMenu={(e) => e.preventDefault()}>
        {tree.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <GitBranch className="h-6 w-6 text-mute" />
            <p className="text-xs text-mute">Open a folder to explore your project.</p>
          </div>
        )}
        {tree.map((node) => (
          <TreeRow
            key={node.path}
            node={node}
            depth={0}
            activePath={activePath}
            onOpen={onOpen}
            onContextMenu={openMenu}
            gitStatus={gitStatus}
            edit={edit}
            onCommitRename={commitRename}
            onCancelEdit={() => setEdit(null)}
            busy={busy}
          />
        ))}
      </div>

      {menu &&
        createPortal(
          <div
            className="fixed z-[200] min-w-52 rounded-md border border-hairline bg-canvas py-1 shadow-level-4"
            style={{ left: menu.x, top: menu.y }}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
          >
            <ContextItem icon={<File className="h-3.5 w-3.5" />} label="Open" disabled={menu.isDir} onClick={() => { closeMenu(); onOpen(menu.path); }} />
            {onCreateFile && <ContextItem icon={<FilePlus2 className="h-3.5 w-3.5" />} label="New File" onClick={() => void startNewFile()} />}
            {onCreateFolder && <ContextItem icon={<FolderPlus className="h-3.5 w-3.5" />} label="New Folder" onClick={() => void startNewFolder()} />}
            {onRename && <ContextItem icon={<Pencil className="h-3.5 w-3.5" />} label="Rename…" onClick={startRename} />}
            <div className="mx-1 my-1 h-px bg-hairline" />
            {onDelete && <ContextItem icon={<Trash2 className="h-3.5 w-3.5" />} label="Delete" danger onClick={() => void startDelete()} />}
            {onRefresh && <ContextItem icon={<RefreshCw className="h-3.5 w-3.5" />} label="Refresh" onClick={() => { closeMenu(); onRefresh(); }} />}
          </div>,
          document.body,
        )}
    </div>
  );
}

function ContextItem({ icon, label, onClick, danger, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-xs text-ink transition-colors hover:bg-canvas-soft disabled:cursor-not-allowed disabled:opacity-40",
        danger && "text-error",
      )}
    >
      <span className="text-mute">{icon}</span>
      <span className="flex-1">{label}</span>
    </button>
  );
}

function TreeRow({
  node,
  depth,
  activePath,
  onOpen,
  onContextMenu,
  gitStatus,
  edit,
  onCommitRename,
  onCancelEdit,
  busy,
}: {
  node: FileNode;
  depth: number;
  activePath?: string;
  onOpen: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, node: FileNode) => void;
  gitStatus?: Record<string, string>;
  edit: EditState;
  onCommitRename: (path: string, name: string) => Promise<void>;
  onCancelEdit: () => void;
  busy: boolean;
}) {
  const [open, setOpen] = React.useState(depth === 0);
  const isDir = node.type === "dir";
  const isActive = activePath === node.path;
  const git = gitStatus?.[node.path];
  const isEditing = edit?.kind === "rename" && edit.path === node.path;

  if (isEditing) {
    return (
      <EditRow
        initial={edit.name}
        icon={isDir ? <Folder className="h-3.5 w-3.5 text-link" /> : <File className="h-3.5 w-3.5 text-mute" />}
        depth={depth}
        busy={busy}
        onCommit={(name) => void onCommitRename(node.path, name)}
        onCancel={onCancelEdit}
      />
    );
  }

  if (!isDir) {
    return (
      <div
        onClick={() => onOpen(node.path)}
        onDoubleClick={() => onOpen(node.path)}
        onContextMenu={(e) => onContextMenu(e, node)}
        className={cn(
          "flex cursor-pointer items-center gap-1.5 rounded-sm py-[3px] pr-2 text-[13px] leading-5 text-body transition-colors hover:bg-canvas-soft hover:text-ink ride-focus-ring",
          isActive && "bg-canvas-soft-2 text-ink",
        )}
        style={{ paddingLeft: depth * 12 + 8 }}
        title={node.path}
      >
        <File className="h-3.5 w-3.5 shrink-0 text-mute" />
        <span className="truncate">{node.name}</span>
        {git && (
          <span
            className={cn(
              "ml-auto h-2 w-2 shrink-0 rounded-full",
              git === "modified" && "bg-warning",
              git === "added" && "bg-success",
              git === "deleted" && "bg-error",
            )}
          />
        )}
      </div>
    );
  }

  return (
    <div>
      <div
        onClick={() => setOpen((o) => !o)}
        onContextMenu={(e) => onContextMenu(e, node)}
        className="flex cursor-pointer items-center gap-1.5 rounded-sm py-[3px] pr-2 text-[13px] leading-5 text-body transition-colors hover:bg-canvas-soft hover:text-ink"
        style={{ paddingLeft: depth * 12 + 8 }}
      >
        {open ? <ChevronDown className="h-3 w-3 shrink-0 text-mute" /> : <ChevronRight className="h-3 w-3 shrink-0 text-mute" />}
        {open ? <FolderOpen className="h-3.5 w-3.5 shrink-0 text-link" /> : <Folder className="h-3.5 w-3.5 shrink-0 text-link" />}
        <span className="truncate font-medium">{node.name}</span>
        {git && (
          <span
            className={cn(
              "ml-auto h-2 w-2 shrink-0 rounded-full",
              git === "modified" && "bg-warning",
              git === "added" && "bg-success",
              git === "deleted" && "bg-error",
            )}
          />
        )}
      </div>
      {open &&
        node.children?.map((child) => (
          <TreeRow
            key={child.path}
            node={child}
            depth={depth + 1}
            activePath={activePath}
            onOpen={onOpen}
            onContextMenu={onContextMenu}
            gitStatus={gitStatus}
            edit={edit}
            onCommitRename={onCommitRename}
            onCancelEdit={onCancelEdit}
            busy={busy}
          />
        ))}
    </div>
  );
}

function EditRow({ initial, icon, depth, busy, onCommit, onCancel }: { initial: string; icon: React.ReactNode; depth: number; busy: boolean; onCommit: (name: string) => void; onCancel: () => void }) {
  const [value, setValue] = React.useState(initial);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const submit = () => void onCommit(value);

  return (
    <div className="flex items-center gap-1 rounded-sm py-[2px] pr-1" style={{ paddingLeft: depth * 12 + 8 }}>
      <span className="shrink-0 text-mute">{icon}</span>
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
        onBlur={submit}
        disabled={busy}
        className="h-6 min-w-0 flex-1 rounded-sm border border-link bg-canvas px-1.5 text-xs text-ink outline-none disabled:opacity-60"
      />
      <button onClick={submit} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-success hover:bg-canvas-soft" title="Confirm" disabled={busy}>
        <Check className="h-3 w-3" />
      </button>
      <button onClick={onCancel} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-mute hover:bg-canvas-soft" title="Cancel" disabled={busy}>
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
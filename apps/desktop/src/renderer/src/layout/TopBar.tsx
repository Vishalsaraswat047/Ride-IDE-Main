import { useEffect, useRef, useState } from "react";
import { workspace, useSettings, useWorkspace } from "../lib/hooks";
import { Settings2, Monitor, ArrowUpRight, Maximize2, User, ChevronDown, Store, LayoutDashboard, CreditCard, FolderOpen, FilePlus2, FolderInput, PackagePlus, Clock } from "lucide-react";
import rideLogo from "../assets/ride-logo.png";

interface TopBarProps {
  projectState: string;
  setProjectState: (s: string) => void;
  deps: { ollama: boolean; opencode: boolean; version: string };
  onRun: () => void;
  onPreview: () => void;
  onDeploy: () => void;
  onSettings: () => void;
  onAccount: () => void;
  setSettingsOpen?: (open: boolean) => void;
  setSettingsSection?: (section: string | null) => void;
  onLayout: () => void;
  onMarketplace: () => void;
  onDashboard: () => void;
}

export function TopBar({ deps, onDeploy, onSettings, onAccount, setSettingsOpen, setSettingsSection, onLayout, onMarketplace, onDashboard }: TopBarProps) {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const { settings } = useSettings();
  const ws = useWorkspace();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!projectMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setProjectMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setProjectMenuOpen(false); };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [projectMenuOpen]);

  const close = () => setProjectMenuOpen(false);

  const openRecent = (root: string) => {
    close();
    void window.ride.workspace.open(root).then(async (r) => {
      ws.setWorkspace(r);
      const tree = await window.ride.workspace.listFiles();
      ws.setTree(tree);
    }).catch(() => undefined);
  };

  const recent = settings?.recentProjects ?? [];

  return (
    <div className="ride-topbar">
      <div className="ride-topbar-left">
        <span className="ride-topbar-brand">
          <button className="ride-logo" title="RIDE">
            <img src={rideLogo} alt="RIDE" className="h-4.5 w-4.5" draggable={false} />
          </button>
          <span className="ride-brand-wordmark">RIDE</span>
        </span>

        <div className="ride-project-selector" ref={menuRef}>
          <button
            className="ride-btn ghost"
            onClick={() => setProjectMenuOpen(!projectMenuOpen)}
            aria-expanded={projectMenuOpen}
            aria-haspopup="menu"
          >
            <span className="truncate max-w-[180px]">
              {workspace.state.name ?? "No Project"}
            </span>
            <ChevronDown className="h-3.5 w-3.5 ml-1" />
          </button>

          {projectMenuOpen && (
            <div className="ride-dropdown ride-project-dropdown" role="menu">
              <button
                className="ride-dropdown-item"
                role="menuitem"
                onClick={() => { close(); void window.dispatchEvent(new CustomEvent("ride:open-templates")); }}
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-violet/20 text-violet">
                    <PackagePlus className="h-3 w-3" />
                  </span>
                  New Project
                </span>
              </button>
              <button
                className="ride-dropdown-item"
                role="menuitem"
                onClick={() => { close(); void window.ride.workspace.openProjectDialog(); }}
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-blue/20 text-blue">
                    <FolderOpen className="h-3 w-3" />
                  </span>
                  Open Project…
                </span>
              </button>
              <button
                className="ride-dropdown-item"
                role="menuitem"
                onClick={() => { close(); void window.ride.workspace.openProjectDialog(); }}
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-green/20 text-green">
                    <FolderInput className="h-3 w-3" />
                  </span>
                  Import Project
                </span>
              </button>
              <button
                className="ride-dropdown-item"
                role="menuitem"
                onClick={() => { close(); void newFileAndLoad(ws); }}
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-orange/20 text-orange">
                    <FilePlus2 className="h-3 w-3" />
                  </span>
                  New File
                </span>
              </button>
              <hr className="border-hairline my-1" />
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-mute">Recent Projects</div>
              {recent.length === 0 ? (
                <div className="px-2.5 py-2 text-[11px] text-mute">No recent projects</div>
              ) : (
                recent.slice(0, 8).map((p) => (
                  <button
                    key={p.root}
                    className="ride-dropdown-item"
                    role="menuitem"
                    onClick={() => openRecent(p.root)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-canvas-soft-2 text-mute">
                        <Clock className="h-3 w-3" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate">{p.name}</span>
                        <span className="block truncate text-[10px] text-mute">{p.root}</span>
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="ride-topbar-center">
        <button className="ride-btn ghost" onClick={onDashboard} title="My Dashboard">
          <LayoutDashboard className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Dashboard</span>
        </button>
        <button className="ride-btn ghost" onClick={onMarketplace} title="Open Marketplace">
          <Store className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Marketplace</span>
        </button>
      </div>

      <div className="ride-topbar-right">
        <button className="ride-btn accent" onClick={onDeploy} title="Deploy">
          <ArrowUpRight className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Deploy</span>
        </button>
        <div className="ride-layout-controls">
          <button className="ride-btn ghost" onClick={onLayout} title="Layout">
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
        <button className="ride-btn ghost" onClick={onSettings} title="Settings (Ctrl+,)">
          <Settings2 className="h-3.5 w-3.5" />
        </button>
        <div className="ride-account-menu">
          <button className="ride-btn ghost" onClick={onAccount} title="Account">
            <User className="h-3.5 w-3.5" />
          </button>
        </div>
        <button className="ride-btn ghost" onClick={() => { if (setSettingsOpen) setSettingsOpen(true); if (setSettingsSection) setSettingsSection("plans"); }} title="Plans & Billing">
          <CreditCard className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Plans</span>
        </button>
        {deps.ollama && (
          <span className="ride-status-badge">ollama</span>
        )}
      </div>
    </div>
  );
}

function newFileAndLoad(ws: ReturnType<typeof useWorkspace>): Promise<void> {
  return window.ride.workspace.newFile().then(async (result) => {
    if (!result) return;
    ws.setWorkspace(result.workspace);
    const tree = await window.ride.workspace.listFiles();
    ws.setTree(tree);
    ws.openFile({ path: "untitled", content: "", language: "plaintext" });
  });
}
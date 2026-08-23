import { type ReactNode } from "react";
import { FolderOpen, Search, GitBranch, PlayCircle, PackagePlus, MessageSquare, FolderOpen as FolderOpenIcon, Layers, Bot, Clock, Database, TerminalSquare, AlertTriangle, MessageSquare as MessageSquareIcon, User, Settings2, LayoutTemplate, Plug, Globe, Cpu, Sparkles, BookOpen, Zap, Shield, Network } from "lucide-react";
import { workspace } from "../lib/hooks";
import { useAuth } from "../lib/hooks";
import type { PlanTier } from "@ride/contracts";

interface ActivityItem {
  id: string;
  icon: ReactNode;
  label: string;
  section: string;
  tiers?: PlanTier[];
  disabled?: boolean;
}

const STUDENT_ACTIVITY_ITEMS: ActivityItem[] = [
  { id: "explorer", icon: <FolderOpen className="h-5 w-5" />, label: "Explorer", section: "Development", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "search", icon: <Search className="h-5 w-5" />, label: "Search", section: "Development", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "git", icon: <GitBranch className="h-5 w-5" />, label: "Source Control", section: "Development", tiers: ["student", "developer", "team", "enterprise"], disabled: !workspace.state.gitRepo },
  { id: "run-debug", icon: <PlayCircle className="h-5 w-5" />, label: "Run & Debug", section: "Development", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "templates", icon: <LayoutTemplate className="h-5 w-5" />, label: "Templates", section: "Development", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "extensions", icon: <PackagePlus className="h-5 w-5" />, label: "Extensions", section: "Development", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "plugins", icon: <Plug className="h-5 w-5" />, label: "Plugins", section: "Development", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "chat", icon: <MessageSquare className="h-5 w-5" />, label: "Chat", section: "RIDE", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "workspace", icon: <FolderOpenIcon className="h-5 w-5" />, label: "Workspace", section: "RIDE", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "artifacts", icon: <Layers className="h-5 w-5" />, label: "Artifacts", section: "RIDE", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "community", icon: <Globe className="h-5 w-5" />, label: "Community", section: "RIDE", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "campus", icon: <BookOpen className="h-5 w-5" />, label: "Campus", section: "RIDE", tiers: ["student"] },
];

const DEVELOPER_ACTIVITY_ITEMS: ActivityItem[] = [
  ...STUDENT_ACTIVITY_ITEMS.filter(i => !i.tiers?.includes("student") || i.tiers.length > 1),
  { id: "frogde-agent", icon: <Sparkles className="h-5 w-5" />, label: "FROGDE Agent", section: "RIDE", tiers: ["developer", "team", "enterprise"] },
  { id: "browser-agent", icon: <Globe className="h-5 w-5" />, label: "Browser", section: "RIDE", tiers: ["developer", "team", "enterprise"] },
  { id: "computer-agent", icon: <Cpu className="h-5 w-5" />, label: "Computer", section: "RIDE", tiers: ["developer", "team", "enterprise"] },
  { id: "tasks", icon: <Zap className="h-5 w-5" />, label: "Tasks", section: "RIDE", tiers: ["developer", "team", "enterprise"] },
  { id: "automations", icon: <Bot className="h-5 w-5" />, label: "Automations", section: "RIDE", tiers: ["developer", "team", "enterprise"] },
  { id: "github", icon: <Network className="h-5 w-5" />, label: "GitHub", section: "RIDE", tiers: ["developer", "team", "enterprise"] },
  { id: "database", icon: <Database className="h-5 w-5" />, label: "Database", section: "Tools", tiers: ["developer", "team", "enterprise"] },
  { id: "terminal", icon: <TerminalSquare className="h-5 w-5" />, label: "Terminal", section: "Tools", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "problems", icon: <AlertTriangle className="h-5 w-5" />, label: "Problems", section: "Tools", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "logs", icon: <MessageSquare className="h-5 w-5" />, label: "Logs", section: "Tools", tiers: ["student", "developer", "team", "enterprise"] },
  { id: "creator", icon: <Shield className="h-5 w-5" />, label: "Creator Studio", section: "RIDE", tiers: ["developer", "team", "enterprise"] },
];

const SECTIONS = [
  { id: "Development", label: "DEVELOPMENT" },
  { id: "RIDE", label: "RIDE" },
  { id: "Tools", label: "TOOLS" },
];

export function ActivityBar({ active, onSelect, disabled, onOpenAccount, onOpenSettings }: { active: string; onSelect: (id: string) => void; disabled: boolean; onOpenAccount?: () => void; onOpenSettings?: () => void }) {
  const auth = useAuth();
  const tier = (auth.user?.accountType as PlanTier) ?? "student";
  const allItems = tier === "student" ? STUDENT_ACTIVITY_ITEMS : DEVELOPER_ACTIVITY_ITEMS;

  return (
    <div className="ride-activitybar" role="navigation" aria-label="Activity Bar">
      <div className="ride-activitybar-top">
        {SECTIONS.map((section) => {
          const sectionItems = allItems.filter((item) => item.section === section.id);
          if (sectionItems.length === 0) return null;

          return (
            <div key={section.id} className="ride-activitybar-section">
              {section.label && (
                <div className="ride-activitybar-section-label">
                  {section.label}
                </div>
              )}
              <div className="ride-activitybar-items">
                {sectionItems.map((item) => (
                  <button
                    key={item.id}
                    className={`ride-activitybar-item ${active === item.id ? "active" : ""} ${item.disabled ? "disabled" : ""}`}
                    onClick={() => !item.disabled && onSelect(item.id)}
                    disabled={item.disabled || disabled}
                    title={item.label}
                    aria-label={item.label}
                    aria-pressed={active === item.id}
                  >
                    {item.icon}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="ride-activitybar-bottom">
        <button
          className={`ride-activitybar-item ${active === "account" ? "active" : ""}`}
          onClick={() => onOpenAccount?.()}
          title="Account"
          aria-label="Account"
        >
          <User className="h-5 w-5" />
        </button>
        <button
          className={`ride-activitybar-item ${active === "settings" ? "active" : ""}`}
          onClick={() => onOpenSettings?.()}
          title="Settings (Ctrl+,)"
          aria-label="Settings"
        >
          <Settings2 className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Avatar from "@radix-ui/react-avatar";
import {
  Send,
  Square,
  Sparkles,
  Loader2,
  Bot,
  Mic,
  MicOff,
  Paperclip,
  RotateCcw,
  RefreshCw,
  ChevronDown,
  Hammer,
  ShieldAlert,
  CircleDot,
  Zap,
  Settings,
  MoreHorizontal,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Flag,
  Share2,
  Star,
  Brain,
  Globe,
  Search,
  X,
  Maximize2,
  Minimize2,
  MessageSquare,
  Code,
  FileText,
  Image,
  Trash2,
  Edit,
  ExternalLink,
  ArrowUpRight,
  Check,
} from "lucide-react";
import { cn } from "../lib/cn";
import { Markdown } from "./Markdown";
import { ModelSelector } from "./ModelSelector";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  time?: string;
  toolCalls?: Array<{ id: string; name: string; args?: Record<string, unknown> }>;
  toolCallIndexes?: number[];
  model?: string;
  metadata?: {
    tokens?: number;
    cost?: number;
    [key: string]: unknown;
  };
  reaction?: "like" | "dislike" | null;
  isStreaming?: boolean;
}

export interface ChatToolStep {
  id: string;
  kind: "tool" | "permission" | "error" | "plan" | "text";
  label: string;
  detail?: string;
  status: "pending" | "running" | "done" | "failed";
  tool?: string;
}

export interface ModelInfo {
  id: string;
  name: string;
  description?: string;
  provider?: string;
  maxTokens?: number;
  temperature?: number;
  capabilities?: string[];
}

export interface AgentPanelProps {
  messages: ChatMessage[];
  onSend: (prompt: string) => void;
  onCancel?: () => void;
  running?: boolean;
  streamingContent?: string;
  placeholder?: string;
  className?: string;
  canCreateFiles?: boolean;
  onCreateFile?: (filename: string, content: string) => void;
  fileStatus?: (filename: string) => "idle" | "creating" | "created" | "error";
  voice?: boolean;
  modelLabel?: string;
  steps?: ChatToolStep[];
  onRegenerate?: (messageId: string) => void;
  onRetry?: (messageId: string) => void;
  onCopyMessage?: (messageId: string) => void;
  onShareMessage?: (messageId: string) => void;
  onEditMessage?: (messageId: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onReactMessage?: (messageId: string, reaction: "like" | "dislike" | null) => void;
  autoApprove?: boolean;
  onAutoApprove?: (value: boolean) => void;
  availableModels?: ModelInfo[];
  selectedModel?: ModelInfo;
  onModelChange?: (model: ModelInfo) => void;
  onNewChat?: () => void;
  onSearchChats?: (query: string) => void;
  currentChatId?: string;
}

const AVATAR_COL = "w-10";
const MESSAGE_GRID = "grid grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-x-4";

function AvatarBadge({ role, running = false, streaming = false }: { 
  role: "user" | "assistant" | "system"; 
  running?: boolean; 
  streaming?: boolean; 
}) {
  const isAssistant = role === "assistant";
  
  return (
    <div className={cn(
      "relative flex items-center justify-center rounded-xl shrink-0",
      AVATAR_COL,
      "h-10",
      isAssistant ? "bg-gradient-to-br from-brand-orange/25 to-brand-magenta/20 ring-1 ring-brand-ember/25" : "bg-canvas-soft ring-1 ring-hairline"
    )}>
      {isAssistant ? (
        running || streaming ? (
          <Loader2 className="h-5 w-5 animate-spin text-brand-ember" />
        ) : (
          <Bot className="h-5 w-5 text-brand-ember" />
        )
      ) : (
        <Avatar.Root>
          <Avatar.Image 
            src="https://api.dicebear.com/7.x/avataaars/svg?seed=user" 
            alt="User" 
            className="h-8 w-8 rounded-xl" 
          />
          <Avatar.Fallback className="h-8 w-8 rounded-xl bg-canvas-soft flex items-center justify-center">
            <CircleDot className="h-5 w-5 text-muted-foreground" />
          </Avatar.Fallback>
        </Avatar.Root>
      )}
      {(running || streaming) && isAssistant && (
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-brand-red ring-2 ring-canvas animate-pulse" />
      )}
    </div>
  );
}

function ModelChip({ label, provider }: { label: string; provider: string | undefined }) {
  const providerStr = provider ?? "";
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-link/20 bg-link/5 px-2 py-0.5 text-[10px] font-medium text-link/90">
      <CircleDot className="h-2 w-2 shrink-0" />
      <span className="truncate" translate="no">{label}</span>
      {providerStr && <span className="text-[9px] text-muted-foreground opacity-70">{providerStr}</span>}
    </span>
  );
}

function MessageActions({
  message,
  onRegenerate,
  onRetry,
  onCopyMessage,
  onShareMessage,
  onDeleteMessage,
  onEditMessage,
  always,
}: {
  message: ChatMessage;
  onRegenerate?: (messageId: string) => void;
  onRetry?: (messageId: string) => void;
  onCopyMessage?: (messageId: string) => void;
  onShareMessage?: (messageId: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onEditMessage?: (messageId: string) => void;
  always?: boolean;
}) {
  const hasActions = onRegenerate || onRetry || onCopyMessage || onShareMessage || onDeleteMessage || onEditMessage;
  if (!hasActions) return null;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          aria-label="Message actions"
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-canvas-soft hover:text-foreground ride-focus-ring",
            !always && "opacity-0 group/msg-hover:opacity-100 transition-opacity duration-150"
          )}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="z-50 min-w-[160px] rounded-md border border-hairline bg-canvas p-1 shadow-level-4" sideOffset={4} align="end">
          {onRegenerate && (
            <DropdownMenu.Item
              onClick={() => onRegenerate(message.id)}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-body outline-none hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Regenerate
            </DropdownMenu.Item>
          )}
          {onRetry && (
            <DropdownMenu.Item
              onClick={() => onRetry(message.id)}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-body outline-none hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </DropdownMenu.Item>
          )}
          {onCopyMessage && (
            <DropdownMenu.Item
              onClick={() => onCopyMessage(message.id)}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-body outline-none hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy
            </DropdownMenu.Item>
          )}
          {onShareMessage && (
            <DropdownMenu.Item
              onClick={() => onShareMessage(message.id)}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-body outline-none hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </DropdownMenu.Item>
          )}
          {onEditMessage && (
            <DropdownMenu.Item
              onClick={() => onEditMessage(message.id)}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-body outline-none hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
            >
              <Edit className="h-3.5 w-3.5" />
              Edit
            </DropdownMenu.Item>
          )}
          {onDeleteMessage && (
            <>
              <DropdownMenu.Separator className="my-1 border-hairline" />
              <DropdownMenu.Item
                onClick={() => onDeleteMessage(message.id)}
                className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-error outline-none hover:bg-error/10 hover:text-error ride-focus-ring"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function ReactionButtons({ 
  message, 
  onReact,
  compact = false 
}: { 
  message: ChatMessage; 
  onReact?: (messageId: string, reaction: "like" | "dislike" | null) => void;
  compact?: boolean;
}) {
  if (!onReact) return null;

  return (
    <div className={cn("flex items-center gap-1", compact ? "px-1" : "")}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            onClick={() => onReact(message.id, message.reaction === "like" ? null : "like")}
            aria-label={message.reaction === "like" ? "Remove like" : "Like"}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition-colors ride-focus-ring",
              message.reaction === "like" 
                ? "bg-primary/10 text-primary" 
                : "text-muted-foreground hover:bg-canvas-soft hover:text-foreground"
            )}
          >
            <ThumbsUp className={cn("h-4 w-4", message.reaction === "like" && "fill-current")} />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={4}>
            {message.reaction === "like" ? "Remove like" : "Good response"}
            <Tooltip.Arrow className="fill-ink" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            onClick={() => onReact(message.id, message.reaction === "dislike" ? null : "dislike")}
            aria-label={message.reaction === "dislike" ? "Remove dislike" : "Dislike"}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition-colors ride-focus-ring",
              message.reaction === "dislike" 
                ? "bg-error/10 text-error" 
                : "text-muted-foreground hover:bg-canvas-soft hover:text-foreground"
            )}
          >
            <ThumbsDown className={cn("h-4 w-4", message.reaction === "dislike" && "fill-current")} />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={4}>
            {message.reaction === "dislike" ? "Remove dislike" : "Bad response"}
            <Tooltip.Arrow className="fill-ink" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </div>
  );
}

function CodeBlock({
  code,
  language,
  onCopy,
  onRun,
  filename,
  onCreateFile,
  fileStatus,
}: {
  code: string;
  language?: string;
  onCopy?: () => void;
  onRun?: () => void;
  filename?: string;
  onCreateFile?: (filename: string, content: string) => void;
  fileStatus?: (filename: string) => "idle" | "creating" | "created" | "error";
}) {
  const [isCopied, setIsCopied] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const isLong = code.split("\n").length > 20;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setIsCopied(true);
      if (onCopy) onCopy();
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy code:", err);
    }
  };

  const status = filename && fileStatus ? fileStatus(filename) : null;
  const statusForButton = status;
  const showCreateButton = filename && onCreateFile && (!status || status === "idle" || status === "error");

  return (
    <div className="rounded-lg border border-hairline bg-canvas-soft/70 overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-hairline/50 bg-canvas/50">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-[10px] font-medium text-body opacity-80 truncate">
            {language || "text"}
          </span>
          {filename && (
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-canvas/50 text-[10px] text-muted-foreground font-mono truncate max-w-[200px]">
              <FileText className="h-2.5 w-2.5" />
              {filename}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {showCreateButton && (
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  onClick={() => filename && onCreateFile?.(filename, code)}
                  className="flex h-7 items-center gap-1.5 rounded-lg bg-primary/10 px-3 text-sm font-medium text-primary hover:bg-primary/20 ride-focus-ring"
                  disabled={statusForButton === "creating"}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{statusForButton === "creating" ? "Creating..." : statusForButton === "created" ? "Created" : "Create File"}</span>
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={4}>
                  Create file in workspace
                  <Tooltip.Arrow className="fill-ink" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )}
          {onRun && (
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  onClick={onRun}
                  className="flex h-7 items-center gap-1.5 rounded-lg bg-green/10 px-3 text-sm font-medium text-green hover:bg-green/20 ride-focus-ring"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  <span>Run</span>
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={4}>
                  Run code
                  <Tooltip.Arrow className="fill-ink" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )}
          <button
            onClick={handleCopy}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors ride-focus-ring",
              isCopied ? "bg-success/10 text-success" : "text-muted-foreground hover:bg-canvas-soft hover:text-foreground"
            )}
            title="Copy code"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline truncate line-clamp-1">{isCopied ? "Copied" : "Copy"}</span>
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
            title={expanded ? "Collapse" : isLong ? "Expand" : ""}
            aria-label={expanded ? "Collapse" : isLong ? "Expand" : ""}
          >
            {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div className={cn(
        "p-4 font-mono text-sm leading-relaxed overflow-x-auto",
        !expanded && isLong && "max-h-[300px]"
      )}>
        <pre className="whitespace-pre-wrap text-body">{code}</pre>
      </div>
    </div>
  );
}

function ToolCallCard({ 
  toolCall, 
  onCopy,
  expanded = false,
  onToggleExpand 
}: { 
  toolCall: { id: string; name: string; args?: Record<string, unknown> }; 
  onCopy?: () => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
}) {
  const argsStr = toolCall.args ? JSON.stringify(toolCall.args, null, 2) : "{}";
  const isLong = argsStr.length > 500;

  return (
    <details className={cn("group relative rounded-lg border border-hairline bg-canvas/50 overflow-hidden", expanded && "border-primary/30")}>
      <summary className="flex items-center gap-3 p-3 cursor-pointer list-none">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-magenta/10 text-brand-magenta">
          <Hammer className="h-4 w-4" />
        </div>
        <span className="flex-1 min-w-0 font-medium text-body truncate">{toolCall.name}</span>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </summary>
      <div className="px-3 pb-3 border-t border-hairline/50 bg-canvas/30">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Arguments</span>
          {onCopy && (
            <button
              onClick={onCopy}
              className="flex h-6 items-center gap-1.5 rounded bg-canvas px-2 text-[10px] text-muted-foreground hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
              title="Copy arguments"
            >
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </button>
          )}
        </div>
        <pre className={cn("rounded bg-canvas/80 p-3 text-[11px] text-body overflow-x-auto max-h-[400px] overflow-y-auto", !expanded && isLong && "max-h-32")}>
          <code>{argsStr}</code>
        </pre>
      </div>
    </details>
  );
}

function ThinkingBubble() {
  return (
    <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-hairline bg-canvas-soft/70 px-4 py-3.5 shadow-level-1" role="status" aria-label="RIDE is thinking">
      <span className="ride-typing-dot h-2 w-2 rounded-full bg-brand-orange" aria-hidden="true" />
      <span className="ride-typing-dot h-2 w-2 rounded-full bg-brand-red" style={{ animationDelay: "0.15s" }} aria-hidden="true" />
      <span className="ride-typing-dot h-2 w-2 rounded-full bg-brand-magenta" style={{ animationDelay: "0.3s" }} aria-hidden="true" />
      <span className="ml-2 text-sm text-muted-foreground">Thinking...</span>
    </div>
  );
}

function WelcomeScreen({ onQuickAction }: { onQuickAction: (prompt: string) => void }) {
  const quickActions = [
    { label: "Explain this file", icon: FileText, prompt: "Explain the current file" },
    { label: "Fix a bug", icon: RotateCcw, prompt: "Find and fix bugs in the code" },
    { label: "Generate component", icon: Code, prompt: "Generate a React component" },
    { label: "Write tests", icon: Search, prompt: "Write unit tests for this code" },
    { label: "Refactor code", icon: Sparkles, prompt: "Refactor this code for better readability" },
    { label: "Add documentation", icon: MessageSquare, prompt: "Add JSDoc comments to this file" },
  ];

  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 text-center px-6">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative"
      >
        <span aria-hidden="true" className="ride-orb-ring absolute -inset-3 rounded-full border border-dashed border-link/25" />
        <span
          aria-hidden="true"
          className="ride-orb-ring absolute -inset-3 rounded-full border border-dashed border-transparent [animation-duration:3.5s] [border-top-color:rgba(0,112,243,0.55)]"
        />
        <motion.span
          aria-hidden="true"
          className="absolute -inset-4 rounded-full border border-link/15"
          animate={{ opacity: [0, 0.7, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
        />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-orange/40 via-brand-red/20 to-brand-magenta/35 shadow-level-3 ring-1 ring-brand-ember/30">
          <Sparkles className="h-9 w-9 ride-brand-text" />
        </div>
      </motion.div>

      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">RIDE Agent</h1>
        <p className="mx-auto mt-2 max-w-md text-base leading-7 text-muted-foreground">
          Build, edit, debug, and improve your project with AI. Ask me anything about your codebase.
        </p>
      </div>

      <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
        {quickActions.map((action, i) => {
          const Icon = action.icon;
          return (
            <motion.button
              key={action.label}
              onClick={() => onQuickAction(action.prompt)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.1 + i * 0.05 }}
              className="group relative rounded-xl border border-hairline bg-canvas-soft/60 p-4 text-left transition-all hover:-translate-y-px hover:border-link/40 hover:bg-link/5 hover:text-link hover:shadow-level-2 ride-focus-ring"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-medium text-body">{action.label}</span>
              </div>
              <ArrowUpRight className="absolute right-4 bottom-4 h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </motion.button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-center gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">↵</kbd>
          Send
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">Shift</kbd>
          <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">↵</kbd>
          New line
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">/</kbd>
          Commands
        </span>
      </div>
    </div>
  );
}

function MessageBubble({ 
  message, 
  isLast,
  running,
  hasStream,
  onRegenerate,
  onRetry,
  onReactMessage,
  onCopy,
  onCopyMessage,
  onShare,
  onEdit,
  onDelete,
  onCreateFile,
  fileStatus,
  modelLabel,
}: { 
  message: ChatMessage;
  isLast: boolean;
  running: boolean;
  hasStream: boolean;
  onRegenerate?: (messageId: string) => void;
  onRetry?: (messageId: string) => void;
  onReactMessage?: (messageId: string, reaction: "like" | "dislike" | null) => void;
  onCopy?: (messageId: string) => void;
  onCopyMessage?: (messageId: string) => void;
  onShareMessage?: (messageId: string) => void;
  onEditMessage?: (messageId: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onShare?: (messageId: string) => void;
  onEdit?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
  onCreateFile?: (filename: string, content: string) => void;
  fileStatus?: (filename: string) => "idle" | "creating" | "created" | "error";
  modelLabel?: string;
}) {
  const isUser = message.role === "user";
  const isAssistant = message.role === "assistant";
  const isSystem = message.role === "system";

  if (isSystem) {
    return (
      <motion.div
        key={message.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        className="mx-auto max-w-[92%] rounded-xl bg-warning/10 px-4 py-2.5 text-sm leading-5 text-warning border border-warning/15"
      >
        {message.content}
      </motion.div>
    );
  }

  const handleReact = (reaction: "like" | "dislike" | null) => {
    onReactMessage?.(message.id, reaction);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content).then(() => {
      onCopy?.(message.id);
    });
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ text: message.content });
    } else {
      navigator.clipboard.writeText(message.content);
      onShare?.(message.id);
    }
  };

  if (isUser) {
    return (
      <motion.div
        key={message.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="flex justify-end"
      >
        <div className="min-w-0 max-w-[85%]">
          <div className="ml-auto inline-block max-w-full break-words rounded-2xl rounded-bl-md border border-hairline bg-primary/10 px-4 py-3 text-base leading-7 text-ink shadow-level-1">
            <Markdown text={message.content} />
          </div>
          <div className="mt-1 flex items-center justify-end gap-2">
            <span className="text-[10px] text-muted-foreground">{message.time}</span>
            <MessageActions
              message={message}
              onCopyMessage={handleCopy}
              onShareMessage={handleShare}
              onDeleteMessage={onDelete}
              onEditMessage={onEdit}
              always={isLast}
            />
          </div>
        </div>
      </motion.div>
    );
  }

  return (
<motion.div
      key={message.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={cn("group/msg-hover", MESSAGE_GRID)}
    >
      <AvatarBadge role="assistant" running={running && isLast} streaming={hasStream && isLast} />
      <div className="min-w-0">
        <div className="mb-2 flex items-center gap-2 px-1">
          <span className="text-[11px] font-semibold tracking-wide text-body">RIDE</span>
{(message.model || modelLabel) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-link/20 bg-link/5 px-2 py-0.5 text-[10px] font-medium text-link/90">
                <CircleDot className="h-2 w-2 shrink-0" />
                <span className="truncate" translate="no">{message.model || modelLabel}</span>
                {((message.metadata as Record<string, unknown> | undefined)?.provider as string | undefined) && (
                  <span className="text-[9px] text-muted-foreground opacity-70">
                    {(message.metadata as Record<string, unknown> | undefined)?.provider as string}
                  </span>
                )}
              </span>
            )}
          {message.time && <span className="shrink-0 text-[10px] text-muted-foreground">{message.time}</span>}
          <MessageActions
            message={message}
            onRegenerate={onRegenerate}
            onRetry={onRetry}
            onCopyMessage={handleCopy}
            onShareMessage={handleShare}
            onEditMessage={onEdit}
            onDeleteMessage={onDelete}
            always={isLast && !running}
          />
        </div>
        
        <div className="min-w-0 rounded-2xl rounded-tl-md border border-hairline bg-canvas-soft/70 px-4 py-3.5 shadow-level-1">
          {message.toolCalls && message.toolCalls.length > 0 && (
            <div className="mb-4 space-y-2">
              {message.toolCalls.map((tc, i) => (
                <ToolCallCard
                  key={tc.id}
                  toolCall={tc}
                  onCopy={() => navigator.clipboard.writeText(JSON.stringify(tc.args, null, 2))}
                />
              ))}
            </div>
          )}
          
          <Markdown 
            text={message.content} 
            onCreateFile={onCreateFile}
            fileStatus={fileStatus}
          />
          
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ReactionButtons 
                message={message} 
                onReact={onReactMessage}
                compact
              />
            </div>
            <div className="flex items-center gap-1">
              {message.metadata?.tokens && (
                <span className="text-[10px] text-muted-foreground">
                  {message.metadata.tokens.toLocaleString()} tokens
                </span>
              )}
              {message.metadata?.cost && (
                <span className="text-[10px] text-muted-foreground">
                  ~${message.metadata.cost.toFixed(4)}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function AgentPanel({
  messages,
  onSend,
  onCancel,
  running = false,
  streamingContent,
  placeholder = "Message RIDE Agent…",
  className,
  canCreateFiles = false,
  onCreateFile,
  fileStatus,
  voice = false,
  modelLabel,
  steps = [],
  onRegenerate,
  onRetry,
  autoApprove = false,
  onAutoApprove,
  availableModels,
  selectedModel,
  onModelChange,
  onNewChat,
  onSearchChats,
  currentChatId,
}: AgentPanelProps) {
  const [input, setInput] = React.useState("");
  const [listening, setListening] = React.useState(false);
  const [showLiveSteps, setShowLiveSteps] = React.useState(true);
  const [showModelSelector, setShowModelSelector] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const recognitionRef = React.useRef<{
    start: () => void;
    stop: () => void;
    onresult: ((e: { results: ArrayLike<{ [i: number]: { transcript: string } }> }) => void) | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
  } | null>(null);
  const listeningRef = React.useRef(false);
  const lastIdx = messages.length - 1;
  const liveSteps = steps.filter((s) => s.status === "running" || s.status === "pending").slice(-3);
  const hasStream = Boolean(streamingContent);
  const showTyping = running && !hasStream;

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, streamingContent, running, steps]);

  const submit = (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || running) return;
    setInput("");
    onSend(text);
  };

  const toggleVoice = () => {
    const WebSpeech = (window as unknown as { 
      SpeechRecognition?: new () => unknown; 
      webkitSpeechRecognition?: new () => unknown 
    } & Window);
    const Ctor = WebSpeech.SpeechRecognition ?? WebSpeech.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening) {
      recognitionRef.current?.stop();
      listeningRef.current = false;
      setListening(false);
      return;
    }
    const rec = new (Ctor as new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      start: () => void;
      stop: () => void;
      onresult: ((e: { results: ArrayLike<{ [i: number]: { transcript: string } }> }) => void) | null;
      onend: (() => void) | null;
      onerror: (() => void) | null;
    })();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i]?.[0]?.transcript ?? "";
      }
      setInput(text);
    };
    rec.onend = () => {
      listeningRef.current = false;
      setListening(false);
      if (listeningRef.current) {
        void rec.start();
      }
    };
    rec.onerror = () => {
      listeningRef.current = false;
      setListening(false);
    };
    recognitionRef.current = rec;
    listeningRef.current = true;
    setListening(true);
    rec.start();
  };

  const open = canCreateFiles && onCreateFile ? onCreateFile : undefined;
  
  const handleReact = (messageId: string, reaction: "like" | "dislike" | null) => {
    // Emit reaction event - could be handled by parent
    console.log("Reaction:", messageId, reaction);
  };

  const handleCopy = (messageId: string) => {
    // Could show toast
    console.log("Copied message:", messageId);
  };

  const handleShare = (messageId: string) => {
    console.log("Share message:", messageId);
  };

  const handleEdit = (messageId: string) => {
    const msg = messages.find(m => m.id === messageId);
    if (msg && msg.role === "user") {
      setInput(msg.content);
      // Remove the message so user can re-send
    }
  };

  const handleDelete = (messageId: string) => {
    // Could emit delete event
    console.log("Delete message:", messageId);
  };

  return (
    <Tooltip.Provider delayDuration={250}>
      <div className={cn("relative flex h-full min-h-0 flex-col bg-canvas", className)}>
        {/* Header */}
        <div className="shrink-0 border-b border-hairline bg-canvas/80 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-canvas/90">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {onNewChat && (
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      onClick={onNewChat}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
                      aria-label="New chat"
                    >
                      <MessageSquare className="h-4.5 w-4.5" />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={4}>
                      New chat (Ctrl+N)
                      <Tooltip.Arrow className="fill-ink" />
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              )}
              <div>
                <h2 className="font-mono text-lg font-semibold text-ink">RIDE Agent</h2>
                <p className="text-[11px] text-muted-foreground">
                  {running ? "Working on your request…" : "Ready to help"}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {availableModels && availableModels.length > 0 && (
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      onClick={() => setShowModelSelector(!showModelSelector)}
                      className="flex h-9 items-center gap-2 rounded-lg border border-hairline bg-canvas px-3 text-sm text-body transition-colors hover:border-hairline-strong hover:bg-canvas-soft ride-focus-ring"
                      aria-label="Select model"
                    >
                      <Brain className="h-4 w-4 text-muted-foreground" />
                      <span className="hidden sm:inline truncate max-w-[140px]">
                        {selectedModel?.name || modelLabel || "Select model"}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={4}>
                      Choose AI model
                      <Tooltip.Arrow className="fill-ink" />
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              )}
              
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
                    aria-label="More options"
                  >
                    <MoreHorizontal className="h-4.5 w-4.5" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content className="z-50 min-w-[180px] rounded-md border border-hairline bg-canvas p-1 shadow-level-4" sideOffset={4} align="end">
                    <DropdownMenu.Item
                      className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-body outline-none hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Settings
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-body outline-none hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
                    >
                      <Search className="h-3.5 w-3.5" />
                      Search chats
                    </DropdownMenu.Item>
                    <DropdownMenu.Separator className="my-1 border-hairline" />
                    <DropdownMenu.Item
                      className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-error outline-none hover:bg-error/10 hover:text-error ride-focus-ring"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear conversation
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
          </div>
        </div>

        {/* Model Selector Dropdown */}
        {showModelSelector && availableModels && availableModels.length > 0 && (
          <div className="absolute right-4 top-full z-50 mt-2 w-[280px] rounded-lg border border-hairline bg-canvas p-2 shadow-level-4 animate-in fade-in-0 zoom-in-95">
            <div className="px-2 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Available Models</div>
            <div className="max-h-60 overflow-y-auto">
              {availableModels.map((model) => (
                <button
                  key={model.id}
                  onClick={() => {
                    onModelChange?.(model);
                    setShowModelSelector(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-left transition-colors hover:bg-canvas-soft ride-focus-ring",
                    selectedModel?.id === model.id && "bg-primary/10 text-primary"
                  )}
                >
                  <CircleDot className={cn("h-2 w-2 shrink-0", selectedModel?.id === model.id && "text-primary")} />
                  <div className="flex-1 min-w-0 text-left">
                    <span className="font-medium truncate block">{model.name}</span>
                    {model.provider && <span className="text-[10px] text-muted-foreground truncate block">{model.provider}</span>}
                  </div>
                  {selectedModel?.id === model.id && <Check className="h-3.5 w-3.5 text-primary" />}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowModelSelector(false)}
              className="w-full mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-hairline px-2 py-1.5 text-sm text-muted-foreground hover:bg-canvas-soft hover:text-foreground ride-focus-ring"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          </div>
        )}

        {/* Scroll area — the conversation timeline */}
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 [scrollbar-width:thin] sm:px-6">
          {messages.length === 0 && !running && (
            <WelcomeScreen onQuickAction={submit} />
          )}

          <div className="space-y-7">
            {messages.map((m, idx) => (
              <MessageBubble
                key={m.id}
                message={m}
                isLast={idx === lastIdx}
                running={running}
                hasStream={hasStream}
                onRegenerate={onRegenerate}
                onRetry={onRetry}
                onReactMessage={handleReact}
                onCopyMessage={handleCopy}
                onShareMessage={handleShare}
                onEditMessage={handleEdit}
                onDeleteMessage={handleDelete}
                onCreateFile={open}
                fileStatus={fileStatus}
                modelLabel={modelLabel}
              />
            ))}

            {/* Thinking indicator */}
            {showTyping && !hasStream && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn(MESSAGE_GRID)}>
                <AvatarBadge role="assistant" running />
                <div className="min-w-0 pt-1">
                  <ThinkingBubble />
                </div>
              </motion.div>
            )}

            {/* Streaming response */}
            {hasStream && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cn(MESSAGE_GRID)}>
                <AvatarBadge role="assistant" streaming />
                <div className="min-w-0">
                  <div className="min-w-0 rounded-2xl rounded-tl-md border border-hairline bg-canvas-soft/70 px-4 py-3.5 shadow-level-1">
                    <Markdown 
                      text={streamingContent ?? ""} 
                      className="min-w-0 text-base leading-7 text-body"
                    />
                    <span aria-hidden="true" className="ride-brand-gradient mt-1 inline-block h-3.5 w-1 rounded-full align-text-bottom" />
                  </div>
                </div>
              </motion.div>
            )}

            {/* Live tool execution cards */}
            {running && liveSteps.length > 0 && (
              <div className="ml-12.5">
                <button
                  onClick={() => setShowLiveSteps((v) => !v)}
                  className="mb-2 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground ride-focus-ring"
                >
                  <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-red opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-red" />
                  </span>
                  Live activity
                  <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showLiveSteps && "rotate-180")} />
                </button>
                <AnimatePresence initial={false}>
                  {showLiveSteps && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="space-y-2 overflow-hidden"
                    >
                      {liveSteps.map((s, i) => (
                        <motion.div
                          key={s.id}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.06 }}
                          className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-hairline bg-canvas-soft/80 py-2.5 pl-3 pr-3.5 shadow-level-1 transition-colors hover:border-link/30"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-magenta/10 text-brand-magenta">
                            {s.kind === "permission" ? (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            ) : s.kind === "error" ? (
                              <RotateCcw className="h-3.5 w-3.5 text-error" />
                            ) : (
                              <Hammer className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-body">{s.label}</span>
                          {s.detail && (
                            <Tooltip.Root>
                              <Tooltip.Trigger asChild>
                                <span className="text-muted-foreground hover:text-foreground underline underline-offset-1 cursor-help">
                                  Details
                                </span>
                              </Tooltip.Trigger>
                              <Tooltip.Portal>
                                <Tooltip.Content className="z-50 max-w-md rounded-md bg-ink px-3 py-2 text-sm text-canvas shadow-level-4" sideOffset={4}>
                                  {s.detail}
                                  <Tooltip.Arrow className="fill-ink" />
                                </Tooltip.Content>
                              </Tooltip.Portal>
                            </Tooltip.Root>
                          )}
                          {s.status === "running" && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-orange/10 px-2 py-0.5 text-[10px] font-semibold text-brand-orange">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              RUNNING
                            </span>
                          )}
                          <span aria-hidden="true" className="ride-shimmer-bar absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-brand-red/70 to-transparent" />
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="shrink-0 border-t border-hairline bg-canvas/60 px-4 pt-3 pb-4 backdrop-blur supports-[backdrop-filter]:bg-canvas/85 ride-composer-gap">
          {/* Top bar: hint, auto-approve, model selector */}
          <div className="mb-3 flex items-center justify-between gap-3 flex-wrap px-1">
            <span className="text-[10px] text-muted-foreground">
              <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">↵</kbd> Send &nbsp;
              <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">Shift</kbd>
              <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">↵</kbd> New line &nbsp;
              <kbd className="rounded border border-hairline bg-canvas-soft px-1.5 font-mono">/</kbd> Commands
            </span>
            <div className="flex items-center gap-3 flex-wrap">
              {running && (
                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-ember" aria-hidden="true" />
                  Working…
                </span>
              )}
              {onAutoApprove && (
                <span className="inline-flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">Auto-approve</span>
                  <button
                    role="switch"
                    aria-checked={autoApprove}
                    aria-label="Toggle auto-approve for tool calls"
                    onClick={() => onAutoApprove(!autoApprove)}
                    className={cn(
                      "relative h-5 w-9 rounded-full border transition-colors duration-200 ride-focus-ring",
                      autoApprove ? "border-brand-red bg-brand-red" : "border-hairline-strong bg-canvas-soft",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full shadow-level-2 transition-all duration-200",
                        autoApprove ? "left-[calc(100%-0.625rem)] bg-white" : "left-[0.375rem] bg-muted-foreground",
                      )}
                    />
                  </button>
                </span>
              )}
            </div>
          </div>

          {/* Input bar with model selector */}
          <div className={cn(
            "flex items-end gap-2 rounded-2xl border bg-canvas-soft/80 px-3 py-2 shadow-level-2 transition-all",
            voice && listening ? (
              "border-error/50 ring-2 ring-error/15"
            ) : listening ? (
              "border-error/50 ring-2 ring-error/15"
            ) : "border-hairline hover:border-hairline-strong focus-within:border-link/40 focus-within:ring-2 focus-within:ring-link/10"
          )}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              placeholder={listening ? "Listening…" : placeholder}
              aria-label="Message the agent"
              className="min-h-10 max-h-48 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base leading-6 text-ink outline-none placeholder:text-muted-foreground"
            />

            {voice && (
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <button
                    onClick={toggleVoice}
                    title={listening ? "Stop voice input" : "Voice input (mic)"}
                    aria-label={listening ? "Stop voice input" : "Voice input (mic)"}
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ride-focus-ring",
                      listening ? "bg-error/10 text-error" : "text-muted-foreground hover:bg-canvas-soft hover:text-foreground",
                    )}
                  >
                    {listening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={6}>
                    {listening ? "Stop voice input" : "Voice input (mic)"}
                    <Tooltip.Arrow className="fill-ink" />
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            )}

            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  onClick={() => submit()}
                  title="Send (Enter)"
                  aria-label="Send message (Enter)"
                  disabled={!input.trim() && !running}
                  className="group/send relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full ride-brand-gradient text-on-primary shadow-level-2 transition-all hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:shadow-none disabled:hover:brightness-100 ride-focus-ring"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-500 ease-out group-hover/send:translate-x-full"
                  />
                  <Send className="h-5 w-5" />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={6}>
                  Send (Enter)
                  <Tooltip.Arrow className="fill-ink" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </div>
        </div>
      </div>
    </Tooltip.Provider>
  );
}
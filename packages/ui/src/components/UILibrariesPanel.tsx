import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as Tabs from "@radix-ui/react-tabs";
import * as Select from "@radix-ui/react-select";
import { motion, AnimatePresence } from "motion/react";
import { 
  Sparkles, Search, X, Copy, Check, Eye, Code2, Loader2, 
  Palette, Layout, Layers, Wand2,
  ExternalLink, Github, Star, Download, Heart,
  ChevronRight, ChevronDown, Filter
} from "lucide-react";
import { cn } from "../lib/cn";
import { UI_LIBRARY_SOURCES } from "../lib/ui-libraries";
import type { UILibrarySource } from "../lib/ui-libraries";

const PAGE_SIZE = 24;

interface UILibrariesPanelProps {
  api: { 
    list: () => Promise<{ libraries: UILibrarySource[] }>; 
    read: (libId: string, componentPath: string) => Promise<{ ok: boolean; content?: string; attribution?: string; error?: string }>;
  };
}

export function UILibrariesPanel({ api }: { api: { list: () => Promise<{ libraries: UILibrarySource[] }>; read: (libId: string, componentPath: string) => Promise<{ ok: boolean; content?: string; attribution?: string; error?: string }> } }) {
  const [libraries, setLibraries] = React.useState<UILibrarySource[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState<"all" | "recommended" | "installed" | "search">("recommended");
  const [selectedLib, setSelectedLib] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<{ content?: string; attribution?: string; error?: string; loading: boolean } | null>(null);
  const [category, setCategory] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [selectedComponent, setSelectedComponent] = React.useState<{ libraryId: string; componentPath: string; content?: string; attribution?: string; error?: string; loading: boolean } | null>(null);
  const [activeCategory, setActiveCategory] = React.useState<string | null>(null);

  React.useEffect(() => {
    void api.list().then((res) => {
      setLibraries(res.libraries);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [api]);

  const allCategories = React.useMemo(() => {
    const categories = new Set<string>();
    libraries.forEach(lib => lib.categories.forEach(cat => categories.add(cat)));
    return Array.from(categories).sort();
  }, [libraries]);

  const filteredLibraries = React.useMemo(() => {
    let filtered = libraries;

    // Filter by active tab
    switch (activeTab) {
      case "recommended":
        filtered = filtered.filter(lib => lib.isRecommended);
        break;
      case "installed":
        filtered = filtered.filter(lib => lib.isInstalled);
        break;
      case "search":
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          filtered = filtered.filter(lib => 
            lib.name.toLowerCase().includes(q) ||
            lib.displayName.toLowerCase().includes(q) ||
            lib.description.toLowerCase().includes(q) ||
            lib.categories.some(cat => cat.toLowerCase().includes(q)) ||
            lib.features.some(f => f.toLowerCase().includes(q))
          );
        }
        break;
    }

    // Filter by category
    if (activeCategory) {
      filtered = filtered.filter(lib => lib.categories.includes(activeCategory));
    }

    // Filter by search query
    if (searchQuery.trim() && activeTab !== "search") {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(lib => 
        lib.name.toLowerCase().includes(q) ||
        lib.displayName.toLowerCase().includes(q) ||
        lib.description.toLowerCase().includes(q) ||
        lib.categories.some(cat => cat.toLowerCase().includes(q)) ||
        lib.features.some(f => f.toLowerCase().includes(q))
      );
    }

    return filtered;
  }, [libraries, activeTab, searchQuery, activeCategory]);

  const installLibrary = async (libId: string) => {
    // In a real implementation, this would call the installation API
    console.log(`Installing library: ${libId}`);
    // For now, just show a toast or update local state
  };

  const openDetail = (lib: UILibrarySource) => {
    setSelectedLib(lib.id);
    setDetail({ loading: true });
    // In a real implementation, this would fetch library details
    setTimeout(() => {
      setDetail({ 
        content: `# ${lib.displayName}\n\n${lib.description}\n\n## Features\n${lib.features.map(f => `- ${f}`).join('\n')}\n\n## Categories\n${lib.categories.map(c => `- ${c}`).join('\n')}\n\n## Install\n\`\`\`bash\n${lib.installCommand}\n\`\`\`\n\n[Website](${lib.website}) | [GitHub](${lib.github})${lib.npm ? `\n[npm](${lib.npm})` : ''}`,
        attribution: `Source: ${lib.website} | GitHub: ${lib.github}`,
        loading: false 
      });
    }, 500);
  };

  const openComponentDetail = async (libId: string, componentPath: string) => {
    setSelectedComponent({ libraryId: libId, componentPath, loading: true });
    try {
      const res = await api.read(libId, componentPath);
      if (res.ok) {
        setSelectedComponent({ libraryId: libId, componentPath, content: res.content, attribution: res.attribution, loading: false });
      } else {
        setSelectedComponent({ libraryId: libId, componentPath, error: res.error ?? "Failed to load", loading: false });
      }
    } catch (error) {
      setSelectedComponent({ libraryId: libId, componentPath, error: error instanceof Error ? error.message : String(error), loading: false });
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-600 animate-spin">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <p className="text-gray-600">Loading UI Libraries...</p>
        </div>
      </div>
    );
  }

  const filteredLibraries = React.useMemo(() => {
    let filtered = libraries;

    // Filter by active tab
    switch (activeTab) {
      case "recommended":
        filtered = filtered.filter(lib => lib.isRecommended);
        break;
      case "installed":
        filtered = filtered.filter(lib => lib.isInstalled);
        break;
      case "search":
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          filtered = filtered.filter(lib => 
            lib.name.toLowerCase().includes(q) ||
            lib.displayName.toLowerCase().includes(q) ||
            lib.description.toLowerCase().includes(q) ||
            lib.categories.some(cat => cat.toLowerCase().includes(q)) ||
            lib.features.some(f => f.toLowerCase().includes(q))
          );
        }
        break;
    }

    // Filter by category
    if (activeCategory) {
      filtered = filtered.filter(lib => lib.categories.includes(activeCategory));
    }

    // Filter by search query
    if (searchQuery.trim() && activeTab !== "search") {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(lib => 
        lib.name.toLowerCase().includes(q) ||
        lib.displayName.toLowerCase().includes(q) ||
        lib.description.toLowerCase().includes(q) ||
        lib.categories.some(cat => cat.toLowerCase().includes(q)) ||
        lib.features.some(f => f.toLowerCase().includes(q))
      );
    }

    return filtered;
  }, [libraries, activeTab, searchQuery, activeCategory]);

  const installLibrary = async (libId: string) => {
    // In a real implementation, this would call the installation API
    console.log(`Installing library: ${libId}`);
    // For now, just show a toast or update local state
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-600 animate-spin">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <p className="text-gray-600">Loading UI Libraries...</p>
        </div>
      </div>
    );
  }

  const totalLibraries = libraries.length;
  const recommendedCount = libraries.filter(l => l.isRecommended).length;
  const installedCount = libraries.filter(l => l.isInstalled || false).length;

  const shown = Math.min((page + 1) * PAGE_SIZE, filteredLibraries.length);

  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="flex h-full min-h-0 flex-col">
        {/* header */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-hairline px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 text-white" aria-hidden="true">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-semibold leading-4 text-ink">UI Libraries</p>
              <p className="text-[10.5px] leading-4 text-mute">
                {loading ? "Loading libraries…" : `${libraries.length} libraries · {recommendedCount} recommended · {installedCount} installed`}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" aria-hidden="true" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search libraries, components, features…"
                  aria-label="Search UI libraries"
                  className="h-8 w-full max-w-xs rounded-lg border border-hairline bg-canvas-soft pl-8 pr-8 text-[12.5px] text-ink outline-none transition-colors placeholder:text-mute focus:border-link/40 focus:ring-1 focus:ring-link/15"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    title="Clear search"
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-mute transition-colors hover:text-body ride-focus-ring"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* tabs */}
          <Tabs.Root value={activeTab} onValueChange={(val) => setActiveTab(val as any)} className="flex gap-1">
            <Tabs.List className="flex gap-1 bg-canvas-soft rounded-lg p-1" aria-label="Library filters">
              <Tabs.Trigger value="recommended" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors data-[state=active]:bg-canvas data-[state=active]:text-ink data-[state=inactive]:text-body">
                <Star className="h-3.5 w-3.5" /> Recommended
              </Tabs.Trigger>
              <Tabs.Trigger value="installed" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors data-[state=active]:bg-canvas data-[state=active]:text-ink data-[state=inactive]:text-body">
                <Download className="h-3.5 w-3.5" /> Installed
              </Tabs.Trigger>
              <Tabs.Trigger value="search" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors data-[state=active]:bg-canvas data-[state=active]:text-ink data-[state=inactive]:text-body">
                <Search className="h-3.5 w-3.5" /> Search
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
        </div>

        {/* category chips */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-hairline px-4 py-2.5">
          <button
            onClick={() => setActiveCategory(null)}
            className={cn(
              "rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors ride-focus-ring",
              !activeCategory ? "border-link/40 bg-link/10 text-link" : "border-hairline bg-canvas-soft text-body hover:border-hairline-strong",
            )}
          >
            All
          </button>
          {(() => {
            const categories = new Set<string>();
            libraries.forEach(lib => lib.categories.forEach(cat => categories.add(cat)));
            return Array.from(categories).sort().map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(category === cat ? null : cat)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors ride-focus-ring",
                  activeCategory === cat ? "border-link/40 bg-link/10 text-link" : "border-hairline bg-canvas-soft text-body hover:border-hairline-strong",
                )}
              >
                {cat}
                <span className="ml-1 text-[10px] text-mute tabular-nums">
                  {libraries.filter(l => l.categories.includes(cat)).length}
                </span>
              </button>
            ))}
          )()}
        </div>

        {/* grid */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-40 animate-pulse rounded-xl border border-hairline bg-canvas-soft" aria-hidden="true" />
              ))}
            </div>
          ) : filteredLibraries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <Search className="h-6 w-6 text-mute" aria-hidden="true" />
              <p className="text-sm text-body">No libraries match “{searchQuery || activeCategory || activeTab}”</p>
              <p className="text-xs text-mute">Try another keyword or clear the filter.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredLibraries.slice(0, shown).map((lib) => (
                  <LibraryCard 
                    key={lib.id} 
                    lib={lib} 
                    onOpen={openDetail}
                    onInstall={installLibrary}
                  />
                ))}
              </div>
              {filteredLibraries.length > PAGE_SIZE && (
                <div className="mt-6 flex justify-center">
                  <button
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-hairline bg-canvas-soft px-5 py-2 text-[12.5px] font-medium text-body transition-colors hover:border-hairline-strong hover:text-ink ride-focus-ring"
                  >
                    Load more ({filteredLibraries.length - shown} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* footer */}
        <p className="shrink-0 border-t border-hairline px-4 py-2 text-[10px] text-mute">
          Curated from{" "}
          <a href="https://github.com/magicuidesign/magicui" target="_blank" rel="noreferrer" className="text-link hover:underline" translate="no">
            magicui
          </a>{" "}
          ·{" "}
          <a href="https://ui.shadcn.com" target="_blank" rel="noreferrer" className="text-link hover:underline" translate="no">
            shadcn/ui
          </a>{" "}
          ·{" "}
          <a href="https://uiverse.io" target="_blank" rel="noreferrer" className="text-link hover:underline" translate="no">
            uiverse.io (Galaxy)
          </a>{" "}
          ·{" "}
          <a href="https://www.radix-ui.com" target="_blank" rel="noreferrer" className="text-link hover:underline" translate="no">
            Radix UI
          </a>{" "}
          ·{" "}
          <a href="https://ui.shadcn.com" target="_blank" rel="noreferrer" className="text-link hover:underline" translate="no">
            shadcn/ui
          </a>{" "}
          — MIT licensed, community-driven components
        </p>

        {/* detail dialog */}
        <Dialog.Root open={Boolean(selectedLib)} onOpenChange={(open) => !open && setSelectedLib(null)}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[min(880px,92vw)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas shadow-level-5 ride-focus-ring">
              <AnimatePresence>
                {selectedLib && (
                  <motion.div
                    initial={{ opacity: 0, y: 16, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="flex max-h-full flex-col"
                  >
                    {/* dialog header */}
                    <div className="flex shrink-0 items-center gap-3 border-b border-hairline px-5 py-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 text-white" aria-hidden="true">
                            <Sparkles className="h-3.5 w-3.5" />
                          </span>
                          <Dialog.Title className="truncate font-mono text-[13px] font-medium text-ink" translate="no">
                            {selectedLib && UI_LIBRARY_SOURCES[selectedLib as keyof typeof UI_LIBRARY_SOURCES]?.displayName}
                          </Dialog.Title>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-mute">
                          <span className="rounded-full bg-canvas-soft px-1.5 py-px font-medium text-body">{selectedLib && UI_LIBRARY_SOURCES[selectedLib as keyof typeof UI_LIBRARY_SOURCES]?.categories[0]}</span>
                          {detail?.attribution && <span className="truncate" translate="no">{detail.attribution.replace("From Uiverse.io by", "by")}</span>}
                        </p>
                      </div>
                      <Dialog.Close asChild>
                        <button
                          title="Close (Esc)"
                          aria-label="Close preview"
                          className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-mute transition-colors hover:bg-canvas-soft hover:text-body ride-focus-ring"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </Dialog.Close>
                    </div>

                    {/* dialog body */}
                    <div className="grid min-h-0 flex-1 grid-rows-[240px_1fr] md:grid-cols-2 md:grid-rows-1">
                      {/* preview */}
                      <div className="relative overflow-hidden border-b border-hairline bg-white md:border-b-0 md:border-r">
                        {detail?.loading ? (
                          <div className="flex h-full items-center justify-center">
                            <Loader2 className="h-5 w-5 animate-spin text-mute" aria-label="Loading preview" />
                          </div>
                        ) : detail?.content ? (
                          <div className="h-full w-full overflow-auto p-4 font-mono text-[11px] leading-5 text-body whitespace-pre-wrap">
                            {detail?.content}
                          </div>
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-mute">{detail?.error ?? "No preview"}</div>
                        )}
                        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white/90 px-2 py-0.5 text-[10px] font-medium text-body shadow-level-1" aria-hidden="true">
                          <Eye className="h-3 w-3" /> Preview
                        </span>
                      </div>

                      {/* code */}
                      <div className="flex min-h-0 flex-col">
                        <div className="flex shrink-0 items-center gap-2 border-b border-hairline px-4 py-2.5">
                          <Code2 className="h-3.5 w-3.5 text-mute" aria-hidden="true" />
                          <span className="text-[11px] font-medium text-mute">Markdown / Markdown</span>
                          <CopyCodeButton
                            code={detail?.content ?? ""}
                            className="ml-auto"
                            title="Copy library info"
                          />
                        </div>
                        <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[11px] leading-5 text-body whitespace-pre-wrap">
                          {detail?.content ?? "…"}
                        </pre>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </Tooltip.Provider>
  );
}

function LibraryCard({ lib, onOpen, onInstall }: { lib: UILibrarySource; onOpen: (lib: UILibrarySource) => void; onInstall: (libId: string) => void }) {
  const isInstalled = lib.isInstalled || false;

  return (
    <motion.button
      type="button"
      onClick={() => onOpen(lib)}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15, delay: Math.min(0, 8) * 0.02 }}
      className="group flex flex-col overflow-hidden rounded-xl border border-hairline bg-canvas text-left transition-all duration-200 hover:border-link/40 hover:shadow-level-3 ride-focus-ring"
      title={`View ${lib.displayName}`}
    >
      <div className="relative flex h-36 items-center justify-center overflow-hidden bg-white">
        <div className="flex h-full w-full items-center justify-center">
          <span className="text-4xl" role="img" aria-label={lib.logo || lib.displayName}>
            {lib.logo || '📦'}
          </span>
        </div>
        <span className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white/80 to-transparent" aria-hidden="true" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 text-white" aria-hidden="true">
            <Sparkles className="h-3 w-3" />
          </span>
          <h3 className="truncate font-semibold text-ink">{lib.displayName}</h3>
        </div>
        <p className="text-sm text-body line-clamp-2 mb-3">{lib.description}</p>
        
        <div className="flex flex-wrap gap-1 mb-3">
          {lib.categories.slice(0, 4).map((cat) => (
            <span key={cat} className="rounded-full bg-canvas-soft px-2 py-0.5 text-[10px] font-medium text-body">{cat}</span>
          ))}
          {lib.categories.length > 4 && (
            <span className="rounded-full bg-canvas-soft px-2 py-0.5 text-[10px] font-medium text-mute">
              +{lib.categories.length - 4} more
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 mt-auto pt-3 border-t border-hairline">
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-[11px] text-mute">
              <Github className="h-3.5 w-3.5" />
              <span className="text-[11px] font-medium">{lib.components.toLocaleString()} components</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-mute mt-1">
              <Star className="h-3.5 w-3.5" />
              <span className="text-[11px] font-medium">{(lib.stars ?? 0).toLocaleString()} stars</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); onInstall(lib.id); }}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-hairline bg-canvas-soft px-3 text-[12px] font-medium text-body transition-colors hover:border-link/40 hover:bg-canvas hover:text-ink ride-focus-ring"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install</span>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-hairline bg-canvas-soft px-3 text-[12px] font-medium text-body transition-colors hover:border-link/40 hover:bg-canvas hover:text-ink ride-focus-ring"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Docs</span>
            </button>
          </div>
        </div>
      </div>
    </motion.button>
  );
}

function CopyCodeButton({ code, className, title }: { code: string; className?: string; title: string }) {
  const [copied, setCopied] = React.useState(false);
  const copy = () => {
    if (!code) return;
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          onClick={copy}
          disabled={!code}
          aria-label={title}
          title={title}
          className={cn(
            "flex h-6 items-center gap-1 rounded-md border border-hairline bg-canvas-soft px-2 text-[11px] font-medium text-body transition-colors hover:border-hairline-strong hover:text-ink disabled:opacity-40 ride-focus-ring",
            copied && "border-success/40 text-success",
            className,
          )}
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="z-50 rounded-md bg-ink px-2 py-1 text-[10.5px] text-canvas shadow-level-4" sideOffset={4}>
          {copied ? "Copied to clipboard" : title}
          <Tooltip.Arrow className="fill-ink" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
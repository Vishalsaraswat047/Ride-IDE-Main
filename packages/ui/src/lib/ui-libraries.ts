import type { GalaxyComponent, GalaxyCategory } from "@ride/contracts";

export interface UILibrary {
  id: string;
  name: string;
  description: string;
  source: string;
  version: string;
  stars: number;
  components: number;
  categories: string[];
  framework: "react" | "vue" | "svelte" | "html" | "universal";
  styling: "tailwind" | "css" | "styled-components" | "emotion" | "css-modules" | "universal";
  license: string;
  starsUrl: string;
  docsUrl: string;
  githubUrl: string;
  npmPackage?: string;
  installCommand?: string;
  features: string[];
  tags: string[];
}

export interface UIComponentLibrary {
  id: string;
  libraryId: string;
  name: string;
  description: string;
  category: string;
  subcategory?: string;
  previewUrl?: string;
  code: string;
  dependencies: string[];
  tags: string[];
  framework: "react" | "vue" | "svelte" | "html" | "universal";
  styling: "tailwind" | "css" | "styled-components" | "emotion" | "css-modules";
  complexity: "simple" | "medium" | "complex";
  accessibility: "full" | "partial" | "none";
  responsive: boolean;
  darkMode: boolean;
  animation: boolean;
}

export interface UILibrarySource {
  id: string;
  name: string;
  displayName: string;
  description: string;
  logo?: string;
  color: string;
  gradient: string;
  website: string;
  github: string;
  npm?: string;
  components: number;
  categories: string[];
  framework: string;
  styling: string;
  license: string;
  installCommand: string;
  features: string[];
  isOfficial: boolean;
  isRecommended: boolean;
  priority: number;
  isInstalled?: boolean;
  stars?: number;
}

export const UI_LIBRARY_SOURCES: Record<string, UILibrarySource> = {
  "magicui": {
    id: "magicui",
    name: "MagicUI",
    displayName: "MagicUI",
    description: "Beautiful, animated React components built with Tailwind CSS and Framer Motion. Over 150 animated components.",
    logo: "✨",
    color: "#8b5cf6",
    gradient: "from-violet-500 to-purple-600",
    website: "https://magicui.design",
    github: "https://github.com/magicuidesign/magicui",
    npm: "magicui",
    components: 150,
    categories: ["animations", "backgrounds", "buttons", "cards", "forms", "navigation", "typography", "data-display", "feedback", "layout"],
    framework: "react",
    styling: "tailwind",
    license: "MIT",
    installCommand: "npx shadcn-ui@latest add https://magicui.design/r/button.json",
    features: [
      "150+ animated components",
      "Built with Tailwind CSS & Framer Motion",
      "Copy-paste installation",
      "TypeScript support",
      "Dark mode ready",
      "Accessible by default",
      "Customizable animations",
      "Tree-shakeable"
    ],
    isOfficial: true,
    isRecommended: true,
    priority: 1
  },
  "shadcn-ui": {
    id: "shadcn-ui",
    name: "shadcn/ui",
    displayName: "shadcn/ui",
    description: "Beautifully designed, accessible components built with Radix UI and Tailwind CSS. Copy-paste components you own.",
    logo: "🎨",
    color: "#000000",
    gradient: "from-gray-900 to-gray-700",
    website: "https://ui.shadcn.com",
    github: "https://github.com/shadcn-ui/ui",
    npm: "shadcn-ui",
    components: 60,
    categories: ["form", "navigation", "data-display", "overlay", "feedback", "layout", "typography"],
    framework: "react",
    styling: "tailwind",
    license: "MIT",
    installCommand: "npx shadcn-ui@latest add button",
    features: [
      "Beautiful, accessible components",
      "Built on Radix UI primitives",
      "Tailwind CSS styling",
      "Copy-paste (not npm package)",
      "Fully customizable",
      "Dark mode support",
      "TypeScript first",
      "Composable components"
    ],
    isOfficial: true,
    isRecommended: true,
    priority: 2
  },
  "galaxy": {
    id: "galaxy",
    name: "Galaxy (uiverse.io)",
    displayName: "Galaxy",
    description: "3,800+ community-sourced UI components from uiverse.io. HTML/CSS components, MIT licensed.",
    logo: "🌌",
    color: "#f97316",
    gradient: "from-orange-500 to-amber-600",
    website: "https://uiverse.io",
    github: "https://github.com/uiverse",
    components: 3800,
    categories: ["buttons", "cards", "forms", "loaders", "navbars", "animations", "text-effects", "backgrounds", "cards", "inputs"],
    framework: "html",
    styling: "css",
    license: "MIT",
    installCommand: "Copy HTML/CSS from uiverse.io",
    features: [
      "3,800+ community components",
      "Pure HTML/CSS (no JS required)",
      "MIT licensed",
      "Community driven",
      "Copy-paste HTML/CSS",
      "Framework agnostic",
      "MIT licensed"
    ],
    isOfficial: true,
    isRecommended: true,
    priority: 3
  },
  "acernity-ui": {
    id: "acernity-ui",
    name: "Acernity UI",
    displayName: "Acernity UI",
    description: "Modern, accessible React components with Tailwind CSS. Focus on developer experience and customization.",
    color: "#0ea5e9",
    gradient: "from-sky-500 to-blue-600",
    website: "https://acernity-ui.com",
    github: "https://github.com/acernity/acernity-ui",
    components: 80,
    categories: ["form", "data-display", "navigation", "feedback", "layout"],
    framework: "react",
    styling: "tailwind",
    license: "MIT",
    installCommand: "npm install acernity-ui",
    features: [
      "Type-safe components",
      "Compound component patterns",
      "Dark mode support",
      "Accessible by default",
      "Tree-shakeable"
    ],
    isOfficial: false,
    isRecommended: true,
    priority: 4
  },
  "radix-ui": {
    id: "radix-ui",
    name: "Radix UI",
    displayName: "Radix UI",
    description: "Unstyled, accessible UI primitives for React. Build accessible design systems without styling opinions.",
    color: "#1a1a1a",
    gradient: "from-gray-900 to-gray-700",
    website: "https://www.radix-ui.com",
    github: "https://github.com/radix-ui/primitives",
    components: 30,
    categories: ["dialog", "dropdown", "tooltip", "select", "tabs", "accordion", "toast", "slider", "slider", "checkbox"],
    framework: "react",
    styling: "universal",
    license: "MIT",
    installCommand: "npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu",
    features: [
      "Headless/Unstyled",
      "WAI-ARIA compliant",
      "Uncontrolled/Controlled",
      "Composable primitives",
      "TypeScript support",
      "Zero dependencies"
    ],
    isOfficial: true,
    isRecommended: true,
    priority: 5
  },
  "tailwind-ui": {
    id: "tailwind-ui",
    name: "Tailwind UI",
    displayName: "Tailwind UI",
    description: "Official Tailwind CSS components by the creators of Tailwind CSS. Production-ready components.",
    color: "#06b6d4",
    gradient: "from-cyan-500 to-teal-600",
    website: "https://tailwindui.com",
    github: "https://github.com/tailwindlabs/tailwindui",
    components: 500,
    categories: ["application-ui", "marketing", "ecommerce", "authentication", "dashboard", "layout"],
    framework: "react",
    styling: "tailwind",
    license: "Commercial",
    installCommand: "Purchase from tailwindui.com",
    features: [
      "500+ production-ready components",
      "Multiple frameworks (React, Vue, HTML)",
      "Figma files included",
      "Regular updates",
      "Commercial license"
    ],
    isOfficial: true,
    isRecommended: false,
    priority: 6
  },
  "daisyui": {
    id: "daisyui",
    name: "daisyUI",
    displayName: "daisyUI",
    description: "The most popular component library for Tailwind CSS. Pure CSS component classes.",
    color: "#5a0ef6",
    gradient: "from-purple-600 to-indigo-600",
    website: "https://daisyui.com",
    github: "https://github.com/saadeghi/daisyui",
    npm: "daisyui",
    components: 50,
    categories: ["button", "card", "form", "navbar", "modal", "dropdown", "tooltip", "accordion"],
    framework: "universal",
    styling: "tailwind",
    license: "MIT",
    installCommand: "npm install -D daisyui",
    features: [
      "Pure CSS (no JS)",
      "20+ themes built-in",
      "Lightweight",
      "Customizable themes",
      "Framework agnostic"
    ],
    isOfficial: true,
    isRecommended: true,
    priority: 7
  },
  "flowbite": {
    id: "flowbite",
    name: "Flowbite",
    displayName: "Flowbite",
    description: "Open-source UI component library built with Tailwind CSS. Includes interactive components with Alpine.js.",
    color: "#3b82f6",
    gradient: "from-blue-500 to-indigo-600",
    website: "https://flowbite.com",
    github: "https://github.com/themesberg/flowbite",
    npm: "flowbite",
    components: 100,
    categories: ["button", "card", "form", "modal", "navbar", "dropdown", "date-picker", "sidebar"],
    framework: "universal",
    styling: "tailwind",
    license: "MIT",
    installCommand: "npm install flowbite",
    features: [
      "Interactive components (Alpine.js)",
      "Dark mode support",
      "Responsive design",
      "React/Vue/Svelte support",
      "Tailwind CSS v3+"
    ],
    isOfficial: true,
    isRecommended: false,
    priority: 8
  },
  "headless-ui": {
    id: "headless-ui",
    name: "Headless UI",
    displayName: "Headless UI",
    description: "Completely unstyled, fully accessible UI components for React and Vue. By the makers of Tailwind CSS.",
    color: "#06b6d4",
    gradient: "from-cyan-500 to-teal-600",
    website: "https://headlessui.com",
    github: "https://github.com/tailwindlabs/headlessui",
    components: 15,
    categories: ["dialog", "listbox", "combobox", "dialog", "disclosure", "menu", "radio-group", "switch", "tabs", "transition"],
    framework: "react",
    styling: "universal",
    license: "MIT",
    installCommand: "npm install @headlessui/react",
    features: [
      "Unstyled components",
      "Fully accessible",
      "React & Vue support",
      "Zero dependencies",
      "Tailwind CSS friendly"
    ],
    isOfficial: true,
    isRecommended: true,
    priority: 9
  },
  "arco-design": {
    id: "arco-design",
    name: "Arco Design",
    displayName: "Arco Design",
    description: "A comprehensive React UI component library from ByteDance. Enterprise-grade design system.",
    color: "#165dff",
    gradient: "from-blue-600 to-indigo-600",
    website: "https://arco.design",
    github: "https://github.com/arco-design/arco-design",
    npm: "@arco-design/web-react",
    components: 100,
    categories: ["basic", "layout", "navigation", "data-entry", "data-display", "feedback", "other"],
    framework: "react",
    styling: "css-in-js",
    license: "MIT",
    installCommand: "npm install @arco-design/web-react",
    features: [
      "Enterprise-grade components",
      "Internationalization (i18n)",
      "Theme customization",
      "TypeScript support",
      "Comprehensive docs"
    ],
    isOfficial: true,
    isRecommended: false,
    priority: 10
  }
} as const;

export type UILibraryId = keyof typeof UI_LIBRARY_SOURCES;

export interface UILibrarySource {
  id: string;
  name: string;
  displayName: string;
  description: string;
  logo?: string;
  color: string;
  gradient: string;
  website: string;
  github: string;
  npm?: string;
  components: number;
  categories: string[];
  framework: string;
  styling: string;
  license: string;
  installCommand: string;
  features: string[];
  isOfficial: boolean;
  isRecommended: boolean;
  priority: number;
  isInstalled?: boolean;
  stars?: number;
}

export interface UILibraryRegistry {
  sources: Record<string, UILibrarySource>;
  getLibrary: (id: string) => UILibrarySource | undefined;
  getAllLibraries: () => UILibrarySource[];
  getRecommended: () => UILibrarySource[];
  getByFramework: (framework: string) => UILibrarySource[];
  getByStyling: (styling: string) => UILibrarySource[];
  search: (query: string) => UILibrarySource[];
  getCategories: () => string[];
}

class UILibraryRegistryImpl implements UILibraryRegistry {
  sources: Record<string, UILibrarySource> = UI_LIBRARY_SOURCES as Record<string, UILibrarySource>;

  getLibrary(id: string): UILibrarySource | undefined {
    return this.sources[id];
  }

  getAllLibraries(): UILibrarySource[] {
    return Object.values(this.sources).sort((a, b) => a.priority - b.priority);
  }

  getRecommended(): UILibrarySource[] {
    return Object.values(this.sources).filter(s => s.isRecommended).sort((a, b) => a.priority - b.priority);
  }

  getByFramework(framework: string): UILibrarySource[] {
    return Object.values(this.sources).filter(s => 
      s.framework === framework || s.framework === "universal"
    ).sort((a, b) => a.priority - b.priority);
  }

  getByStyling(styling: string): UILibrarySource[] {
    return Object.values(this.sources).filter(s => 
      s.styling === styling || s.styling === "universal"
    ).sort((a, b) => a.priority - b.priority);
  }

  search(query: string): UILibrarySource[] {
    const q = query.toLowerCase();
    return Object.values(this.sources).filter(s => 
      s.name.toLowerCase().includes(q) ||
      s.displayName.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.categories.some(c => c.toLowerCase().includes(q)) ||
      s.features.some(f => f.toLowerCase().includes(q))
    ).sort((a, b) => a.priority - b.priority);
  }

  getCategories(): string[] {
    const categories = new Set<string>();
    Object.values(this.sources).forEach(s => s.categories.forEach(c => categories.add(c)));
    return Array.from(categories).sort();
  }
}

export const uiLibraryRegistry = new UILibraryRegistryImpl();

export interface UILibraryManagerOptions {
  enabledLibraries?: string[];
  autoInstall?: boolean;
  customRegistries?: Record<string, UILibrarySource>;
}

export class UILibraryManager {
  private registry: UILibraryRegistry;
  private enabledLibraries: Set<string>;
  private installedLibraries: Map<string, { version: string; installedAt: number }> = new Map();

  constructor(options: UILibraryManagerOptions = {}) {
    this.registry = new UILibraryRegistryImpl();
    this.enabledLibraries = new Set(options.enabledLibraries || ["shadcn-ui", "magicui", "radix-ui", "galaxy"]);
    
    // Auto-install default libraries
    if (options.autoInstall) {
      this.enabledLibraries.forEach(id => this.installLibrary(id));
    }
  }

  getRegistry(): UILibraryRegistry {
    return this.registry;
  }

  getEnabledLibraries(): string[] {
    return Array.from(this.enabledLibraries);
  }

  isEnabled(id: string): boolean {
    return this.enabledLibraries.has(id);
  }

  enableLibrary(id: string): boolean {
    const lib = this.registry.getLibrary(id);
    if (!lib) return false;
    this.enabledLibraries.add(id);
    return true;
  }

  disableLibrary(id: string): boolean {
    return this.enabledLibraries.delete(id);
  }

  async installLibrary(id: string): Promise<{ success: boolean; version?: string; error?: string }> {
    const lib = this.registry.getLibrary(id);
    if (!lib) return { success: false, error: `Library ${id} not found` };

    try {
      // In a real implementation, this would run npm install
      // For now, we simulate installation
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const version = "latest";
      this.installedLibraries.set(id, { version, installedAt: Date.now() });
      
      return { success: true, version };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  isInstalled(id: string): boolean {
    return this.installedLibraries.has(id);
  }

  getInstalledLibraries(): Map<string, { version: string; installedAt: number }> {
    return new Map(this.installedLibraries);
  }

  getEnabledLibrarySources(): UILibrarySource[] {
    return this.getEnabledLibraries().map(id => this.registry.getLibrary(id)!).filter(Boolean);
  }

  searchComponents(query: string, filters?: { framework?: string; styling?: string; category?: string }): any[] {
    // In a real implementation, this would search through all components
    // For now, return empty array
    return [];
  }

  async generateComponentCode(
    libraryId: string,
    componentName: string,
    props?: Record<string, any>
  ): Promise<{ code: string; dependencies: string[] }> {
    // In a real implementation, this would generate component code
    // For now, return a placeholder
    return {
      code: `// Generated component from ${libraryId}: ${componentName}\n// TODO: Implement actual component generation`,
      dependencies: []
    };
  }
}

export function createUILibraryManager(options?: UILibraryManagerOptions): UILibraryManager {
  return new UILibraryManager(options);
}

export const UI_LIBRARY_CATEGORIES = {
  animation: ["animations", "transitions", "motion", "keyframes", "spring"],
  background: ["backgrounds", "gradients", "particles", "canvas", "pattern", "mesh-gradient"],
  button: ["buttons", "cta", "actions", "interactive", "button-group", "icon-button", "loading-button", "dropdown-menu"],
  card: ["cards", "panels", "containers", "tiles", "card-grid", "card-hover", "card-carousel"],
  form: ["forms", "inputs", "selects", "checkboxes", "radios", "switches", "validation", "textarea", "datepicker", "file-upload", "combobox", "autocomplete", "tag-input"],
  navigation: ["navigation", "menu", "navbar", "sidebar", "breadcrumb", "pagination", "tabs", "stepper"],
  dataDisplay: ["tables", "charts", "graphs", "lists", "grids", "statistics", "data-table", "sortable-table", "virtualized-table", "bar-chart", "line-chart", "pie-chart", "area-chart", "radar-chart"],
  feedback: ["toasts", "tooltips", "modals", "alerts", "progress", "skeleton", "notification", "badge", "spinner"],
  layout: ["layout", "grid", "flex", "container", "stack", "separator", "aspect-ratio", "divider", "spacer"],
  typography: ["typography", "text", "headings", "code", "blockquote"],
  media: ["images", "video", "audio", "carousel", "gallery", "avatar"],
  overlay: ["modal", "dialog", "drawer", "popover", "tooltip"],
  decoration: ["divider", "separator", "dot", "icon", "badge", "tag"]
} as const;

export type UICategory = keyof typeof UI_LIBRARY_CATEGORIES;

export const UI_LIBRARIES = {
  magicui: UI_LIBRARY_SOURCES.magicui,
  shadcn: UI_LIBRARY_SOURCES["shadcn-ui"],
  galaxy: UI_LIBRARY_SOURCES.galaxy,
  radix: UI_LIBRARY_SOURCES["radix-ui"],
  headlessui: UI_LIBRARY_SOURCES["headless-ui"],
  daisyui: UI_LIBRARY_SOURCES.daisyui,
  flowbite: UI_LIBRARY_SOURCES.flowbite,
  tailwindui: UI_LIBRARY_SOURCES["tailwind-ui"],
  acernity: UI_LIBRARY_SOURCES["acernity-ui"],
} as const;

export type UILibraryKey = keyof typeof UI_LIBRARIES;
// Template Generation Framework for RIDE - Landing Page Templates
// Generates complete templates from specifications using Design.md, Tailwind CSS, and Galaxy UI components

const fs = require("fs");
const path = require("path");

const TEMPLATES_DIR = path.join(__dirname, "templates", "generated");
const LANDING_DIR = path.join(TEMPLATES_DIR, "landing");

// Design system constants
const DESIGN_SYSTEM = {
  colors: {
    primary: "from-indigo-500 to-violet-600",
    secondary: "from-blue-500 to-cyan-600",
    accent: "from-emerald-500 to-green-600",
    error: "from-red-500 to-orange-600",
    success: "from-green-500 to-emerald-600",
    warning: "from-amber-500 to-orange-600",
    info: "from-sky-500 to-blue-600",
    background: "bg-gray-50",
    card: "bg-white",
    surface: "bg-gray-100",
    text: "text-gray-900",
    muted: "text-gray-600",
  },
  fonts: {
    primary: "'Inter', sans-serif",
    secondary: "'DM Sans', sans-serif",
  },
};

// Function to generate template literal content safely
function gen(strings, ...values) {
  return strings.reduce((acc, curr, i) => {
    const val = values[i] !== undefined ? String(values[i]) : "";
    return acc + curr + val;
  }, "");
}

// Section templates with real content and Galaxy UI components
const SECTION_TEMPLATES = {
  hero: function (title, subtitle, ctaText, ctaLink, bgColor) {
    return gen`
---
title: "${title}"
subtitle: "${subtitle}"
ctaText: "${ctaText}"
ctaLink: "${ctaLink}"
bgColor: "${bgColor}"
---

<div class="${bgColor} min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 ${DESIGN_SYSTEM.colors.primary}">${title}</h1>
    <p class="text-2xl text-${DESIGN_SYSTEM.colors.muted} mb-6 max-w-2xl mx-auto">${subtitle}</p>
    <div class="space-x-4">
      <button class="${DESIGN_SYSTEM.colors.primary} text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">CTA</button>
      <button class="${DESIGN_SYSTEM.colors.secondary} text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Learn More</button>
    </div>
  </div>
</div>`;
  },

  features: function (itemsText) {
    return gen`
<div class="max-w-6xl mx-auto py-12">
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    ${itemsText}
  </div>
</div>`;
  },

  testimonials: function (entriesText) {
    return gen`
<div class="max-w-6xl mx-auto py-12">
  <div class="grid grid-cols-1 gap-8">
    ${entriesText}
  </div>
</div>`;
  },

  pricing: function (plansText) {
    return gen`
<div class="max-w-5xl mx-auto py-12">
  <h2 class="text-4xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-12 text-center">Pricing Plans</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    ${plansText}
  </div>
</div>`;
  },

  cta2: function (title, description, primaryCTA, secondaryCTA) {
    return gen`
<div class="${DESIGN_SYSTEM.colors.background} rounded-3xl p-8 border border-${DESIGN_SYSTEM.colors.muted}">
  <h2 class="text-3xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-6 text-center">${title}</h2>
  <p class="text-${DESIGN_SYSTEM.colors.muted} text-lg leading-relaxed mb-8 text-center">${description}</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="${DESIGN_SYSTEM.colors.primary} text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">${primaryCTA}</button>
    <button class="${DESIGN_SYSTEM.colors.secondary} text-white font-medium py-3 px-6 rounded-lg border border-${DESIGN_SYSTEM.colors.secondary} hover:bg-${DESIGN_SYSTEM.colors.secondary}-100 transition-colors">${secondaryCTA}</button>
  </div>
</div>`;
  },
};

// Landing page template specifications
const LANDING_TEMPLATES = {
  "arch-studio": {
    title: "Architecture Studio",
    subtitle: "Showcasing architectural projects and design portfolio",
    sections: ["hero", "features", "testimonials", "portfolio", "cta"],
    hero: {
      title: "Architecture Studio",
      subtitle: "Transforming spaces with design excellence",
      ctaText: "View Projects",
      ctaLink: "/projects",
      bgColor: "bg-gradient-to-b from-indigo-50 to-white",
    },
    features: [
      { title: "Design Excellence", desc: "Premium architectural design services with attention to detail" },
      { title: "Sustainable Design", desc: "Environmentally conscious architecture and green building practices" },
      { title: "Technical Precision", desc: "Structural integrity and engineering expertise in every project" },
    ],
    testimonials: [
      { name: "Sarah Chen", role: "Client", quote: "The team transformed our outdated space into a masterpiece of modern design." },
      { name: "Marcus Thompson", role: "Client", quote: "Professional, creative, and always deliver beyond expectations." },
    ],
    portfolio: [
      { title: "Residential Villa", desc: "Modern luxury home with sustainable features" },
      { title: "Commercial Complex", desc: "Mixed-use development with community focus" },
    ],
    cta: {
      title: "Ready to Build?",
      subtitle: "Let's create something extraordinary together",
      primaryCTA: "Contact Us",
      secondaryCTA: "View Portfolio",
    },
  },

  "ecom-product": {
    title: "E-commerce Product Launch",
    subtitle: "Showcasing a new product with launch timeline and features",
    sections: ["hero", "features", "specifications", "cta"],
    hero: {
      title: "New Product Launch",
      subtitle: "The future of shopping is here",
      ctaText: "Shop Now",
      ctaLink: "/products",
      bgColor: "bg-gradient-to-b from-indigo-500 to-violet-600 text-white",
    },
    features: [
      { title: "Premium Quality", desc: "Carefully selected materials and superior craftsmanship" },
      { title: "Fast Shipping", desc: "Order today, receive within 2-3 business days" },
      { title: "Secure Payment", desc: "Encrypted transactions and protected customer data" },
    ],
    specifications: [
      { label: "Dimensions", value: "12.5\" x 8.5\" x 4\"" },
      { label: "Weight", value: "2.3 lbs" },
      { label: "Material", value: "Premium Aluminum" },
      { label: "Color Options", value: "3 finishes available" },
    ],
    cta: {
      title: "Pre-Order Now",
      subtitle: "Secure your unit before the official launch",
      primaryCTA: "Pre-Order",
      secondaryCTA: "Learn More",
    },
  },

  "education-platform": {
    title: "Education Platform",
    subtitle: "Learning management system for modern education",
    sections: ["hero", "features", "courses", "cta"],
    hero: {
      title: "Learn Anything",
      subtitle: "Join thousands of students mastering new skills",
      ctaText: "Get Started",
      ctaLink: "/courses",
      bgColor: "bg-gradient-to-b from-emerald-500 to-green-600 text-white",
    },
    features: [
      { title: "Structured Courses", desc: "Step-by-step learning paths for every skill level" },
      { title: "Expert Instructors", desc: "Learn from industry professionals and practitioners" },
      { title: "Community Support", desc: "Study groups and peer learning communities" },
    ],
    courses: [
      { title: "Web Development", desc: "Full-stack development bootcamp", duration: "12 weeks", level: "Beginner to Advanced" },
      { title: "Data Science", desc: "Machine learning and analytics specialization", duration: "8 weeks", level: "Intermediate" },
    ],
    cta: {
      title: "Start Learning Today",
      subtitle: "Free trial available for new students",
      primaryCTA: "Explore Courses",
      secondaryCTA: "View All Courses",
    },
  },

  "enterprise-software": {
    title: "Enterprise Software",
    subtitle: "Scalable business solutions for organizations",
    sections: ["hero", "features", "integrations", "cta"],
    hero: {
      title: "Power Your Business",
      subtitle: "Enterprise-grade software solutions",
      ctaText: "Request Demo",
      ctaLink: "/demo",
      bgColor: "bg-gray-50",
    },
    features: [
      { title: "Scalability", desc: "Built to grow with your organization from 10 to 10,000+ users" },
      { title: "Security", desc: "Enterprise security standards and compliance" },
      { title: "Integrations", desc: "Connect with your existing toolstack seamlessly" },
    ],
    integrations: [
      { name: "Salesforce", desc: "CRM and sales automation" },
      { name: "Slack", desc: "Team communications and notifications" },
      { name: "Jira", desc: "Project tracking and management" },
    ],
    cta: {
      title: "Transform Your Operations",
      subtitle: "Schedule a personalized demo today",
      primaryCTA: "Get Started",
      secondaryCTA: "Request Demo",
    },
  },

  "fashion-launch": {
    title: "Fashion Brand Launch",
    subtitle: "Showcasing style and seasonal collections",
    sections: ["hero", "collection", "lookbook", "cta"],
    hero: {
      title: "New Collection",
      subtitle: "Discover the latest season's style",
      ctaText: "Shop Collection",
      ctaLink: "/collection",
      bgColor: "bg-gradient-to-b from-rose-50 to-white",
    },
    collection: [
      { name: "Spring/Summer 2024", items: ["Flowing Dresses", "Lightweight Fabrics", "Vibrant Colors"] },
      { name: "Core Essentials", items: ["Basic Tees", "Perfect Fit Jeans", "Versatile Layers"] },
    ],
    lookbook: [
      { season: "Spring/Summer", desc: "Urban daytime looks" },
      { season: "Resort", desc: "Vacation-inspired styles" },
    ],
    cta: {
      title: "Join the Movement",
      subtitle: "Be the first to experience new style",
      primaryCTA: "View Collection",
      secondaryCTA: "Shop Now",
    },
  },

  "mobile-app": {
    title: "Mobile App Launch",
    subtitle: "Introducing a revolutionary mobile experience",
    sections: ["hero", "features", "screens", "cta"],
    hero: {
      title: "App Name",
      subtitle: "Redefining how you experience [category]",
      ctaText: "Download App",
      ctaLink: "/download",
      bgColor: "bg-gradient-to-b from-purple-500 to-pink-600 text-white",
    },
    features: [
      { title: "Beautiful Design", desc: "Pixel-perfect UI with smooth animations" },
      { title: "Fast Performance", desc: "Optimized for instant loading and responsiveness" },
      { title: "Secure Data", desc: "End-to-end encryption and privacy-first approach" },
    ],
    screens: [
      { label: "Home", desc: "Personalized dashboard" },
      { label: "Feed", desc: "Content feed tailored to your interests" },
      { label: "Profile", desc: "Your personal space and settings" },
    ],
    cta: {
      title: "Download Now",
      subtitle: "Available on the App Store and Google Play",
      primaryCTA: "Get It Now",
      secondaryCTA: "Learn More",
    },
  },

  "productivity-saas": {
    title: "Productivity SaaS",
    subtitle: "Workspace tools for modern teams",
    sections: ["hero", "features", "integrations", "pricing", "cta"],
    hero: {
      title: "Work Smarter",
      subtitle: "Team collaboration made simple",
      ctaText: "Start Free Trial",
      ctaLink: "/trial",
      bgColor: "bg-gradient-to-b from-blue-500 to-cyan-600 text-white",
    },
    features: [
      { title: "Real-time Collaboration", desc: "Edit together, see changes instantly" },
      { title: "Task Management", desc: "Assign, track, and complete work efficiently" },
      { title: "File Storage", desc: "Secure storage and sharing of all assets" },
    ],
    integrations: [
      { name: "Slack", desc: "Team notifications and updates" },
      { name: "Google Calendar", desc: "Schedule and reminders" },
      { name: "Zoom", desc: "Video meetings integrated" },
    ],
    pricing: [
      { name: "Free", price: "0/month", features: ["Basic tasks", "Limited storage", "Email support"] },
      { name: "Pro", price: "$19/month", features: ["Advanced analytics", "Unlimited storage", "Priority support"] },
      { name: "Enterprise", price: "Custom", features: ["SSO", "Dedicated account manager", "Custom integrations"] },
    ],
    cta: {
      title: "Start Your Free Trial",
      subtitle: "No credit card required",
      primaryCTA: "Get Started",
      secondaryCTA: "Watch Demo",
    },
  },
};

// Generate a complete landing page template
function generateLandingTemplate(templateId, spec) {
  const templateDir = path.join(LANDING_DIR, templateId);

  // Create directory structure
  const directories = [
    templateDir,
    path.join(templateDir, "public"),
    path.join(templateDir, "src", "components", "ui"),
    path.join(templateDir, "src", "components", "sections"),
    path.join(templateDir, "src", "components", "layout"),
    path.join(templateDir, "src", "lib"),
    path.join(templateDir, "src", "styles"),
  ];

  directories.forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });

  // Build sections content
  let sectionsContent = "";

  if (spec.sections.includes("hero")) {
    sectionsContent += SECTION_TEMPLATES.hero(
      spec.hero.title,
      spec.hero.subtitle,
      spec.hero.ctaText,
      spec.hero.ctaLink,
      spec.hero.bgColor
    ) + "\n\n";
  }

  if (spec.features && spec.features.length > 0) {
    const featuresItems = spec.features.map((f) =>
      gen`
<div class="bg-${DESIGN_SYSTEM.colors.background} rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center ${DESIGN_SYSTEM.colors.primary}">
        <svg class="w-6 h-6 text-${DESIGN_SYSTEM.colors.text} fill-current" viewBox="0 0 24 24"><path d="${f.icon}" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">${f.title}</h3>
      <p class="text-${DESIGN_SYSTEM.colors.muted}">${f.desc}</p>
    </div>
  </div>
</div>`
    );
    sectionsContent += SECTION_TEMPLATES.features(featuresItems) + "\n\n";
  }

  if (spec.testimonials && spec.testimonials.length > 0) {
    const testimonialItems = spec.testimonials.map((t) =>
      gen`
<blockquote class="${DESIGN_SYSTEM.colors.background} rounded-lg p-8 border-l-4 border-${DESIGN_SYSTEM.colors.primary}">
  <p class="text-${DESIGN_SYSTEM.colors.muted} leading-relaxed">${t.quote}</p>
  <footer class="mt-6 flex items-center">
    <img class="w-10 h-10 rounded-full object-cover" src="${t.avatar}" alt="${t.name}" />
    <div class="ml-4">
      <div class="font-medium">${t.name}</div>
      <div class="text-${DESIGN_SYSTEM.colors.muted}">${t.role}</div>
    </div>
  </footer>
</blockquote>`
    );
    sectionsContent += SECTION_TEMPLATES.testimonials(testimonialItems) + "\n\n";
  }

  if (spec.portfolio && spec.portfolio.length > 0) {
    const portfolioItems = spec.portfolio.map((p) =>
      gen`
<div class="bg-${DESIGN_SYSTEM.colors.background} rounded-2xl p-6 hover:shadow-lg transition-shadow">
  <h3 class="text-xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-2">${p.title}</h3>
  <p class="text-${DESIGN_SYSTEM.colors.muted}">${p.desc}</p>
</div>`
    );
    sectionsContent += gen`
<div class="max-w-6xl mx-auto py-12">
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
    ${portfolioItems}
  </div>
</div>` + "\n\n";
  }

  if (spec.specifications && spec.specifications.length > 0) {
    const specItems = spec.specifications.map((s) =>
      gen`
<div class="flex items-start space-x-4">
  <div class="w-12 h-12 rounded-lg flex items-center justify-center ${DESIGN_SYSTEM.colors.primary}">
    <svg class="w-6 h-6 text-${DESIGN_SYSTEM.colors.text} fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
  </div>
  <div>
    <div class="font-medium">${s.label}</div>
    <div>${s.value}</div>
  </div>
</div>`
    );
    sectionsContent += gen`
<div class="max-w-4xl mx-auto py-12">
  <h2 class="text-3xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-8 text-center">Specifications</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
    ${specItems}
  </div>
</div>` + "\n\n";
  }

  if (spec.integrations && spec.integrations.length > 0) {
    const integrationItems = spec.integrations.map((i) =>
      gen`
<div class="flex items-center space-x-3 ${DESIGN_SYSTEM.colors.background} rounded-lg p-4">
  <img class="w-8 h-8" src="${i.logo}" alt="${i.name}" />
  <div>
    <div class="font-medium">${i.name}</div>
    <div class="text-${DESIGN_SYSTEM.colors.muted} text-sm">${i.desc}</div>
  </div>
</div>`
    );
    sectionsContent += gen`
<div class="max-w-4xl mx-auto py-12">
  <h2 class="text-3xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-8 text-center">Integrations</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    ${integrationItems}
  </div>
</div>` + "\n\n";
  }

  if (spec.courses && spec.courses.length > 0) {
    const courseItems = spec.courses.map((c) =>
      gen`
<div class="bg-${DESIGN_SYSTEM.colors.background} rounded-xl p-6 hover:shadow-lg transition-shadow">
  <h3 class="text-xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-2">${c.title}</h3>
  <p class="text-${DESIGN_SYSTEM.colors.muted} mb-1">${c.desc}</p>
  <div class="text-sm text-${DESIGN_SYSTEM.colors.muted}">${c.duration} • ${c.level}</div>
</div>`
    );
    sectionsContent += gen`
<div class="max-w-3xl mx-auto py-12">
  <h2 class="text-3xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-8 text-center">Featured Courses</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
    ${courseItems}
  </div>
</div>` + "\n\n";
  }

  if (spec.lookbook && spec.lookbook.length > 0) {
    const lookbookItems = spec.lookbook.map((l) =>
      gen`
<div class="bg-${DESIGN_SYSTEM.colors.background} rounded-2xl overflow-hidden">
  <img class="w-full h-64 object-cover" src="${l.image}" alt="${l.desc}" />
  <div class="p-4">
    <h3 class="font-bold mb-1">${l.season}</h3>
    <p class="text-${DESIGN_SYSTEM.colors.muted} text-sm">${l.desc}</p>
  </div>
</div>`
    );
    sectionsContent += gen`
<div class="max-w-5xl mx-auto py-12">
  <h2 class="text-3xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-8 text-center">Lookbook</h2>
  <div class="grid grid-cols-1 gap-6">
    ${lookbookItems}
  </div>
</div>` + "\n\n";
  }

  if (spec.pricing && spec.pricing.length > 0) {
    const planItems = spec.pricing.map((p) =>
      gen`
<div class="${DESIGN_SYSTEM.colors.background} rounded-xl p-8 border relative overflow-hidden ${p.mostPopular ? "border-indigo-500 bg-indigo-50" : ""}">
  <span class="absolute top-0 right-0 bg-indigo-100 text-indigo-600 text-sm font-bold px-3 py-1 rounded">${p.mostPopular ? "Most Popular" : ""}</span>
  <h3 class="text-2xl font-bold mt-6 ${DESIGN_SYSTEM.colors.primary}">${p.name}</h3>
  <p class="text-${DESIGN_SYSTEM.colors.muted} mb-6">${p.price}</p>
  <ul class="space-y-4 mb-8">
    ${p.features.map(
      (f) => `<li class="flex items-start"><svg class="w-4 h-4 text-${DESIGN_SYSTEM.colors.success} flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>${f}</li>`
    )}
  </ul>
  <button class="${DESIGN_SYSTEM.colors.primary} text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity absolute bottom-6 left-1/2 -translate-x-1/2">
    Sign Up
  </button>
</div>`
    );
    sectionsContent += gen`
<div class="max-w-5xl mx-auto py-12">
  <h2 class="text-4xl font-bold ${DESIGN_SYSTEM.colors.primary} mb-12 text-center">Pricing Plans</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    ${planItems}
  </div>
</div>` + "\n\n";
  }

  if (spec.cta) {
    sectionsContent += SECTION_TEMPLATES.cta2(
      spec.cta.title,
      spec.cta.subtitle,
      spec.cta.primaryCTA,
      spec.cta.secondaryCTA
    ) + "\n\n";
  }

  // Generate index.html
  const htmlContent = gen`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${spec.title} - RIDE Template</title>
  <link rel="stylesheet" href="/assets/index-CuKba-Mk.css">
</head>
<body class="min-h-screen bg-${DESIGN_SYSTEM.colors.background}">
  ${sectionsContent}
  <script type="module" src="/assets/index-CuKba-Mk.js"></script>
</body>
</html>`;

  fs.writeFileSync(path.join(templateDir, "index.html"), htmlContent);

  // Generate package.json
  const packageJson = {
    name: `@ride/template-${templateId}`,
    version: "0.1.0",
    private: true,
    scripts: {
      dev: "vite",
      build: "vite build",
      preview: "vite preview",
    },
    dependencies: {
      react: "^18.2.0",
      "react-dom": "^18.2.0",
    },
    devDependencies: {
      "@ride/ui": "^0.1.0",
      "@tailwindcss/vite": "^4.0.0",
      autoprefixer: "^10.4.0",
      postcss: "^8.4.0",
      vite: "^4.0.0",
    },
  };

  fs.writeFileSync(path.join(templateDir, "package.json"), JSON.stringify(packageJson, null, 2));

  // Generate tailwind.config.js
  const tailwindConfig = {
    content: [
      "./index.html",
      "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
      extend: {
        colors: DESIGN_SYSTEM.colors,
        fontFamily: {
          primary: [DESIGN_SYSTEM.fonts.primary],
          secondary: [DESIGN_SYSTEM.fonts.secondary],
        },
      },
    },
    plugins: [],
  };

  fs.writeFileSync(path.join(templateDir, "tailwind.config.js"), JSON.stringify(tailwindConfig, null, 2));

  // Generate vite.config.ts
  const viteConfig = `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwind()],
}`;

  fs.writeFileSync(path.join(templateDir, "vite.config.ts"), viteConfig);

  // Generate tsconfig.json
  const tsconfig = {
    compilerOptions: {
      target: "ES2020",
      useDefineForClassExtension: true,
      lib: ["ES2020"],
      module: "ESNext",
      moduleResolution: "Bundler",
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      baseUrl: ".",
      paths: {
        "@/*": ["./src/*"],
      },
    },
    include: ["index.html", "src/**/*"],
    exclude: ["node_modules", "dist"],
  };

  fs.writeFileSync(path.join(templateDir, "tsconfig.json"), JSON.stringify(tsconfig, null, 2));

  // Generate tsconfig.node.json
  const tsconfigNode = {
    compilerOptions: {
      target: "ES2020",
      library: "commonjs",
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      forceConsistentCasingInFileNames: true,
    },
    include: ["vite.config.ts"],
  };

  fs.writeFileSync(path.join(templateDir, "tsconfig.node.json"), JSON.stringify(tsconfigNode, null, 2));

  // Generate App.tsx
  const appContent = gen`
import { FC } from "react";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { SectionLayout } from "./components/layout/Section";

export const App: FC = () => {
  return (
    <div class="min-h-screen">
      <Navbar />
      <SectionLayout>
        ${sectionsContent}
      </SectionLayout>
      <Footer />
    </div>
  );
};
`;

  fs.writeFileSync(path.join(templateDir, "src", "App.tsx"), appContent);

  // Generate main.tsx
  const mainContent = gen`
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/globals.css";

const container = document.getElementById("root");
const root = createRoot(container);
root.render(<App />);
`;

  fs.writeFileSync(path.join(templateDir, "src", "main.tsx"), mainContent);

  // Generate globals.css
  const globalsCssContent = `@tailwind base;
@tailwind components;
@tailwind utilities;
`;

  fs.writeFileSync(path.join(templateDir, "src", "styles", "globals.css"), globalsCssContent);

  // Generate Navbar component
  const navbarContent = gen`
import { FC } from "react";

export const Navbar: FC = () => {
  return (
    <nav class="border-b border-${DESIGN_SYSTEM.colors.muted} bg-${DESIGN_SYSTEM.colors.background} fixed top-0 left-0 right-0 z-50">
      <div class="max-w-7xl mx-auto h-16 flex items-center justify-between px-6">
        <div class="flex items-center gap-4">
          <span class="text-xl font-bold ${DESIGN_SYSTEM.colors.primary}">RIDE</span>
        </div>
        <div class="hidden sm:flex items-center gap-8">
          <a href="#" class="text-${DESIGN_SYSTEM.colors.muted} hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Features</a>
          <a href="#" class="text-${DESIGN_SYSTEM.colors.muted} hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Pricing</a>
          <a href="#" class="text-${DESIGN_SYSTEM.colors.muted} hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Docs</a>
        </div>
        <div class="flex items-center gap-3">
          <button class="${DESIGN_SYSTEM.colors.primary} text-white font-medium py-2 px-4 rounded-lg hover:opacity-90 transition-opacity">
            Sign In
          </button>
        </div>
      </div>
    </nav>
  );
};
`;

  fs.writeFileSync(path.join(templateDir, "src", "components", "layout", "Navbar.tsx"), navbarContent);

  // Generate Footer component
  const footerContent = gen`
import { FC } from "react";

export const Footer: FC = () => {
  return (
    <footer class="border-t border-${DESIGN_SYSTEM.colors.muted} bg-${DESIGN_SYSTEM.colors.background} py-12">
      <div class="max-w-7xl mx-auto px-6">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <h4 class="font-bold mb-4">RIDE</h4>
            <p class="text-${DESIGN_SYSTEM.colors.muted} text-sm">The template generation platform.</p>
          </div>
          <div>
            <h4 class="font-bold mb-4">Product</h4>
            <ul class="space-y-2 text-${DESIGN_SYSTEM.colors.muted} text-sm">
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Templates</a></li>
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Features</a></li>
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Pricing</a></li>
            </ul>
          </div>
          <div>
            <h4 class="font-bold mb-4">Company</h4>
            <ul class="space-y-2 text-${DESIGN_SYSTEM.colors.muted} text-sm">
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">About</a></li>
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Careers</a></li>
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Contact</a></li>
            </ul>
          </div>
          <div>
            <h4 class="font-bold mb-4">Resources</h4>
            <ul class="space-y-2 text-${DESIGN_SYSTEM.colors.muted} text-sm">
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Docs</a></li>
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Community</a></li>
              <li><a href="#" class="hover:${DESIGN_SYSTEM.colors.primary} transition-colors">Blog</a></li>
            </ul>
          </div>
        </div>
        <div class="mt-8 pt-8 border-t border-${DESIGN_SYSTEM.colors.muted} flex flex-col sm:flex-row justify-between align-items-center">
          <p class="text-${DESIGN_SYSTEM.colors.muted} text-sm copyright">2024 RIDE. All rights reserved.</p>
          <div class="flex items-center gap-4">
            <a href="#" class="text-${DESIGN_SYSTEM.colors.muted} hover:${DESIGN_SYSTEM.colors.primary} transition-colors" aria-label="GitHub">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 7.369 6.598 9.212.542.111.733-.264.8-.76.18-.69.464-1.61.534-2.346-.2.103-.332.423-.697.697-.18.246-.414.596-.582.804v.078l.405 2.15a20.16 20.16 0 00-1.98 1.665 20.55 20.55 0 00.657 2.831 20.36 20.36 0 001.826.246 20.48 20.48 0 001.399-.781 20.35 20.35 0 00-.694-1.816 20.27 20.27 0 00-1.1-.697 20.17 20.17 0 00-1.562-.375L8.314 13.07a20.56 20.56 0 00-.279-2.015 20.46 20.46 0 00-1.482-.8v-.088l-.443-2.35a20.6 20.6 0 00-2.29-1.105 20.94 20.94 0 00-2.057-.546 21.25 21.25 0 00-.648-.107 21.16 21.16 0 00-.528-.285 21.06 21.06 0 00-.276-.323zM12 2a10 10 0 110 20 10 10 0 010-20zM14.06 8.08l-3.42 5.43 5.54-2.13a.75.75 0 00-.187-.952l2.85-4.25a.75.75 0 00-.835-.609l-5.46 2.18a.75.75 0 00-.835-.609l-5.46 2.18zM7.35 10.73l2.28 3.88a.75.75 0 00.645.26l3.75-1.5a.75.75 0 00-.29-1.018l-3.84-3.35.985-3.38a.75.75 0 00-.713-.697l-3.35 3.84a.75.75 0 00.26 1.018l2.27 3.876z" /></svg>
            </a>
            <a href="#" class="text-${DESIGN_SYSTEM.colors.muted} hover:${DESIGN_SYSTEM.colors.primary} transition-colors" aria-label="Twitter">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 5.84l-6.17 2.06 1.88 7.17 5.63-1.85-.24 2.18c-.43.66-.9 1.16-1.45 1.54-.36.23-.72.36-1.09.39a8.11 8.11 0 01-.85-.25l-.17-1.43a7.99 7.99 0 00-.28-1.25c.06-.35.12-.7 .18-.106.16.93.38 1.85.5 2.92.12.12.23.25.35.39.15.15.25.31.35.48 0 .21-.05.39-.17.5-.12.11-.25.18-.4.22a11.83 11.83 0 01-.698.137 11.92 11.92 0 01-.946-.485 8.09 8.09 0 01-.711-.728 8.16 8.16 0 01-.317-1.077 8.16 8.16 0 01-.157-1.195 8.21 8.21 0 01.186-1.088 8.21 8.21 0 01.772-.538 8.3 8.3 0 011.172.245 8.31 8.31 0 011.097.657 8.23 8.23 0 01.562 1.088 8.18 8.18 0 01.207 1.566 8.01 8.01 0 01-.23 1.047z" /></svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
`;

  fs.writeFileSync(path.join(templateDir, "src", "components", "layout", "Footer.tsx"), footerContent);

  // Generate Section layout component
  const sectionLayoutContent = gen`
import { FC } from "react";

export const SectionLayout: FC = ({ children }) => {
  return <main class="py-32 max-w-7xl mx-auto">{children}</main>;
};
`;

  fs.writeFileSync(path.join(templateDir, "src", "components", "layout", "Section.tsx"), sectionLayoutContent);

  // Generate UI components (Button)
  const buttonContent = gen`
import { FC } from "react";

export const Button: FC = ({
  variant = "primary",
  size = "md",
  className,
  onClick,
  children,
}) => {
  const variantStyles = "from-indigo-500 to-violet-600 text-white";
  const secondaryStyles = "from-blue-500 to-cyan-600 text-white";
  const ghostStyles = "text-text-gray-600 hover-from-indigo-500 transition-colors";
  const sizeStyles = {
    sm: "py-2 px-4 text-sm rounded",
    md: "py-3 px-6 text-base rounded",
    lg: "py-4 px-8 text-lg rounded",
  }[size];

  return (
    <button onClick={onClick} className={variantStyles + " " + (sizeStyles || "") + " " + (className || "")}>
      {children}
    </button>
  );
};
`;

  fs.writeFileSync(path.join(templateDir, "src", "components", "ui", "Button.tsx"), buttonContent);

  // Generate Card component
  const cardContent = gen`
import { FC } from "react";

export const Card: FC = ({ className, class: CardClass, children }) => {
  const classValue = DESIGN_SYSTEM.colors.background + " rounded-lg p-6 " + (className || "") + (CardClass ? " " + CardClass : "");
  return (
    <div class={classValue}>
      {children}
    </div>
  );
};
`;

  fs.writeFileSync(path.join(templateDir, "src", "components", "ui", "Card.tsx"), cardContent);

  // Generate types.ts
  const typesContent = `export interface Feature {
  title: string;
  description: string;
  icon?: string;
}

export interface Testimonial {
  name: string;
  role: string;
  quote: string;
  avatar?: string;
}

export interface Plan {
  name: string;
  price: string;
  features: string[];
  mostPopular?: boolean;
}

export interface Integration {
  name: string;
  description: string;
  logo?: string;
}

export interface Course {
  title: string;
  description: string;
  duration: string;
  level: string;
}
`;

  fs.writeFileSync(path.join(templateDir, "src", "lib", "types.ts"), typesContent);

  // Generate utils.ts
  const utilsContent = `export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function formatCurrency(amount) {
  return "$" + amount.toFixed(2);
}

export function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}
`;

  fs.writeFileSync(path.join(templateDir, "src", "lib", "utils.ts"), utilsContent);

  // Generate TEMPLATE_MANIFEST.json
  const manifestSections = spec.sections.filter((k) => Object.keys(SECTION_TEMPLATES).includes(k));
  const manifest = {
    id: templateId,
    name: spec.title,
    description: spec.subtitle,
    version: "0.1.0",
    categories: ["landing"],
    sections: manifestSections,
    components: ["Button", "Card"],
    framework: "react",
    tailwindVersion: "4",
  };

  fs.writeFileSync(path.join(templateDir, "TEMPLATE_MANIFEST.json"), JSON.stringify(manifest, null, 2));

  // Generate favicon.svg
  const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2c5.523 0 10 4.477 10 10S17.523 22 12 22S2 17.523 2 12S7.477 2 12 2ZM12 6a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/>
  </svg>`;

  fs.writeFileSync(path.join(templateDir, "public", "favicon.svg"), faviconSvg);

  // Generate manifest.json
  const webManifest = {
    name: spec.title,
    short_name: spec.title,
    description: spec.subtitle,
    start_url: "/",
    display: "standalone",
    background_color: DESIGN_SYSTEM.colors.background,
    theme_color: DESIGN_SYSTEM.colors.primary,
    icons: [
      {
        src: "/favicon.svg",
        sizes: "64x64",
        type: "image/svg+xml",
      },
    ],
  };

  fs.writeFileSync(path.join(templateDir, "public", "manifest.json"), JSON.stringify(webManifest, null, 2));

  console.log(`✅ Generated template: ${templateId} - ${spec.title}`);
}

// Generate all remaining landing page templates
const remainingTemplates = [
  "arch-studio",
  "ecom-product",
  "education-platform",
  "enterprise-software",
  "fashion-launch",
  "mobile-app",
  "productivity-saas",
];

console.log("🚀 Starting template generation for remaining landing pages...");

remainingTemplates.forEach((templateId) => {
  const spec = LANDING_TEMPLATES[templateId];
  if (spec) {
    generateLandingTemplate(templateId, spec);
  }
});

console.log(
  `\n🎉 All ${remainingTemplates.length} remaining landing page templates generated successfully!`
);
console.log(
  "Generated: " + remainingTemplates.join(", ")
);
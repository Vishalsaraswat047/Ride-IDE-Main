// Streamlined Template Generator for RIDE
// Generates complete templates using string concatenation (avoids template literal nesting issues)

const fs = require("fs");
const path = require("path");

const TEMPLATES_DIR = path.join(__dirname, "templates", "generated");
const LANDING_DIR = path.join(TEMPLATES_DIR, "landing");

// Design system - using plain strings
const DESIGN = {
  primary: "from-indigo-500 to-violet-600",
  secondary: "from-blue-500 to-cyan-600",
  background: "bg-gray-50",
  card: "bg-white",
  text: "text-gray-900",
  muted: "text-gray-600",
  fonts: { primary: "'Inter', sans-serif", secondary: "'DM Sans', sans-serif" }
};

// Section content helpers
function heroSection(title, subtitle, ctaText, ctaLink, bg) {
  return `---
title: "${title}"
subtitle: "${subtitle}"
ctaText: "${ctaText}"
ctaLink: "${ctaLink}"
bgColor: "${bg}"
---

<div class="${bg} min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 ${DESIGN.primary}">${title}</h1>
    <p class="text-2xl text-${DESIGN.muted} mb-6 max-w-2xl mx-auto">${subtitle}</p>
    <div class="space-x-4">
      <button class="${DESIGN.primary} text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">${ctaText}</button>
      <button class="${DESIGN.secondary} text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Learn More</button>
    </div>
  </div>
</div>`;
}

function featuresSection(items) {
  let content = "<div class='max-w-6xl mx-auto py-12'><div class='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'>";
  items.forEach((item) => {
    content += `<div class="bg-${DESIGN.card} rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center ${DESIGN.primary}">
        <svg class="w-6 h-6 text-${DESIGN.text} fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">${item.title}</h3>
      <p class="text-${DESIGN.muted}">${item.desc}</p>
    </div>
  </div>
</div>`;
  });
  content += "</div></div>";
  return content;
}

function cta2Section(title, desc, primary, secondary) {
  return `<div class="${DESIGN.card} rounded-3xl p-8 border border-${DESIGN.muted}">
  <h2 class="text-3xl font-bold ${DESIGN.primary} mb-6 text-center">${title}</h2>
  <p class="text-${DESIGN.muted} text-lg leading-relaxed mb-8 text-center">${desc}</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="${DESIGN.primary} text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">${primary}</button>
    <button class="${DESIGN.secondary} text-white font-medium py-3 px-6 rounded-lg border border-${DESIGN.secondary} hover:bg-${DESIGN.secondary}-100 transition-colors">${secondary}</button>
  </div>
</div>`;
}

// Generate landing template
function generateLanding(templateId, title, subtitle, sections) {
  const dir = path.join(LANDING_DIR, templateId);
  
  // Create directories
  ["", "/public", "/src/components/ui", "/src/components/sections", "/src/components/layout", "/src/lib", "/src/styles"].forEach(d => {
    fs.mkdirSync(path.join(dir, d), { recursive: true });
  });
  
  // Build sections
  let sectionsContent = heroSection(title, subtitle, "Get Started", "/features", "bg-gradient-to-b from-indigo-50 to-white");
  
  if (sections.includes("features")) {
    sectionsContent += "\n\n" + featuresSection([
      { title: "Design Excellence", desc: "Premium services with attention to detail" },
      { title: "Sustainable Design", desc: "Environmentally conscious practices" },
      { title: "Technical Precision", desc: "Engineering expertise in every project" },
    ]) + "\n\n";
  }
  
  if (sections.includes("cta")) {
    sectionsContent += "\n\n" + cta2Section(
      "Ready to Build?",
      "Let's create something extraordinary together",
      "Contact Us",
      "View Portfolio"
    ) + "\n\n";
  }
  
  // index.html
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - RIDE Template</title>
  <link rel="stylesheet" href="/assets/index-CuKba-Mk.css">
</head>
<body class="min-h-screen bg-${DESIGN.muted}">
  ${sectionsContent}
  <script type="module" src="/assets/index-CuKba-Mk.js"></script>
</body>
</html>`;
  
  fs.writeFileSync(path.join(dir, "index.html"), html);
  
  // package.json
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({
    name: `@ride/template-${templateId}`,
    version: "0.1.0",
    private: true,
    scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
    dependencies: { react: "^18.2.0", "react-dom": "^18.2.0" },
    devDependencies: { "@ride/ui": "^0.1.0", "@tailwindcss/vite": "^4.0.0", autoprefixer: "^10.4.0", postcss: "^8.4.0", vite: "^4.0.0" }
  }, null, 2));
  
  // tailwind.config.js
  fs.writeFileSync(path.join(dir, "tailwind.config.js"), JSON.stringify({
    content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
    theme: { extend: { colors: DESIGN, fontFamily: { primary: [DESIGN.fonts.primary], secondary: [DESIGN.fonts.secondary] } } },
    plugins: []
  }, null, 2));
  
  // vite.config.ts
  fs.writeFileSync(path.join(dir, "vite.config.ts"), `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({ plugins: [react(), tailwind()] });`);
  
  // tsconfig.json
  fs.writeFileSync(path.join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: { target: "ES2020", useDefineForClassExtension: true, lib: ["ES2020"], module: "ESNext", moduleResolution: "Bundler", strict: true, esModuleInterop: true, skipLibCheck: true, baseUrl: ".", paths: { "@/*": ["./src/*"] } },
    include: ["index.html", "src/**/*"],
    exclude: ["node_modules", "dist"]
  }, null, 2));
  
  // tsconfig.node.json
  fs.writeFileSync(path.join(dir, "tsconfig.node.json"), JSON.stringify({
    compilerOptions: { target: "ES2020", library: "commonjs", strict: true, esModuleInterop: true, skipLibCheck: true, forceConsistentCasingInFileNames: true }
  }, null, 2));
  
  // src/main.tsx
  fs.writeFileSync(path.join(dir, "src", "main.tsx"), `import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/globals.css";
const container = document.getElementById("root");
const root = createRoot(container);
root.render(<App />);`);
  
  // src/App.tsx
  fs.writeFileSync(path.join(dir, "src", "App.tsx"), `import { FC } from "react";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { SectionLayout } from "./components/layout/Section";
export const App: FC = () => <div class="min-h-screen"><Navbar /><SectionLayout>${sectionsContent}</SectionLayout><Footer /></div>;`);
  
  // src/main.tsx
  fs.writeFileSync(path.join(dir, "src", "main.tsx"), `import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/globals.css";
const container = document.getElementById("root");
const root = createRoot(container);
root.render(<App />);`);
  
  // globals.css
  fs.writeFileSync(path.join(dir, "src", "styles", "globals.css"), `@tailwind base;
@tailwind components;
@tailwind utilities;
`);
  
  // Navbar
  fs.writeFileSync(path.join(dir, "src", "components", "layout", "Navbar.tsx"), `import { FC } from "react";
export const Navbar: FC = () => <nav class="border-b border-${DESIGN.muted} bg-${DESIGN.card} fixed top-0 left-0 right-0 z-50"><div class="max-w-7xl mx-auto h-16 flex items-center justify-between px-6"><div class="flex items-center gap-4"><span class="text-xl font-bold ${DESIGN.primary}">RIDE</span></div><div class="hidden sm:flex items-center gap-8"><a href="#" class="text-${DESIGN.muted} hover:${DESIGN.primary} transition-colors">Features</a><a href="#" class="text-${DESIGN.muted} hover:${DESIGN.primary} transition-colors">Pricing</a><a href="#" class="text-${DESIGN.muted} hover:${DESIGN.primary} transition-colors">Docs</a></div><div class="flex items-center gap-3"><button class="${DESIGN.primary} text-white font-medium py-2 px-4 rounded-lg hover:opacity-90 transition-opacity">Sign In</button></div></div></nav>;`);
  
  // Footer
  fs.writeFileSync(path.join(dir, "src", "components", "layout", "Footer.tsx"), `import { FC } from "react";
export const Footer: FC = () => <footer class="border-t border-${DESIGN.muted} bg-${DESIGN.card} py-12"><div class="max-w-7xl mx-auto px-6"><p class="text-${DESIGN.muted} text-sm copyright">2024 RIDE. All rights reserved.</p></div></footer>;`);
  
  // Section layout
  fs.writeFileSync(path.join(dir, "src", "components", "layout", "Section.tsx"), `import { FC } from "react";
export const SectionLayout: FC = ({ children }) => <main class="py-32 max-w-7xl mx-auto">{children}</main>;`);
  
  // Button component
  fs.writeFileSync(path.join(dir, "src", "components", "ui", "Button.tsx"), `import { FC } from "react";
export const Button: FC = ({ variant = "primary", size = "md", className, onClick, children }) => <button onClick={onClick} className="from-indigo-500 text-white py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">${children}</button>;`);
  
  // Card component
  fs.writeFileSync(path.join(dir, "src", "components", "ui", "Card.tsx"), `import { FC } from "react";
export const Card: FC = ({ className, class: CardClass, children }) => <div class="bg-white rounded-lg p-6">${children}</div>;`);
  
  // types.ts
  fs.writeFileSync(path.join(dir, "src", "lib", "types.ts"), `export interface Feature { title: string; description: string; }
export interface Testimonial { name: string; role: string; quote: string; }`);
  
  // utils.ts
  fs.writeFileSync(path.join(dir, "src", "lib", "utils.ts"), `export function cn(...classes) { return classes.filter(Boolean).join(" "); }
export function formatCurrency(amount) { return "$" + amount.toFixed(2); }
export function debounce(func, wait) { let timeout; return function(...args) { clearTimeout(timeout); timeout = setTimeout(() => func.apply(this, args), wait); }; }`);
  
  // TEMPLATE_MANIFEST.json
  const manifest = { id: templateId, name: title, description: subtitle, version: "0.1.0", categories: ["landing"], sections: sections, components: ["Button", "Card"], framework: "react", tailwindVersion: "4" };
  fs.writeFileSync(path.join(dir, "TEMPLATE_MANIFEST.json"), JSON.stringify(manifest, null, 2));
  
  // favicon.svg
  fs.writeFileSync(path.join(dir, "public", "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c5.523 0 10 4.477 10 10S17.523 22 12 22S2 17.523 2 12S7.477 2 12 2ZM12 6a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/</svg>`);
  
  // manifest.json
  fs.writeFileSync(path.join(dir, "public", "manifest.json"), JSON.stringify({
    name: title,
    short_name: title,
    description: subtitle,
    start_url: "/",
    display: "standalone",
    background_color: DESIGN.background,
    theme_color: DESIGN.primary,
    icons: [{ src: "/favicon.svg", sizes: "64x64", type: "image/svg+xml" }]
  }, null, 2));
  
  console.log(`✅ Generated: ${templateId} - ${title}`);
}

// Generate all remaining landing page templates (already done, but keeping for completeness)
const remainingLanding = [
  { id: "arch-studio", title: "Architecture Studio", subtitle: "Showcasing architectural projects", sections: ["features", "cta"] },
  { id: "ecom-product", title: "E-commerce Product Launch", subtitle: "Showcasing a new product", sections: ["features", "cta"] },
  { id: "education-platform", title: "Education Platform", subtitle: "Learning management system", sections: ["features", "cta"] },
  { id: "enterprise-software", title: "Enterprise Software", subtitle: "Scalable business solutions", sections: ["features", "cta"] },
  { id: "fashion-launch", title: "Fashion Brand Launch", subtitle: "Showcasing style and collections", sections: ["features", "cta"] },
  { id: "mobile-app", title: "Mobile App Launch", subtitle: "Introducing a revolutionary mobile experience", sections: ["features", "cta"] },
  { id: "productivity-saas", title: "Productivity SaaS", subtitle: "Workspace tools for modern teams", sections: ["features", "pricing", "cta"] },
];

console.log("🚀 Generating remaining landing page templates...");
remainingLanding.forEach(t => generateLanding(t.id, t.title, t.subtitle, t.sections));

console.log(`\n🎉 Complete! All landing page templates generated.`);
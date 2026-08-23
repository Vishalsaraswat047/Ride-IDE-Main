# Tailwind CSS v4 Documentation Skill

This skill provides comprehensive documentation and best practices for Tailwind CSS v4.

## What's New in v4

### Performance
- **Lightning Fast**: Rust-based engine, 10x faster than v3
- **Zero Config**: Works out of the box, no config file needed
- **Smaller Builds**: Automatic dead code elimination
- **Native CSS Variables**: Uses CSS variables for theming

### New Features
- **CSS-First Config**: Configure via CSS, not JS
- **Container Queries**: Native `@container` support
- **Dynamic Values**: `h-[calc(100vh-4rem)]` works natively
- **Modern CSS**: `color-mix()`, `oklch()`, `color-mix()`

## Installation

```bash
# New project
npm install tailwindcss@next @tailwindcss/vite

# Existing project
npm install tailwindcss@next @tailwindcss/postcss
```

## Configuration

### CSS-First Configuration (v4)

```css
/* app.css */
@import "tailwindcss";

@theme {
  --color-primary: #8b5cf6;
  --color-primary-500: #8b5cf6;
  --color-primary-600: #7c3aed;
  
  --font-sans: "Inter", ui-sans-serif, system-ui;
  --font-mono: "JetBrains Mono", ui-monospace;
  
  --spacing-18: 4.5rem;
  --spacing-88: 22rem;
  
  --shadow-glow: 0 0 20px rgba(139, 92, 246, 0.5);
  
  --animate-shimmer: shimmer 2s linear infinite;
  
  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
}

@plugin "tailwindcss-animate";

@custom-variant dark (&:where(.dark, .dark *));
```

### PostCSS Config (v4)

```js
// postcss.config.js
export default {
  plugins: {
    '@tailwindcss/postcss': {},
    autoprefixer: {},
  },
}
```

### Vite Plugin (v4)

```js
// vite.config.ts
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss()],
})
```

## Core Concepts

### Utility-First Approach
- **Utility Classes**: Single-purpose classes for styling
- **Responsive**: `md:flex`, `lg:grid-cols-3`
- **State Variants**: `hover:`, `focus:`, `dark:`, `group-hover:`
- **Arbitrary Values**: `w-[327px]`, `bg-[#8b5cf6]`

### Container Queries (v4)
```css
/* Container query */
@container (min-width: 768px) {
  .card { grid-template-columns: 1fr 1fr; }
}

/* Or with Tailwind */
<div class="@container">
  <div class="@lg:grid-cols-2">...</div>
</div>
```

### Dynamic Values
```html
<!-- Arbitrary values -->
<div class="h-[calc(100vh-4rem)] w-[clamp(200px,50%,400px)]">

<!-- CSS variables -->
<div class="bg-[var(--brand-color)] text-[var(--text-color)]">

<!-- Color mixing -->
<div class="bg-[color-mix(50%,var(--primary),white)]">
```

## Layout System

### Flexbox
```html
<!-- Flex container -->
<div class="flex items-center justify-between gap-4">
  
<!-- Direction -->
<div class="flex flex-col md:flex-row">
<div class="flex flex-col-reverse">
<div class="flex flex-wrap">

<!-- Alignment -->
<div class="flex items-start items-center items-end items-stretch">
<div class="flex justify-start justify-center justify-end justify-between justify-around">

<!-- Gap -->
<div class="gap-4 gap-x-4 gap-y-2">
```

### Grid
```html
<!-- Grid container -->
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
<div class="grid grid-cols-[1fr_2fr_1fr]">
<div class="grid grid-rows-[auto_1fr_auto]">

<!-- Placement -->
<div class="col-span-2 row-span-3">
<div class="col-start-2 col-end-4">
<div class="place-self-center place-items-center">
```

### Container Queries
```html
<!-- Container query polyfill not needed in v4 -->
<div class="@container">
  <div class="@lg:grid-cols-2 @xl:grid-cols-3">
    <article>...</article>
  </div>
</div>

<!-- CSS container queries -->
@container (min-width: 640px) {
  .card { display: grid; grid-template-columns: 1fr 1fr; }
}
```

## Component Patterns

### Button Variants
```html
<!-- Primary -->
<button class="btn btn-primary">Primary</button>
<button class="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-violet-600 rounded-lg hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed">Primary</button>

<!-- Secondary -->
<button class="btn-secondary">Secondary</button>

<!-- Ghost -->
<button class="btn-ghost">Ghost</button>

<!-- Destructive -->
<button class="btn-destructive">Delete</button>

<!-- Outline -->
<button class="btn-outline">Outline</button>

<!-- Link -->
<button class="btn-link">Link</button>
```

### Card Components
```html
<!-- Basic Card -->
<div class="card">
  <div class="card-header">
    <h3 class="card-title">Title</h3>
    <p class="card-description">Description</p>
  </div>
  <div class="card-content">Content</div>
  <div class="card-footer">Footer</div>
</div>

<!-- Interactive Card -->
<article class="group relative overflow-hidden rounded-xl border border-gray-200 bg-white transition-all hover:shadow-lg hover:border-violet-500/50">
  <div class="aspect-video bg-gray-100">Image</div>
  <div class="p-4">
    <h3 class="font-semibold text-gray-900 group-hover:text-violet-600 transition-colors">Title</div>
    <p class="text-sm text-gray-500 mt-1">Description</div>
  </div>
</article>
```

### Form Components
```html
<!-- Input -->
<div class="space-y-2">
  <label class="block text-sm font-medium text-gray-700">Email</label>
  <input type="email" class="input input-primary" placeholder="you@example.com" />
  <p class="text-sm text-red-600" role="alert">Invalid email</p>
</div>

<!-- Select -->
<select class="select">
  <option value="">Select...</option>
  <option value="1">Option 1</option>
</select>

<!-- Checkbox -->
<label class="flex items-center gap-2 cursor-pointer">
  <input type="checkbox" class="checkbox checkbox-primary" />
  <span class="text-sm">I agree to terms</span>
</label>

<!-- Switch -->
<button role="switch" class="switch switch-primary" aria-checked="false">
  <span class="sr-only">Toggle</span>
</button>

<!-- Textarea -->
<textarea class="textarea" rows="4" placeholder="Message..."></textarea>
```

### Navigation
```html
<!-- Navbar -->
<nav class="navbar">
  <div class="navbar-start">
    <a class="navbar-brand" href="/">Logo</a>
  </div>
  <div class="navbar-center hidden md:flex">
    <a class="navbar-item" href="#">Features</a>
    <a class="navbar-item" href="#">Pricing</a>
  </div>
  <div class="navbar-end">
    <a class="btn btn-ghost" href="#">Login</a>
    <a class="btn btn-primary" href="#">Sign Up</a>
  </div>
</nav>

<!-- Sidebar -->
<aside class="sidebar">
  <nav class="sidebar-nav">
    <a class="sidebar-item active" href="#">Dashboard</a>
    <a class="sidebar-item" href="#">Projects</a>
    <a class="sidebar-item" href="#">Settings</a>
  </nav>
</aside>

<!-- Breadcrumbs -->
<nav class="breadcrumbs" aria-label="Breadcrumb">
  <ol class="flex items-center gap-2 text-sm">
    <li><a href="/" class="text-gray-500 hover:text-gray-900">Home</a></li>
    <li class="text-gray-400">/</li>
    <li><a href="/docs" class="text-gray-500 hover:text-gray-900">Docs</a></li>
    <li class="text-gray-400">/</li>
    <li class="text-gray-900 font-medium" aria-current="page">Components</li>
  </ol>
</nav>
```

### Data Display
```html
<!-- Table -->
<div class="overflow-x-auto">
  <table class="table">
    <thead>
      <tr class="border-b">
        <th class="th">Name</th>
        <th class="th">Email</th>
        <th class="th">Role</th>
        <th class="th">Status</th>
      </tr>
    </thead>
    <tbody>
      <tr class="hover:bg-gray-50">
        <td class="td font-medium">John Doe</td>
        <td class="td">john@example.com</td>
        <td class="td"><span class="badge badge-primary">Admin</span></td>
        <td><span class="badge badge-success">Active</span></td>
      </tr>
    </tbody>
  </table>
</div>

<!-- Badges -->
<span class="badge badge-primary">Primary</span>
<span class="badge badge-secondary">Secondary</span>
<span class="badge badge-success">Success</span>
<span class="badge badge-warning">Warning</span>
<span class="badge badge-error">Error</span>
<span class="badge badge-ghost">Ghost</span>

<!-- Avatars -->
<div class="avatar-group">
  <div class="avatar"><img src="..." alt="User" /></div>
  <div class="avatar avatar-online"><img src="..." alt="User" /></div>
  <div class="avatar avatar-lg"><span>JD</span></div>
</div>
```

### Feedback Components
```html
<!-- Toast -->
<div class="toast toast-success">
  <div class="toast-icon"><CheckCircle className="h-5 w-5" /></div>
  <div class="toast-content">
    <p class="toast-title">Success!</p>
    <p class="toast-description">Your changes have been saved.</p>
  </div>
  <button class="toast-close" aria-label="Dismiss"><X className="h-4 w-4" /></button>
</div>

<!-- Modal -->
<div class="modal-overlay" role="dialog" aria-modal="true">
  <div class="modal-content">
    <div class="modal-header">
      <h3 class="modal-title">Confirm Delete</h3>
      <button class="modal-close" aria-label="Close"><X className="h-5 w-5" /></button>
    </div>
    <div class="modal-body">Are you sure you want to delete this item?</div>
    <div class="modal-footer">
      <button class="btn btn-ghost">Cancel</button>
      <button class="btn btn-destructive">Delete</button>
    </div>
  </div>
</div>

<!-- Tooltip -->
<div class="tooltip relative inline-block" data-tip="Tooltip content">
  <button class="btn btn-ghost">Hover me</button>
  <div class="tooltip-content">Tooltip content</div>
</div>

<!-- Dropdown -->
<div class="dropdown relative inline-block">
  <button class="btn btn-secondary dropdown-toggle">Options</button>
  <div class="dropdown-menu">
    <a class="dropdown-item" href="#">Edit</a>
    <a class="dropdown-item" href="#">Duplicate</a>
    <hr class="dropdown-divider" />
    <a class="dropdown-item text-red-600" href="#">Delete</a>
  </div>
</div>
```

## Dark Mode

```css
/* CSS Variables for theming */
:root {
  --color-bg: #ffffff;
  --color-text: #171717;
  --color-border: #e5e5e5;
}

.dark {
  --color-bg: #171717;
  --color-text: #fafafa;
  --color-border: #404040;
}

/* Tailwind dark mode */
<div class="dark:bg-gray-900 dark:text-white">
```

## Animations

```css
/* Tailwind v4 animations */
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes ping { 75%, 100% { transform: scale(2); opacity: 0; } }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
@keyframes bounce { 0%, 100% { transform: translateY(-25%); animation-timing-function: cubic-bezier(0.8,0,1,1); } 50% { transform: none; animation-timing-function: cubic-bezier(0,0,0.2,1); } }
@keyframes spin { to { transform: rotate(360deg); } }

/* Custom animations */
@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes slide-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes slide-down { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes scale-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
```

```html
<!-- Usage -->
<div class="animate-spin">Loading...</div>
<div class="animate-pulse">Loading...</div>
<div class="animate-bounce">Bouncing</div>
<div class="animate-fade-in">Fade in</div>
<div class="animate-slide-up">Slide up</div>
<div class="animate-scale-in">Scale in</div>
<div class="animate-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent bg-[length:200%_100%]">Shimmer</div>
```

## Responsive Design

### Breakpoints
```css
/* Default breakpoints */
sm: 640px
md: 768px
lg: 1024px
xl: 1280px
2xl: 1536px

/* Custom breakpoints */
@theme {
  --breakpoint-3xl: 1920px;
  --breakpoint-4xl: 2560px;
}
```

### Responsive Patterns
```html
<!-- Mobile-first -->
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">

<!-- Visibility -->
<div class="hidden md:block">Desktop only</div>
<div class="md:hidden">Mobile only</div>

<!-- Typography -->
<h1 class="text-2xl md:text-3xl lg:text-4xl xl:text-5xl">

<!-- Spacing -->
<div class="p-4 md:p-6 lg:p-8 xl:p-12">

<!-- Typography -->
<h1 class="text-base md:text-lg lg:text-xl xl:text-2xl">
```

## Dark Mode

```html
<!-- Class-based (default) -->
<html class="dark">
<body class="bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100">

<!-- Media query -->
@media (prefers-color-scheme: dark) {
  :root { --color-bg: #171717; --color-text: #fafafa; }
}

<!-- Toggle -->
<button onclick="document.documentElement.classList.toggle('dark')">
  Toggle Dark Mode
</button>
```

## Performance

### Optimization Tips
- **PurgeCSS**: Automatic in v4
- **JIT Mode**: Default in v4
- **Content Paths**: Configure content paths correctly
- **Safelist**: For dynamic classes

```js
// tailwind.config.js (if needed)
export default {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    './index.html',
  ],
  safelist: [
    'bg-red-500', 'bg-green-500', 'bg-blue-500',
    { pattern: /bg-(red|green|blue)-(100|500|900)/ },
  ],
}
```

### Performance Budget
- **CSS Size**: < 50KB gzipped
- **Unused CSS**: < 5%
- **Build Time**: < 5s for medium projects

## Migration from v3

### Breaking Changes
- **Config**: CSS-first, no `tailwind.config.js` needed
- **Colors**: New color palette, `gray` → `neutral`, `gray` → `stone`
- **Spacing**: Consistent 4px base
- **Typography**: New font size scale
- **Shadows**: New shadow scale
- **Border Radius**: New radius scale
- **Container Queries**: New syntax

### Migration Steps
1. Update dependencies: `npm install tailwindcss@next @tailwindcss/vite`
2. Remove `tailwind.config.js`
3. Create `app.css` with `@import "tailwindcss"; @theme { ... }`
4. Update PostCSS/Vite config
5. Update color references (`gray-500` → `neutral-500`)
6. Update spacing (`p-4` → `p-4`, but scale changed)
6. Test thoroughly

## Resources

- [Official Docs](https://tailwindcss.com/docs)
- [v4 Migration Guide](https://tailwindcss.com/docs/upgrade-guide)
- [v4 Playground](https://play.tailwindcss.com/)
- [Tailwind UI](https://tailwindui.com/)
- [Headless UI](https://headlessui.com/)
- [Heroicons](https://heroicons.com/)
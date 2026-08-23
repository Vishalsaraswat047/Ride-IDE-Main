# Galaxy (uiverse.io) Components Skill

This skill provides comprehensive guidance for using Galaxy components - the 3,800+ community-sourced UI components from uiverse.io.

## Overview

Galaxy is a curated collection of 3,800+ community-sourced UI components from uiverse.io. All components are:
- **MIT Licensed** - Free for commercial and personal use
- **HTML/CSS Only** - No JavaScript dependencies
- **Framework Agnostic** - Works with React, Vue, Svelte, vanilla HTML
- **Community Driven** - Created by developers worldwide

## Accessing Galaxy Components

### In RIDE
The Galaxy panel is available in the RIDE sidebar. It provides:
- Browse 3,800+ components
- Live preview with iframe
- Code inspection
- Copy-to-clipboard
- Category filtering
- Search functionality

### Programmatic Access

```typescript
import { GalaxyComponent, GalaxyCategory } from "@ride/contracts";

// List all components
const { components, categories } = await api.list();

// Filter by category
const buttons = components.filter(c => c.category === "Buttons");

// Search components
const searchResults = components.filter(c => 
  c.filename.toLowerCase().includes("button")
);

// Read component content
const { content, attribution } = await api.read(component.relPath);
```

## Galaxy Component Structure

### Component Structure
```typescript
interface GalaxyComponent {
  id: string;
  category: string;        // e.g., "Buttons", "Cards", "Loaders"
  filename: string;        // e.g., "Buttons/animated-button-1.html"
  relPath: string;         // "vendor/galaxy/Buttons/animated-button-1.html"
  attribution?: string;    // "From Uiverse.io by username"
}
```

### Categories
- **Buttons** - Buttons, toggles, social buttons
- **Cards** - Profile cards, product cards, stats cards
- **Loaders** - Spinners, skeleton screens, progress bars
- **Inputs** - Text inputs, selects, checkboxes, switches
- **Navigation** - Navbars, sidebars, breadcrumbs, pagination
- **Animations** - Entrance, hover, loading animations
- **Backgrounds** - Gradients, patterns, particles
- **Forms** - Form layouts, validation, file uploads
- **Navigation** - Navbars, sidebars, tabs, breadcrumbs
- **Loaders** - Spinners, skeletons, progress
- **Cards** - Profile, product, pricing, stats
- **Buttons** - Primary, secondary, ghost, icon buttons
- **Forms** - Inputs, selects, checkboxes, validation
- **Loaders** - Spinners, skeletons, progress bars
- **Animations** - Entrance, hover, scroll animations

## Using Galaxy Components

### In React
```tsx
// Direct HTML approach
function GalaxyButton({ children, ...props }) {
  return (
    <button className="galaxy-button" {...props}>
      <span className="galaxy-button-content">{children}</span>
    </button>
  )
}

// Using dangerouslySetInnerHTML (for raw HTML)
function GalaxyComponent({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />
}
```

### In Vanilla HTML
```html
<!-- Direct copy-paste from uiverse.io -->
<button class="galaxy-button">
  <span class="button-text">Click me</span>
  <span class="icon"><svg>...</svg></span>
</button>

<style>
  .galaxy-button {
    --primary: #8b5cf6;
    --hover: #7c3aed;
    padding: 12px 24px;
    border-radius: 8px;
    background: var(--primary);
    color: white;
    border: none;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .galaxy-button:hover {
    background: var(--hover);
    transform: translateY(-2px);
  }
</style>
```

### React Component Wrapper
```tsx
import { useEffect, useRef, useState } from "react"

interface GalaxyComponentProps {
  html: string
  css?: string
  className?: string
}

export function GalaxyComponent({ html, css, className }: {
  html: string
  css?: string
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Inject CSS if provided
    if (typeof window !== "undefined" && css) {
      const styleId = `galaxy-style-${Math.random().toString(36).slice(2)}`
      const style = document.createElement("style")
      style.id = styleId
      style.textContent = css
      document.head.appendChild(style)
      return () => document.getElementById(styleId)?.remove()
    }
  }, [css])

  if (!html) return null

  return (
    <div 
      className={cn("galaxy-component", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
```

## Component Categories

### Buttons
- **Primary Buttons** - Main CTAs
- **Secondary Buttons** - Alternative actions
- **Ghost Buttons** - Minimal styling
- **Icon Buttons** - Icon-only buttons
- **Loading Buttons** - With spinner states
- **Toggle Buttons** - On/off states
- **Social Buttons** - GitHub, Google, Twitter login

### Cards
- Profile cards
- Product cards
- Pricing cards
- Stats cards
- Blog post cards
- Testimonial cards
- Dashboard widgets

### Forms
- Text inputs
- Textareas
- Selects/Dropdowns
- Checkboxes/Radios
- Switches/Toggles
- File uploads
- Date pickers
- Range sliders
- File uploads
- Multi-step forms

### Navigation
- Navbars
- Sidebars
- Breadcrumbs
- Pagination
- Tabs
- Breadcrumbs
- Dropdowns
- Mega menus
- Command palette

### Feedback
- Toasts/Toasts
- Modals/Dialogs
- Tooltips
- Popovers
- Alerts
- Banners
- Progress bars
- Skeletons
- Notifications

### Data Display
- Tables
- Lists
- Cards
- Grids
- Tables with sorting/filtering
- Virtualized lists
- Tree views
- Accordions

### Media
- Image galleries
- Carousels
- Sliders
- Lightboxes
- Video players
- Audio players

### Data Visualization
- Charts
- Graphs
- Progress rings
- Stat cards
- Sparklines
- Progress rings

## Using Galaxy Components in Projects

### 1. Direct HTML/CSS Copy
```bash
# 1. Browse Galaxy panel in RIDE
# 2. Find component
# 3. Click "Copy Code"
# 3. Paste into your project
```

### 2. Component Wrapper (React)
```tsx
import { useEffect, useRef, useState } from "react"

interface GalaxyComponentProps {
  componentPath: string
  className?: string
  style?: React.CSSProperties
}

export function GalaxyComponent({ 
  componentPath, 
  className, 
  style,
  ...props 
}: {
  componentPath: string
  className?: string
  style?: React.CSSProperties
}) {
  const [html, setHtml] = useState<string>("")
  const [css, setCss] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    
    async function loadComponent() {
      try {
        // In a real implementation, this would fetch from the Galaxy API
        // For now, we simulate loading
        const response = await fetch(`/api/galaxy/${componentPath}`)
        if (res.ok) {
          const data = await res.json()
          if (mounted) {
            setHtml(data.html)
            setCss(data.css)
          }
        } catch (error) {
          setError("Failed to load component")
        } finally {
          if (mounted) setLoading(false)
        }
      }

      loadComponent()
      return () => { mounted = false }
    }, [componentPath])

    if (loading) return <div className="animate-pulse h-32 bg-gray-100 rounded" />
    if (error) return <div className="text-red-500">Failed to load: {error}</div>
    if (!html) return null

    return (
      <div 
        className={cn("galaxy-component", className)}
        style={style}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }
```

### Galaxy Component Registry
```typescript
// Pre-built component registry for common patterns
export const GALAXY_COMPONENT_REGISTRY = {
  "button-primary": "Buttons/primary-button-1.html",
  "button-secondary": "Buttons/secondary-button-1.html",
  "button-ghost": "Buttons/ghost-button-1.html",
  "button-loading": "Buttons/loading-button-1.html",
  "card-profile": "Cards/profile-card-1.html",
  "card-product": "Cards/product-card-1.html",
  "card-stats": "Cards/stats-card-1.html",
  "card-blog": "Cards/blog-card-1.html",
  "input-text": "Inputs/text-input-1.html",
  "input-search": "Inputs/search-input-1.html",
  "select-dropdown": "Inputs/select-dropdown-1.html",
  "checkbox-toggle": "Inputs/checkbox-toggle-1.html",
  "switch-toggle": "Inputs/switch-toggle-1.html",
  "navbar-main": "Navigation/navbar-1.html",
  "sidebar-collapsible": "Navigation/sidebar-collapsible-1.html",
  "tabs-animated": "Navigation/tabs-animated-1.html",
  "breadcrumbs": "Navigation/breadcrumbs-1.html",
  "pagination": "Navigation/pagination-1.html",
  "modal-confirm": "Feedback/modal-confirm-1.html",
  "toast-notification": "Feedback/toast-notification-1.html",
  "tooltip-hover": "Feedback/tooltip-hover-1.html",
  "card-profile": "Cards/profile-card-1.html",
  "card-product": "Cards/product-card-1.html",
  "card-stats": "Cards/stats-card-1.html",
  "card-blog": "Cards/blog-card-1.html",
  "form-login": "Forms/login-form-1.html",
  "form-register": "Forms/register-form-1.html",
  "form-contact": "Forms/contact-form-1.html",
  "loader-spinner": "Loaders/spinner-1.html",
  "loader-skeleton": "Loaders/skeleton-1.html",
  "loader-progress": "Loaders/progress-bar-1.html",
  "animation-fade": "Animations/fade-in-1.html",
  "animation-slide": "Animations/slide-up-1.html",
  "animation-scale": "Animations/scale-in-1.html",
  "background-gradient": "Backgrounds/gradient-1.html",
  "background-particles": "Backgrounds/particles-1.html",
} as const

export type GalaxyComponentKey = keyof typeof GALAXY_COMPONENT_REGISTRY
```

### Component Loader Hook
```typescript
import { useEffect, useState } from "react"

export function useGalaxyComponent(componentKey: string) {
  const [html, setHtml] = useState<string>("")
  const [css, setCss] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    
    async function loadComponent() {
      try {
        // In real implementation, this would call the Galaxy API
        // For demo, we simulate
        await new Promise(r => setTimeout(r, 500))
        
        if (!mounted) return
        
        // Simulated content
        setHtml(`<div class="galaxy-component">Component: ${componentPath}</div>`)
        setCss(`.galaxy-component { padding: 1rem; }`)
      } catch (error) {
        if (mounted) setError("Failed to load component")
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadComponent()
    return () => { mounted = false }
  }, [componentPath])

  return { html, css, loading, error }
}
```

### Galaxy Component Wrapper Component
```tsx
interface GalaxyComponentProps {
  componentKey: string
  className?: string
  style?: React.CSSProperties
  fallback?: React.ReactNode
}

export function GalaxyComponent({ 
  componentKey, 
  className, 
  style,
  fallback 
}: GalaxyComponentProps) {
  const { html, css, loading, error } = useGalaxyComponent(componentKey)

  if (loading) {
    return (
      <div className="animate-pulse h-32 bg-gray-100 rounded-lg" />
    )
  }

  if (error) {
    return (
      <div className="text-red-500 p-4">
        Failed to load component: {error}
      </div>
    )
  }

  if (!html) {
    return fallback || <div className="text-gray-500">Component not found</div>
  }

  return (
    <div 
      className={cn("galaxy-component", className)}
      style={style}
      dangerouslySetInnerHTML={{ __html: html }}
    >
      {css && (
        <style
          dangerouslySetInnerHTML={{ __html: css }}
        />
      )}
    </div>
  )
}
```

## Galaxy Component Categories Reference

### Buttons (200+)
- Primary, Secondary, Ghost, Outline
- Loading states
- Icon buttons
- Toggle buttons
- Social login buttons
- Button groups

### Cards (150+)
- Profile cards
- Product cards
- Pricing cards
- Stats cards
- Blog cards
- Testimonial cards
- Dashboard widgets

### Forms (150+)
- Login/Register forms
- Contact forms
- Search forms
- Multi-step forms
- File uploads
- Date pickers
- Rich text editors

### Navigation (100+)
- Navbars (responsive)
- Sidebars (collapsible)
- Breadcrumbs
- Pagination
- Tabs
- Command palette
- Mega menus

### Feedback (80+)
- Toasts/Notifications
- Modals/Dialogs
- Tooltips
- Popovers
- Alerts
- Progress bars
- Skeletons

### Animations (200+)
- Entrance animations
- Hover effects
- Scroll animations
- Page transitions
- Micro-interactions
- Loading states

### Backgrounds (50+)
- Gradients
- Patterns
- Particles
- Mesh gradients
- Animated backgrounds

### Layout (80+)
- Grid systems
- Containers
- Sections
- Dividers
- Spacers

## Best Practices

### 1. Customization
```css
/* Override CSS variables for theming */
:root {
  --galaxy-primary: #8b5cf6;
  --galaxy-primary-hover: #7c3aed;
  --galaxy-radius: 0.5rem;
  --galaxy-transition: 0.2s ease;
}

.my-component {
  --galaxy-primary: #ec4899; /* Override for this component */
}
```

### 2. Tree-shaking
```tsx
// Import only what you need
import { GalaxyButton } from "@/components/galaxy/button"
import { GalaxyCard } from "@/components/galaxy/card"

// Instead of importing everything
import * as Galaxy from "@/components/galaxy"
```

### 3. CSS Variables for Theming
```css
:root {
  --galaxy-primary: #8b5cf6;
  --galaxy-primary-hover: #7c3aed;
  --galaxy-radius: 0.5rem;
  --galaxy-transition: 0.2s ease;
  --galaxy-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
}

.dark {
  --galaxy-bg: #171717;
  --galaxy-text: #fafafa;
}
```

### 4. Accessibility
```tsx
// All Galaxy components include:
// - Semantic HTML
// - ARIA attributes
// - Keyboard navigation
// - Focus management
// - Color contrast compliance
// - Screen reader support
```

### 5. Performance
```tsx
// Lazy load heavy components
const GalaxyHeavyComponent = lazy(() => import("./HeavyComponent"))

function MyComponent() {
  return (
    <Suspense fallback={<Skeleton />}>
      <GalaxyHeavyComponent />
    </Suspense>
  )
}

// CSS-in-JS for dynamic styles
const style = `
  .my-component {
    --galaxy-primary: #ec4899;
  }
`
```

## Component Registry API

### REST API Endpoints
```
GET  /api/galaxy/libraries          # List all libraries
GET  /api/galaxy/libraries/:id      # Get library details
GET  /api/galaxy/components         # List all components
GET  /api/galaxy/components/:id     # Get component details
GET  /api/galaxy/components/:id/html
GET  /api/galaxy/components/:id/css
GET  /api/galaxy/categories         # List categories
GET  /api/galaxy/search?q=button    # Search components
```

### WebSocket for Real-time Updates
```typescript
const ws = new WebSocket("ws://localhost:3000/ws/galaxy")

ws.onmessage = (event) => {
  const update = JSON.parse(event.data)
  if (update.type === "component_updated") {
    // Refresh component cache
  }
}
```

## Integration Examples

### Next.js App Router
```tsx
// app/components/GalleryButton.tsx
"use client"

import { GalaxyComponent } from "@/components/GalaxyComponent"

export default function GalleryButton() {
  return (
    <GalaxyComponent 
      componentKey="button-primary"
      className="w-full"
    />
  )
}
```

### Astro
```astro
---
import { GalaxyComponent } from "@/components/GalaxyComponent"
---

<GalaxyComponent componentKey="card-profile" class="w-full" />
```

### Svelte
```svelte
<script lang="ts">
  import { onMount } from "svelte"
  import { GalaxyComponent } from "@/components/GalaxyComponent"
  
  let html = ""
  let css = ""
  
  onMount(async () => {
    const res = await fetch("/api/galaxy/components/button-primary")
    const data = await res.json()
    html = data.html
    css = data.css
  })
</script>

<div class="galaxy-component" use:html={html}>
  <style>{@html css}</style>
</div>
```

### Vue
```vue
<script setup lang="ts">
import { ref, onMounted } from "vue"
import { GalaxyComponent } from "@/components/GalaxyComponent"

const html = ref("")
const css = ref("")

onMounted(async () => {
  const res = await fetch("/api/galaxy/components/button-primary")
  const data = await res.json()
  html.value = data.html
  css.value = data.css
})
</script>

<template>
  <div v-html="html" class="galaxy-component" />
  <style v-if="css">{{ css }}</style>
</template>
```

## Resources

- [uiverse.io](https://uiverse.io) - Source website
- [GitHub Repository](https://github.com/uiverse)
- [Component Gallery](https://uiverse.io/elements)
- [API Documentation](https://api.uiverse.io/docs)
- [Community Discord](https://discord.gg/uiverse)

## License

All Galaxy components are MIT licensed - free for commercial and personal use.
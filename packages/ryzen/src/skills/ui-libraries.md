# UI Libraries Integration Skill

This skill provides integration with UI component libraries for web generation tasks.

## Overview

Ryzen can now use multiple UI component libraries for web generation tasks:
- **MagicUI** - 150+ animated React components
- **shadcn/ui** - 60+ accessible components with Radix UI
- **Galaxy (uiverse.io)** - 3,800+ community components
- **Radix UI** - 30+ unstyled accessible primitives
- **Headless UI** - Unstyled accessible components
- **daisyUI** - Pure CSS component classes
- **Flowbite** - Interactive components with Alpine.js
- **Tailwind UI** - Commercial components
- **daisyUI** - Pure CSS components
- **Acernity UI** - Modern accessible components

## Web Generation with UI Libraries

When generating web applications, Ryzen will:

1. **Select Appropriate Library** based on requirements
2. **Use Appropriate Components** from the selected library
3. **Follow Library Patterns** for consistent code
4. **Apply Library Theming** for consistent design

## Library Selection Logic

| Requirement | Recommended Library |
|-------------|---------------------|
| Animated, modern UI | MagicUI |
| Accessible, customizable | shadcn/ui |
| Quick prototypes | Galaxy (uiverse.io) |
| Headless/Unstyled | Radix UI / Headless UI |
| Pure CSS, no JS | daisyUI / Galaxy |
| Enterprise apps | Acernity UI / Tailwind UI |

## Code Generation Patterns

### Using shadcn/ui
```tsx
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginForm() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <h2 className="text-2xl font-bold">Sign In</h2>
      </CardHeader>
      <CardContent className="space-y-4">
        <form className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="email@example.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" />
          </div>
          <Button type="submit" className="w-full">Sign In</Button>
        </form>
      </CardContent>
    </Card>
  )
}
```

### Using MagicUI
```tsx
import { Button } from "@/components/magicui/button"
import { AnimatedCard } from "@/components/magicui/animated-card"
import { AnimatedText } from "@/components/magicui/animated-text"

export function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center justify-center">
      <AnimatedText 
        text="Build Beautiful Interfaces"
        className="text-4xl md:text-6xl font-bold text-center"
      />
      <div className="mt-8 flex justify-center gap-4">
        <Button className="w-48">Get Started</Button>
        <Button variant="outline">Learn More</Button>
      </div>
    </section>
  )
}
```

### Using Galaxy Components
```tsx
import { GalaxyComponent } from "@/components/galaxy/GalaxyComponent"

export function GalaxyButton() {
  return (
    <div className="space-y-4">
      <GalaxyComponent componentKey="button-primary" className="w-full" />
      <GalaxyComponent componentKey="card-profile" className="w-full max-w-md" />
    </div>
  )
}
```

### Using Galaxy for Web Research
```typescript
// Ryzen can browse Galaxy for inspiration
async function researchUIPatterns(query: string) {
  // 1. Search Galaxy for relevant components
  const results = await galaxy.search(query)
  
  // 2. Analyze top results
  const patterns = await analyzeComponents(results)
  
  // 3. Generate implementation plan
  return generateImplementationPlan(patterns)
}
```

## Integration with Ryzen

### Skill Registration
```typescript
// In skill-registry.ts
const UI_LIBRARIES_SKILL = {
  name: "ui-libraries",
  description: "Integration with UI component libraries for web generation",
  category: "web",
  version: "1.0.0",
  actions: [
    { name: "list_libraries", description: "List available UI libraries" },
    { name: "search_components", description: "Search components across libraries" },
    { name: "get_component", description: "Get component code and usage" },
    { name: "generate_with_library", description: "Generate code using specific library" },
  ],
  requiredTools: ["browser", "ride", "terminal"],
}
```

### Ryzen Runtime Integration
```typescript
// In ryzen-runtime.ts
interface RyzenRuntimeOptions {
  // ... existing options
  uiLibraryManager?: UILibraryManager
  webGenerator?: WebGenerator
}

// Web Generator Service
class WebGenerator {
  private uiLibraryManager: UILibraryManager
  
  async generateWebApp(goal: string, library?: string): Promise<WebAppResult> {
    // 1. Analyze requirements
    const requirements = await this.analyzeRequirements(goal)
    
    // 2. Select best library
    const library = library || this.selectBestLibrary(requirements)
    
    // 3. Generate project structure
    const structure = await this.generateStructure(requirements, library)
    
    // 4. Generate components using library patterns
    const components = await this.generateComponents(requirements, library)
    
    // 5. Apply theming
    const themed = await this.applyTheming(components, library)
    
    return { structure, components, theming }
  }
}
```

## Library-Specific Patterns

### shadcn/ui Patterns
- Use `asChild` for composition
- Compound components (Dialog, Select, etc.)
- `cn()` utility for class merging
- CSS variables for theming

### MagicUI Patterns
- Framer Motion for animations
- AnimatedText, AnimatedCard components
- Gradient text, shimmer effects
- Scroll-based animations

### Galaxy Patterns
- Pure HTML/CSS components
- Framework agnostic
- Copy-paste friendly
- CSS variables for theming

### Radix UI Patterns
- Unstyled primitives
- Compose with Tailwind
- Accessible by default
- Uncontrolled/controlled modes

## Theme Integration

### shadcn/ui Theming
```css
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: 263.4 70% 50.4%;
  --primary-foreground: 210 40% 98%;
  --radius: 0.5rem;
}

.dark {
  --background: 222.2 84% 4.9%;
  --foreground: 210 40% 98%;
}
```

### MagicUI Theming
```css
:root {
  --magicui-primary: #8b5cf6;
  --magicui-primary-hover: #7c3aed;
  --magicui-radius: 0.5rem;
}
```

### Galaxy Theming
```css
:root {
  --galaxy-primary: #8b5cf6;
  --galaxy-primary-hover: #7c3aed;
  --galaxy-radius: 0.5rem;
}

.my-component {
  --galaxy-primary: #ec4899; /* Override for this component */
}
```

## Code Generation Templates

### Page Template (shadcn/ui)
```tsx
export default function Page() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <nav className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link href="/" className="font-bold text-xl">App</Link>
          <nav>
            <Link href="/features" className="mr-4">Features</Link>
            <Link href="/pricing" className="mr-4">Pricing</Link>
            <Button>Get Started</Button>
          </nav>
        </header>
        <main className="container mx-auto py-16 px-4">
          <section className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
              Build Beautiful Interfaces
            </h1>
            <p className="mt-6 text-lg text-muted-foreground">
              Build beautiful, accessible interfaces with shadcn/ui
            </p>
            <div className="mt-10 flex justify-center gap-4">
              <Button size="lg">Get Started</Button>
              <Button variant="outline" size="lg">Learn More</Button>
            </div>
          </section>
        </main>
      </div>
    )
  }
```

### MagicUI Landing Page
```tsx
import { AnimatedText } from "@/components/magicui/animated-text"
import { Shimmer } from "@/components/magicui/shimmer"
import { Button } from "@/components/magicui/button"

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-white">
      <header className="fixed top-0 z-50 w-full border-b border-white/10 bg-black/50 backdrop-blur-sm">
        <nav className="container mx-auto flex h-16 items-center justify-between px-4">
          <a href="/" className="text-2xl font-bold">MagicUI</a>
          <nav className="flex items-center gap-8">
            <a href="#features">Features</a>
            <a href="#examples">Examples</a>
            <a href="#docs">Docs</a>
          </nav>
          <Button className="bg-white text-black">Get Started</Button>
        </nav>
      </header>
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-black px-4 py-20">
        <AnimatedText
          text="Build Beautiful Interfaces"
          className="text-5xl md:text-7xl font-bold text-center"
        />
        <p className="mt-8 text-center text-lg text-gray-400 max-w-2xl">
          Beautiful, animated components built with React, Tailwind CSS, and Framer Motion.
        </div>
        <div className="mt-10 flex gap-4">
          <Button size="lg" className="w-48">Get Started</Button>
          <Button variant="outline" size="lg">View on GitHub</Button>
        </div>
      </main>
    </div>
  )
}
```

## Best Practices

### Library Selection
1. **Analyze Requirements** - Match library to project needs
2. **Check Compatibility** - Framework, styling, licensing
3. **Consider Maintenance** - Active development, community
4. **Test Integration** - Verify compatibility

### Code Organization
```
src/
├── components/
│   ├── ui/              # shadcn/ui components
│   ├── magicui/         # MagicUI components
│   ├── galaxy/          # Galaxy components
│   └── custom/          # Custom components
├── lib/
│   └── utils.ts         # cn() utility
├── hooks/
│   └── use-toast.ts
└── components.json
```

### Import Patterns
```tsx
// shadcn/ui
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

// MagicUI
import { Button } from "@/components/magicui/button"
import { AnimatedText } from "@/components/magicui/animated-text"

// Galaxy
import { GalaxyComponent } from "@/components/galaxy/GalaxyComponent"
```

## Resources

- [shadcn/ui Docs](https://ui.shadcn.com/)
- [MagicUI Docs](https://magicui.design/)
- [Galaxy/uiverse.io](https://uiverse.io)
- [Radix UI](https://www.radix-ui.com/)
- [Headless UI](https://headlessui.com/)
- [Tailwind CSS](https://tailwindcss.com/)
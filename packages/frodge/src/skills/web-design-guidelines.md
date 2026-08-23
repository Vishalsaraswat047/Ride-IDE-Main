# Web Design Guidelines Skill

This skill provides comprehensive web design guidelines for creating beautiful, accessible, and performant web interfaces.

## Core Principles

### Visual Hierarchy
- **Size & Scale**: Larger elements draw attention first
- **Color & Contrast**: High contrast for important actions
- **Whitespace**: Generous spacing improves readability
- **Typography**: Clear hierarchy with consistent scale

### Color Theory
- **Primary Colors**: Brand colors for primary actions
- **Semantic Colors**: Green (success), Red (error), Yellow (warning), Blue (info)
- **Neutral Grays**: For text, borders, backgrounds
- **Accessibility**: WCAG AA contrast ratios minimum

### Typography
- **Font Families**: System fonts for performance, custom for brand
- **Scale**: Modular scale (1.25 ratio recommended)
- **Line Height**: 1.5 for body, 1.2 for headings
- **Line Length**: 45-75 characters optimal

### Spacing System
- **Base Unit**: 4px or 8px grid
- **Scale**: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128
- **Consistency**: Use spacing tokens, not magic numbers

### Layout Principles
- **Grid Systems**: 12-column or CSS Grid
- **Alignment**: Consistent alignment creates order
- **Responsive**: Mobile-first, progressive enhancement
- **Container Queries**: For component-level responsiveness

## Component Patterns

### Buttons
- **Primary**: High contrast, clear call-to-action
- **Secondary**: Lower emphasis, alternative actions
- **Ghost/Outline**: Subtle, for less important actions
- **States**: Default, hover, active, disabled, loading

### Forms
- **Labels**: Always visible, associated with inputs
- **Validation**: Real-time feedback, clear error messages
- **Grouping**: Related fields grouped logically
- **Accessibility**: Proper labels, ARIA attributes

### Navigation
- **Hierarchy**: Clear primary/secondary/tertiary
- **Mobile**: Hamburger menu, bottom nav, or drawer
- **Breadcrumbs**: For deep hierarchies
- **Active States**: Clear current location indication

### Cards & Containers
- **Elevation**: Subtle shadows for depth
- **Borders**: Subtle borders for separation
- **Padding**: Consistent internal spacing
- **Hover States**: Subtle elevation increase

## Accessibility (WCAG 2.1 AA)

### Color Contrast
- **Text**: 4.5:1 normal, 3:1 large text
- **UI Components**: 3:1 for borders, focus indicators
- **Focus Indicators**: Visible, high contrast

### Keyboard Navigation
- **Focus Order**: Logical tab order
- **Skip Links**: Skip to main content
- **Focus Trapping**: In modals, drawers
- **Visible Focus**: Always visible focus ring

### Screen Readers
- **Semantic HTML**: Proper heading hierarchy
- **ARIA Labels**: For icon-only buttons
- **Live Regions**: For dynamic updates
- **Alt Text**: For all images

## Performance Guidelines

### Critical Rendering Path
- **Critical CSS**: Inline critical styles
- **Font Loading**: `font-display: swap`
- **Resource Hints**: Preconnect, preload
- **Code Splitting**: Route-level splitting

### Images
- **Modern Formats**: WebP, AVIF with fallbacks
- **Responsive**: `srcset`, `sizes` attributes
- **Lazy Loading**: Native `loading="lazy"`
- **Dimensions**: Explicit width/height

### JavaScript
- **Bundle Size**: < 170KB gzipped
- **Code Splitting**: Route-level, component-level
- **Tree Shaking**: ES modules only
- **Third-party**: Load async, defer

## Design Tokens

### Colors
```json
{
  "colors": {
    "primary": { "50": "#f0f9ff", "100": "#e0f2fe", "500": "#0ea5e9", "600": "#0284c7", "900": "#0c4a6e" },
    "neutral": { "50": "#fafafa", "100": "#f5f5f5", "500": "#737373", "900": "#171717" },
    "success": { "500": "#22c55e" },
    "warning": { "500": "#f59e0b" },
    "error": { "500": "#ef4444" }
  }
}
```

### Spacing
```json
{
  "spacing": {
    "0": "0", "1": "0.25rem", "2": "0.5rem", "3": "0.75rem",
    "4": "1rem", "5": "1.25rem", "6": "1.5rem", "8": "2rem",
    "10": "2.5rem", "12": "3rem", "16": "4rem", "20": "5rem"
  }
}
```

### Typography
```json
{
  "fontSizes": {
    "xs": "0.75rem", "sm": "0.875rem", "base": "1rem",
    "lg": "1.125rem", "xl": "1.25rem", "2xl": "1.5rem",
    "3xl": "1.875rem", "4xl": "2.25rem", "5xl": "3rem"
  },
  "fontWeights": { "normal": 400, "medium": 500, "semibold": 600, "bold": 700 },
  "lineHeights": { "tight": 1.25, "normal": 1.5, "relaxed": 1.75 }
}
```

## Component Checklist

### Every Component Must Have
- [ ] TypeScript types
- [ ] JSDoc documentation
- [ ] Unit tests
- [ ] Storybook stories
- [ ] Accessibility audit
- [ ] Visual regression test
- [ ] Performance budget
- [ ] Browser testing matrix

### Code Quality
- [ ] ESLint + Prettier
- [ ] TypeScript strict mode
- [ ] No `any` types
- [ ] Proper error boundaries
- [ ] Error logging
- [ ] Performance monitoring

## Resources

### References
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [Radix UI Primitives](https://www.radix-ui.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)
- [MagicUI](https://magicui.design/)
- [shadcn/ui](https://ui.shadcn.com/)

### Tools
- [axe-core](https://github.com/dequelabs/axe-core) - Accessibility testing
- [Storybook](https://storybook.js.org/) - Component documentation
- [Chromatic](https://www.chromatic.com/) - Visual regression
- [Lighthouse](https://developers.google.com/web/tools/lighthouse) - Performance
- [axe-playwright](https://github.com/dequelabs/axe-playwright) - E2E a11y testing

### Design Systems
- [MagicUI](https://magicui.design/) - Animated components
- [shadcn/ui](https://ui.shadcn.com/) - Copy-paste components
- [Radix UI](https://www.radix-ui.com/) - Unstyled primitives
- [Tailwind UI](https://tailwindui.com/) - Commercial components
- [Headless UI](https://headlessui.com/) - Unstyled accessible components
export interface NavItem {
  label: string
  href: string
  external?: boolean
}

export interface Feature {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
}

export interface Testimonial {
  quote: string
  author: string
  role: string
  company: string
  avatar?: string
}

export interface PricingTier {
  name: string
  description: string
  price: number
  interval: 'month' | 'year'
  features: string[]
  highlighted?: boolean
  cta: string
  ctaVariant: 'primary' | 'secondary' | 'outline'
}

export interface ArchitectureLayer {
  name: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  details: string[]
}

export interface NavLinkProps {
  children: React.ReactNode
  href: string
  external?: boolean
  className?: string
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  loading?: boolean
  icon?: React.ReactNode
  iconPosition?: 'left' | 'right'
}

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'outlined' | 'elevated' | 'glass'
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  id?: string
  className?: string
  animate?: boolean
}

export interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  gradient?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'
}
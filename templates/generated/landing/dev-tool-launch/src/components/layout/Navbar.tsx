'use client'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Menu, X, Sun, Moon, Github, Twitter, ExternalLink } from 'lucide-react'

const navItems = [{ label: 'Features', href: '#features' }, { label: 'Docs', href: '#docs' }, { label: 'API', href: '#api' }, { label: 'Pricing', href: '#pricing' }, { label: 'Community', href: '#community' }]

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(true)
  const location = useLocation()

  useEffect(() => { const handleScroll = () => setScrolled(window.scrollY > 20); window.addEventListener('scroll', handleScroll); return () => window.removeEventListener('scroll', handleScroll) }, [])
  useEffect(() => { if (darkMode) document.documentElement.classList.add('dark'); else document.documentElement.classList.remove('dark') }, [darkMode])

  const scrollToSection = (href: string) => { const element = document.querySelector(href); if (element) { element.scrollIntoView({ behavior: 'smooth' }); setMobileOpen(false) } }

  return (
    <header className={cn('fixed top-0 left-0 right-0 z-50 transition-all duration-300', scrolled ? 'bg-canvas/95 backdrop-blur-xl border-b border-border' : 'bg-transparent')}>
      <nav className="container" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold text-ink" aria-label="Rivet CLI Home">
            <svg className="h-8 w-8 text-primary" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="32" height="32" rx="8" fill="currentColor"/><path d="M8 16L14 22L24 10" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span className="font-display font-bold tracking-tight">Rivet</span>
          </Link>
          <div className="hidden md:flex items-center gap-8">
            {navItems.map(item => (<Link key={item.href} to={item.href} onClick={e => { e.preventDefault(); const el = document.querySelector(item.href); if (el) { el.scrollIntoView({ behavior: 'smooth' }); setMobileOpen(false) } }} className="text-sm font-medium text-ink-muted hover:text-primary transition-colors">{item.label}</Link>))}
          </div>
          <div className="hidden md:flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setDarkMode(!darkMode)} aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>{darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</Button>
            <Button variant="ghost" size="md"><ExternalLink className="h-4 w-4 mr-2"/> GitHub</Button>
            <Button variant="primary" size="md">Download</Button>
          </div>
          <button className="md:hidden p-2 rounded-lg hover:bg-surface transition-colors" onClick={() => setMobileOpen(!mobileOpen)} aria-expanded={mobileOpen} aria-label={mobileOpen ? 'Close menu' : 'Open menu'}>{mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}</button>
        </div>
        {mobileOpen && (<div className="md:hidden py-4 border-t border-border animate-slide-down"><div className="flex flex-col gap-4">{navItems.map(item => (<Link key={item.href} to={item.href} onClick={e => { e.preventDefault(); const el = document.querySelector(item.href); if (el) { el.scrollIntoView({ behavior: 'smooth' }); setMobileOpen(false) } }} className="text-base font-medium text-ink hover:text-primary transition-colors">{item.label}</Link>))}<div className="flex flex-col gap-3 pt-4 border-t border-border"><Button variant="outline" className="w-full" onClick={() => setDarkMode(!darkMode)}>{darkMode ? <> <Sun className="h-5 w-5 mr-2"/> Light Mode </> : <> <Moon className="h-5 w-5 mr-2"/> Dark Mode </>}</Button><Button variant="outline" className="w-full"><ExternalLink className="h-4 w-4 mr-2"/> GitHub</Button><Button variant="primary" className="w-full">Download</Button></div></div>)}}
      </nav>
    </header>
  )
}
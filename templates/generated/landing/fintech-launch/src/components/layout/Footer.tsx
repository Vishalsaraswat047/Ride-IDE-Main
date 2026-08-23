'use client'

import { Link } from 'react-router-dom'
import { Github, Twitter, Linkedin, Mail, ArrowRight } from 'lucide-react'

const footerLinks = {
  product: [
    { label: 'Features', href: '#features' },
    { label: 'Security', href: '#security' },
    { label: 'API', href: '#api' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'Changelog', href: '#' },
  ],
  company: [
    { label: 'About', href: '#' },
    { label: 'Blog', href: '#' },
    { label: 'Careers', href: '#' },
    { label: 'Press', href: '#' },
    { label: 'Contact', href: '#' },
  ],
  resources: [
    { label: 'Documentation', href: '#' },
    { label: 'API Reference', href: '#' },
    { label: 'Community', href: '#' },
    { label: 'Status', href: '#' },
    { label: 'Security', href: '#' },
  ],
  legal: [
    { label: 'Privacy', href: '#' },
    { label: 'Terms', href: '#' },
    { label: 'Cookie Policy', href: '#' },
    { label: 'GDPR', href: '#' },
  ],
}

const socialLinks = [
  { icon: Github, href: 'https://github.com', label: 'GitHub' },
  { icon: Twitter, href: 'https://twitter.com', label: 'Twitter' },
  { icon: Linkedin, href: 'https://linkedin.com', label: 'LinkedIn' },
  { icon: Mail, href: 'mailto:hello@apexfinance.com', label: 'Email' },
]

export function Footer() {
  return (
    <footer className="bg-surface border-t border-border" role="contentinfo">
      <div className="container py-16 lg:py-24">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 lg:gap-12">
          <div className="col-span-2 lg:col-span-2">
            <Link to="/" className="flex items-center gap-2 text-xl font-bold text-ink mb-6" aria-label="Apex Finance Home">
              <svg
                className="h-8 w-8 text-accent"
                viewBox="0 0 32 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <rect width="32" height="32" rx="8" fill="currentColor" />
                <path
                  d="M8 16L14 22L24 10"
                  stroke="white"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-display font-bold tracking-tight">Apex Finance</span>
            </Link>
            <p className="text-ink-muted max-w-xs mb-6 text-base leading-relaxed">
              Modern financial platform for the digital economy. Secure banking, intelligent insights, and seamless payments.
            </p>
            <div className="flex gap-4">
              <a href="https://github.com" className="p-2 rounded-lg text-ink-muted hover:text-accent hover:bg-surface transition-all duration-200" aria-label="GitHub" target="_blank" rel="noopener noreferrer">
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.804 2.807 1.28 3.499.98.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.375 1.26.96-.273 1.98-.41 3-.417 1.02.007 2.04.145 3 .417 2.371-1.582 3.375-1.26 3.375-1.26.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C23.563 21.8 27 17.3 27 12c0-6.627-5.373-12-12-12z" /></svg>
              </a>
              <a href="https://twitter.com" className="p-2 rounded-lg text-ink-muted hover:text-accent hover:bg-surface transition-all duration-200" aria-label="Twitter" target="_blank" rel="noopener noreferrer">
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" /></svg>
              </a>
              <a href="https://linkedin.com" className="p-2 rounded-lg text-ink-muted hover:text-accent hover:bg-surface transition-all duration-200" aria-label="LinkedIn" target="_blank" rel="noopener noreferrer">
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect width="4" height="12" x="2" y="9" /><circle cx="4" cy="4" r="2" /></svg>
              </a>
              <a href="mailto:hello@apexfinance.com" className="p-2 rounded-lg text-ink-muted hover:text-accent hover:bg-surface transition-all duration-200" aria-label="Email">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              </a>
            </div>
          </div>

          <nav aria-label="Product links">
            <h3 className="font-semibold text-ink mb-4">Product</h3>
            <ul className="space-y-3">
              {[
                { label: 'Features', href: '#features' },
                { label: 'Security', href: '#security' },
                { label: 'API', href: '#api' },
                { label: 'Pricing', href: '#pricing' },
                { label: 'Changelog', href: '#' },
              ].map((link) => (
                <li key={link.label}>
                  <Link to={link.href} className="text-ink-muted hover:text-accent transition-colors text-sm">{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Company links">
            <h3 className="font-semibold text-ink mb-4">Company</h3>
            <ul className="space-y-3">
              {[
                { label: 'About', href: '#' },
                { label: 'Blog', href: '#' },
                { label: 'Careers', href: '#' },
                { label: 'Press', href: '#' },
                { label: 'Contact', href: '#' },
              ].map((link) => (
                <li key={link.label}><Link to={link.href} className="text-ink-muted hover:text-accent transition-colors text-sm">{link.label}</Link></li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Resources links">
            <h3 className="font-semibold text-ink mb-4">Resources</h3>
            <ul className="space-y-3">
              {[
                { label: 'Documentation', href: '#' },
                { label: 'API Reference', href: '#' },
                { label: 'Community', href: '#' },
                { label: 'Status', href: '#' },
                { label: 'Security', href: '#' },
              ].map((link) => (
                <li key={link.label}><Link to={link.href} className="text-ink-muted hover:text-accent transition-colors text-sm">{link.label}</Link></li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Legal links">
            <h3 className="font-semibold text-ink mb-4">Legal</h3>
            <ul className="space-y-3">
              {[
                { label: 'Privacy', href: '#' },
                { label: 'Terms', href: '#' },
                { label: 'Cookie Policy', href: '#' },
                { label: 'GDPR', href: '#' },
              ].map((link) => (
                <li key={link.label}><Link to={link.href} className="text-ink-muted hover:text-accent transition-colors text-sm">{link.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 lg:mt-16 pt-8 lg:pt-12 border-t border-border">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-ink-muted text-sm">© {new Date().getFullYear()} Apex Finance. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <span className="text-ink-muted text-sm">Built with RIDE</span>
              <div className="flex items-center gap-2 text-accent font-medium">
                <span>Open Source</span>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
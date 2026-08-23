'use client'
import { ArrowRight, Terminal, CheckCircle, Zap, Shield, Database, Github, Twitter } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { Section, Container } from '@/components/layout/Section'

export function Hero() {
  return (
    <Section id="home" className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      <Container>
        <div className="relative z-10">
          <div className="mx-auto max-w-5xl text-center">
            <div className="mb-8 flex flex-wrap items-center justify-center gap-3 animate-slide-up">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
                <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"/><span className="relative inline-flex rounded-full h-2 w-2 bg-primary"/></span>
                v2.4.0 released — Zero-config deployments
              </span>
            </div>

            <h1 className="mb-6 font-display font-bold tracking-tight text-4xl md:text-5xl lg:text-6xl xl:text-7xl text-ink animate-slide-up">
              Build, Test, Deploy
              <br />
              <span className="text-gradient-accent">Zero-Config CLI</span>
            </h1>

            <p className="mb-10 mx-auto max-w-2xl text-lg md:text-xl text-ink-muted leading-relaxed animate-slide-up" style={{ animationDelay: '100ms' }}>
              Rivet is a lightning-fast CLI toolkit for developers. Build, test, and deploy with zero config. 
              Hot reload, type-safe configs, and Git-native deployments out of the box.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up" style={{ animationDelay: '200ms' }}>
              <Button size="xl" iconPosition="right" className="group w-full sm:w-auto">
                Download for Free
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Button>
              <Button variant="outline" size="xl">
                <Github className="h-5 w-5 mr-2"/> View on GitHub
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-ink-muted animate-slide-up" style={{ animationDelay: '300ms' }}>
              <span className="flex items-center gap-1.5"><CheckCircle className="h-4 w-4"/> No config required</span>
              <span className="flex items-center gap-1.5"><CheckCircle className="h-4 w-4"/> TypeScript first</span>
              <span className="flex items-center gap-1.5"><CheckCircle className="h-4 w-4"/> 14-day free trial</span>
            </div>

            <div className="mt-16 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-sm text-ink-muted animate-slide-up" style={{ animationDelay: '400ms' }}>
              <span className="flex items-center gap-2">Trusted by developers at:</span>
              <div className="flex items-center gap-4 opacity-60 hover:opacity-100 transition-opacity">
                <span className="font-mono font-medium text-ink">Vercel</span>
                <span className="font-mono font-medium text-ink">Netlify</span>
                <span className="font-mono font-medium text-ink">Railway</span>
                <span className="font-mono font-medium text-ink">Cloudflare</span>
                <span className="font-mono font-medium text-ink">Supabase</span>
              </div>
            </div>
          </div>

          <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse-glow" />
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/5 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: '1s' }} />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-primary/5 to-transparent rounded-full blur-3xl" />
          </div>
        </Container>
      </Section>
  )
}
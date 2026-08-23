'use client'
import { Zap, Shield, CheckCircle, Globe, Terminal, Layers, Code2, GitBranch, ArrowUpRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Section, Container } from '@/components/layout/Section'
import { cn } from '@/lib/utils'

const features = [
  { icon: Zap, title: 'Zero-Config Setup', description: 'Run `rivet init` and you\'re ready. Auto-detects frameworks, configs, and dependencies.', gradient: 'from-primary to-blue-500' },
  { icon: Terminal, title: 'Type-Safe Config', description: 'Full TypeScript support with schema validation. Catch errors before you deploy.', gradient: 'from-emerald-500 to-teal-500' },
  { icon: CheckCircle, title: 'Hot Reload Everything', description: 'Instant feedback on code changes. Sub-100ms hot reload for all supported frameworks.', gradient: 'from-amber-500 to-orange-500' },
  { icon: GitBranch, title: 'Git-Native Deploy', description: 'Push to deploy. Every commit is a preview. Rollback in seconds. Zero-downtime deploys.', gradient: 'from-violet-500 to-purple-500' },
  { icon: Shield, title: 'Secure by Default', description: 'Secrets management, RBAC, audit logs. SOC 2 ready infrastructure out of the box.', gradient: 'from-rose-500 to-pink-500' },
  { icon: Globe, title: 'Edge Deployments', description: 'Deploy to 35+ regions worldwide. Automatic failover, latency-based routing, edge caching.', gradient: 'from-blue-500 to-cyan-500' },
  { icon: Layers, title: 'Composable Architecture', description: 'Build with reusable components. Share configs across projects. Monorepo native.', gradient: 'from-indigo-500 to-blue-500' },
  { icon: Code2, title: 'Extensible Plugin System', description: 'Write custom plugins in TypeScript. Hook into build, deploy, and runtime events.', gradient: 'from-slate-500 to-gray-500' },
]

export function Features() {
  return (
    <Section id="features" className="bg-surface/30">
      <Container>
        <div className="mx-auto max-w-3xl text-center mb-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Core Features
          </span>
          <h2 className="font-display font-bold tracking-tight text-3xl md:text-4xl lg:text-5xl text-ink mb-4">
            Everything You Need to
            <br />
            <span className="text-gradient-accent">Ship Faster</span>
          </h2>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            Eight foundational capabilities that eliminate configuration complexity and let you focus on building.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <Card key={feature.title} variant="elevated" padding="lg" className={cn('group relative overflow-hidden transition-all duration-500 hover:shadow-xl hover:-translate-y-1', 'animate-slide-up')} style={{ animationDelay: `${index * 100}ms` }}>
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-5 transition-opacity duration-500" style={{ background: `linear-gradient(135deg, ${feature.gradient})` }} />
                <div className="relative z-10">
                  <div className="mb-4 p-3 rounded-xl bg-gradient-to-br text-white" style={{ background: feature.gradient }}>
                    <feature.icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-display font-semibold text-xl text-ink mb-2">{feature.title}</h3>
                  <p className="text-ink-muted leading-relaxed mb-4">{feature.description}</p>
                  <button className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-hover transition-colors group">
                    Learn more <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </Container>
    </Section>
  )
}
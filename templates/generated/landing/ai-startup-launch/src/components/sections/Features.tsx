'use client'

import { Cpu, Zap, Shield, Database, GitBranch, BarChart3, Globe, Lock, Layers, Terminal, Sparkles, ArrowUpRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Section, Container } from '@/components/layout/Section'
import { cn } from '@/lib/utils'

const features = [
  {
    icon: Cpu,
    title: 'Autonomous Agent Runtime',
    description: 'Deploy agents that plan, execute, and self-heal. Built-in retry logic, circuit breakers, and automatic rollback on failure.',
    gradient: 'from-accent to-emerald-500',
  },
  {
    icon: Zap,
    title: 'Sub-100ms Cold Starts',
    description: 'Edge-deployed agent runtime with predictive pre-warming. Your agents respond in milliseconds, not seconds.',
    gradient: 'from-amber-500 to-orange-500',
  },
  {
    icon: Shield,
    title: 'Enterprise-Grade Security',
    description: 'SOC 2 Type II certified. End-to-end encryption, RBAC, audit logs, and compliance-ready data handling out of the box.',
    gradient: 'from-violet-500 to-purple-500',
  },
  {
    icon: Database,
    title: 'Persistent Agent Memory',
    description: 'Vector-backed long-term memory with semantic search. Agents remember context across sessions and deployments.',
    gradient: 'from-blue-500 to-cyan-500',
  },
  {
    icon: GitBranch,
    title: 'Git-Native Deployments',
    description: 'Push to deploy. Every agent version is tracked, rollback is instant, and preview environments spin up per PR.',
    gradient: 'from-green-500 to-teal-500',
  },
  {
    icon: BarChart3,
    title: 'Real-Time Observability',
    description: 'Live traces, token usage, cost tracking, and performance metrics. Debug agent behavior in real-time.',
    gradient: 'from-rose-500 to-pink-500',
  },
  {
    icon: Globe,
    title: 'Multi-Region Deployment',
    description: 'Deploy to 35+ regions worldwide. Automatic failover, latency-based routing, and data residency controls.',
    gradient: 'from-indigo-500 to-blue-500',
  },
  {
    icon: Lock,
    title: 'Data Residency Controls',
    description: 'Choose where your data lives. GDPR, HIPAA, and SOC 2 compliant with granular data residency policies.',
    gradient: 'from-slate-500 to-gray-500',
  },
]

export function Features() {
  return (
    <Section id="features" className="bg-surface/50">
      <Container>
        <div className="mx-auto max-w-3xl text-center mb-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent/10 px-4 py-1.5 text-sm font-medium text-accent mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Core Capabilities
          </span>
          <h2 className="font-display font-bold tracking-tight text-3xl md:text-4xl lg:text-5xl text-ink mb-4">
            Everything You Need to Build
            <br />
            <span className="text-gradient-accent">Production-Ready AI Agents</span>
          </h2>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            Eight foundational capabilities that eliminate infrastructure complexity and let you focus on building intelligent products.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <Card
              key={feature.title}
              variant="elevated"
              padding="lg"
              className={cn(
                'group relative overflow-hidden transition-all duration-500 hover:shadow-xl hover:-translate-y-1',
                'animate-slide-up'
              )}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-5 transition-opacity duration-500" style={{ background: `linear-gradient(135deg, ${feature.gradient})` }} />
                <div className="relative z-10">
                  <div className="mb-4 p-3 rounded-xl bg-gradient-to-br text-white" style={{ background: feature.gradient }}>
                    <feature.icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-display font-semibold text-xl text-ink mb-2">{feature.title}</h3>
                  <p className="text-ink-muted leading-relaxed mb-4">{feature.description}</p>
                  <button className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-hover transition-colors">
                    Learn more
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-16 text-center">
          <p className="text-ink-muted mb-4">Want to see the full capability matrix?</p>
          <a href="#" className="inline-flex items-center gap-2 text-accent hover:text-accent-hover font-medium transition-colors">
            View full capability matrix
            <ArrowUpRight className="h-4 w-4 transition-transform hover:translate-x-1" />
          </a>
        </div>
      </Container>
    </Section>
  )
}
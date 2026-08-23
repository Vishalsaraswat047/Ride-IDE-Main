'use client'

import { Cpu, Database, Zap, Shield, Globe, Layers, Network, HardDrive, Code2, Terminal, Zap as ZapIcon, Brain } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Section, Container } from '@/components/layout/Section'
import { cn } from '@/lib/utils'

const layers = [
  {
    name: 'Agent Runtime',
    description: 'Lightweight TypeScript runtime with built-in state management, tool calling, and error recovery',
    icon: Cpu,
    color: 'from-accent to-emerald-500',
    details: ['V8 isolates for security', 'Hot-reload development', 'Type-safe tool definitions', 'Automatic retries'],
  },
  {
    name: 'Memory Layer',
    description: 'Vector-backed semantic memory with hybrid search (vector + keyword + graph)',
    icon: Brain,
    color: 'from-violet-500 to-purple-500',
    details: ['Semantic + keyword search', 'Episodic + semantic memory', 'Automatic summarization', 'Temporal queries'],
  },
  {
    name: 'Tool Ecosystem',
    description: '50+ built-in tools + custom tool SDK. HTTP, databases, browsers, APIs, and custom runtimes.',
    icon: Terminal,
    color: 'from-amber-500 to-orange-500',
    details: ['HTTP/GraphQL clients', 'Database connectors', 'Browser automation', 'Custom tool SDK'],
  },
  {
    name: 'Orchestration Engine',
    description: 'DAG-based workflow engine with parallel execution, conditional branching, and human-in-the-loop.',
    icon: Layers,
    color: 'from-blue-500 to-cyan-500',
    details: ['Parallel execution', 'Conditional branching', 'Human approval gates', 'Compensation transactions'],
  },
  {
    name: 'Observability Stack',
    description: 'OpenTelemetry-native tracing, metrics, and logging. Custom dashboards and alerting.',
    icon: BarChart3,
    color: 'from-rose-500 to-pink-500',
    details: ['Distributed tracing', 'Cost tracking', 'Custom dashboards', 'Real-time alerts'],
  },
  {
    name: 'Security & Compliance',
    description: 'Zero-trust architecture with encryption, RBAC, audit logs, and compliance certifications.',
    icon: Shield,
    color: 'from-emerald-500 to-teal-500',
    details: ['SOC 2 Type II', 'End-to-end encryption', 'RBAC + ABAC', 'Audit logging'],
  },
]

const stats = [
  { value: '<100ms', label: 'Cold Start Latency' },
  { value: '99.99%', label: 'Uptime SLA' },
  { value: '35+', label: 'Global Regions' },
  { value: '50+', label: 'Built-in Tools' },
  { value: '10K+', label: 'Concurrent Agents' },
  { value: 'SOC 2', label: 'Certified' },
]

export function Architecture() {
  return (
    <Section id="architecture" className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-accent/5 via-transparent to-transparent" />
      <Container>
        <div className="mx-auto max-w-3xl text-center mb-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-violet-100 px-4 py-1.5 text-sm font-medium text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 mb-4">
            System Architecture
          </span>
          <h2 className="font-display font-bold tracking-tight text-3xl md:text-4xl lg:text-5xl text-ink mb-4">
            Engineered for
            <br />
            <span className="text-gradient">Reliability at Scale</span>
          </h2>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            Six-layer architecture designed from the ground up for autonomous agent workloads. Each layer is independently scalable and observable.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
          {layers.map((layer, index) => (
            <Card
              key={layer.name}
              variant="elevated"
              padding="lg"
              className={cn(
                'group relative overflow-hidden transition-all duration-500 hover:shadow-xl hover:-translate-y-1',
                'animate-slide-up'
              )}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-5 transition-opacity duration-500" style={{ background: `linear-gradient(135deg, ${layer.color})` }} />
                <div className="relative z-10">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-gradient-to-br text-white" style={{ background: layer.gradient }}>
                      <layer.icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display font-semibold text-xl text-ink">{layer.name}</h3>
                      <p className="text-sm text-ink-muted">{layer.description}</p>
                    </div>
                  </div>
                  <ul className="mt-6 space-y-2" role="list">
                    {layer.details.map((detail, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-ink-muted">
                        <span className="h-1.5 w-1.5 rounded-full bg-accent flex-shrink-0" />
                        {detail}
                      </li>
                    ))}
                  </ul>
                  <button className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-hover transition-colors group">
                    View specs
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 mb-16">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className="text-center p-6 rounded-2xl bg-surface/50 border border-border animate-slide-up"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="font-display font-bold text-4xl md:text-5xl lg:text-6xl text-ink mb-2">{stat.value}</div>
              <div className="text-ink-muted font-medium">{stat.label}</div>
            </div>
          ))}
        </div>

        <div className="relative rounded-3xl bg-gradient-to-br from-accent/10 to-violet-100/50 dark:from-accent/10 dark:to-violet-900/20 p-8 md:p-12 border border-accent/20">
          <div className="mx-auto max-w-3xl text-center">
            <h3 className="font-display font-bold text-3xl md:text-4xl text-ink mb-4">
              Ready to architect your AI workflow?
            </h3>
            <p className="text-lg text-ink-muted mb-8 max-w-xl mx-auto">
              Start with our reference architecture or customize every layer. Full TypeScript SDK, Terraform modules, and Helm charts included.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a href="#" className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-8 py-3.5 rounded-xl font-semibold hover:bg-primary-hover transition-all group">
                View Architecture Docs
                <ArrowUpRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </a>
              <a href="#" className="inline-flex items-center gap-2 border-2 border-border px-8 py-3.5 rounded-xl font-semibold hover:bg-surface hover:border-border-strong transition-all">
                Download Terraform Modules
              </a>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  )
}
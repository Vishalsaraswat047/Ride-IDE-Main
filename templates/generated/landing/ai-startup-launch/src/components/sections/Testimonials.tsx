'use client'

import { useState, useCallback } from 'react'
import { ChevronLeft, ChevronRight, Star, Quote, Linkedin, Twitter, Github } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Section, Container } from '@/components/layout/Section'
import { cn } from '@/lib/utils'

const testimonials = [
  {
    quote: "NeuraFlow completely changed how we deploy AI. What used to take our team 3 months now takes 3 days. The agent runtime handles all the infrastructure complexity so we can focus on product.",
    author: "Sarah Chen",
    role: "VP of Engineering",
    company: "Vertex AI",
    avatar: "SC",
    metrics: { agents: 247, uptime: "99.99%", latency: "47ms" },
  },
  {
    quote: "The observability alone is worth it. We can see exactly what every agent is doing in real-time, trace costs down to the token, and debug issues before customers notice. It's observability done right.",
    author: "Marcus Rodriguez",
    role: "CTO",
    company: "Neura Labs",
    avatar: "MR",
    metrics: { agents: 89, uptime: "99.99%", latency: "32ms" },
  },
  {
    quote: "Deploying to 12 regions used to be a nightmare. With NeuraFlow, we push to main and it's live globally in minutes. The Git-native workflow is exactly what modern AI teams need.",
    author: "Priya Patel",
    role: "Platform Lead",
    company: "Orbit Systems",
    avatar: "PP",
    metrics: { agents: 156, uptime: "99.99%", latency: "28ms" },
  },
  {
    quote: "The security model is unmatched. SOC 2 Type II, end-to-end encryption, and granular RBAC meant we could pass our enterprise security review in weeks instead of months. It just works.",
    author: "James Okonkwo",
    role: "Security Architect",
    company: "Quantum Systems",
    avatar: "JO",
    metrics: { agents: 43, uptime: "99.99%", latency: "41ms" },
  },
  {
    quote: "We migrated from a custom agent framework to NeuraFlow and reduced our infrastructure costs by 67% while improving reliability. The Git-native deployments alone saved our team 20 hours/week.",
    author: "Lisa Thompson",
    role: "Engineering Manager",
    company: "Acme Corp",
    avatar: "LT",
    metrics: { agents: 312, uptime: "99.99%", latency: "35ms" },
  },
  {
    quote: "The memory layer is a game-changer. Our agents now maintain context across weeks of conversations, and the semantic search means they actually remember what matters. It's like giving agents a real brain.",
    author: "David Kim",
    role: "AI Research Lead",
    company: "Neura Labs",
    avatar: "DK",
    metrics: { agents: 67, uptime: "99.99%", latency: "29ms" },
  },
]

export function Testimonials() {
  const [currentIndex, setCurrentIndex] = useState(0)
  const itemsPerView = 3

  const next = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % testimonials.length)
  }, [])

  const prev = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + testimonials.length) % testimonials.length)
  }, [])

  const getVisibleTestimonials = () => {
    const visible = []
    for (let i = 0; i < itemsPerView; i++) {
      const idx = (currentIndex + i) % testimonials.length
      visible.push(testimonials[idx])
    }
    return visible
  }

  return (
    <Section id="testimonials" className="bg-surface/50">
      <Container>
        <div className="mx-auto max-w-3xl text-center mb-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-rose-100 px-4 py-1.5 text-sm font-medium text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 mb-4">
            Trusted by Innovators
          </span>
          <h2 className="font-display font-bold tracking-tight text-3xl md:text-4xl lg:text-5xl text-ink mb-4">
            Loved by Teams Building
            <br />
            <span className="text-gradient-accent">the Future of AI</span>
          </h2>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            From startups to enterprises, teams trust NeuraFlow to power their most critical AI workloads.
          </p>
        </div>

        <div className="relative">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.slice(0, 3).map((testimonial, index) => (
              <Card
                key={testimonial.author}
                variant="elevated"
                padding="lg"
                className={cn(
                  'relative transition-all duration-500 hover:shadow-xl hover:-translate-y-1',
                  'animate-slide-up'
                )}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" aria-hidden="true" />
                  ))}
                </div>
                <Quote className="h-8 w-8 text-accent/20 mb-4" aria-hidden="true" />
                <blockquote className="text-lg text-ink leading-relaxed mb-6">
                  "{testimonial.quote}"
                </blockquote>
                <div className="flex items-center gap-3 border-t border-border pt-4">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-accent to-emerald-500 flex items-center justify-center font-semibold text-white text-sm">
                    {testimonial.avatar}
                  </div>
                  <div>
                    <div className="font-semibold text-ink">{testimonial.author}</div>
                    <div className="text-sm text-ink-muted">{testimonial.role}, {testimonial.company}</div>
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-3 gap-4 pt-6 border-t border-border">
                  <div className="text-center">
                    <div className="font-display font-bold text-2xl text-ink">{testimonial.metrics.agents}</div>
                    <div className="text-xs text-ink-muted">Active Agents</div>
                  </div>
                  <div className="text-center border-x border-border">
                    <div className="font-display font-bold text-2xl text-ink">{testimonial.metrics.uptime}</div>
                    <div className="text-xs text-ink-muted">Uptime</div>
                  </div>
                  <div className="text-center">
                    <div className="font-display font-bold text-2xl text-ink">{testimonial.metrics.latency}</div>
                    <div className="text-xs text-ink-muted">Avg Latency</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-10 flex items-center justify-center gap-4">
            <button
              className="p-3 rounded-full bg-surface border border-border hover:bg-surface-elevated transition-colors"
              aria-label="Previous testimonial"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <div className="flex gap-2" role="tablist" aria-label="Testimonial navigation">
              {testimonials.map((_, index) => (
                <button
                  key={index}
                  className={`w-2.5 h-2.5 rounded-full transition-all ${
                    index === 0 ? 'bg-accent w-8' : 'bg-border hover:bg-border-strong'
                  }`}
                  role="tab"
                  aria-label={`Testimonial ${index + 1}`}
                  aria-selected={index === 0}
                />
              ))}
            </div>
            <button
              className="p-3 rounded-full bg-surface border border-border hover:bg-surface-elevated transition-colors"
              aria-label="Next testimonial"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>

        <div className="mt-16">
          <h3 className="font-display font-bold text-2xl md:text-3xl text-center text-ink mb-8">
            Join 2,000+ teams building with NeuraFlow
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold">
                VC
              </div>
              <span className="text-ink-muted">Vertex AI</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center text-white font-bold">
                NL
              </div>
              <span className="text-ink-muted">Neura Labs</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-orange-700 flex items-center justify-center text-white font-bold">
                OS
              </div>
              <span className="text-ink-muted">Orbit Systems</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-white font-bold">
                QS
              </div>
              <span className="text-ink-muted">Quantum Systems</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center text-white font-bold">
                AC
              </div>
              <span className="text-ink-muted">Acme Corp</span>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  )
}
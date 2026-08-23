'use client'

import { ArrowRight, Zap, Shield, Database, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Section, Container } from '@/components/layout/Section'

export function CTA() {
  return (
    <Section id="cta" className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-accent/10 via-transparent to-transparent" />
      <Container>
        <div className="relative rounded-3xl bg-gradient-to-br from-primary via-primary/80 to-primary/60 p-8 md:p-12 lg:p-16 text-center overflow-hidden">
          <div className="absolute inset-0 -z-10 overflow-hidden">
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl animate-pulse-glow" />
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: '1s' }} />
          </div>

          <div className="relative z-10 mx-auto max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white/80 mb-6">
              <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
              Ready to build the future?
            </span>

            <h2 className="font-display font-bold tracking-tight text-4xl md:text-5xl lg:text-6xl text-white mb-6">
              Start Building Autonomous
              <br />
              <span className="text-accent">AI Workflows Today</span>
            </h2>

            <p className="text-lg md:text-xl text-white/80 mb-10 max-w-2xl mx-auto leading-relaxed">
              Join 2,000+ teams deploying intelligent agents at scale. Free tier forever. No credit card required. Deploy in minutes.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="xl" variant="secondary" iconPosition="right" className="group bg-white text-primary hover:bg-white/90 shadow-xl hover:shadow-2xl">
                Start Free Trial
                <ArrowRight className="h-6 w-6 transition-transform group-hover:translate-x-1" />
              </Button>
              <Button size="xl" variant="outline" className="border-white/30 text-white hover:bg-white/10 group">
                View Documentation
                <ArrowRight className="h-6 w-6 transition-transform group-hover:translate-x-1" />
              </Button>
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-center gap-8 text-white/70">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-accent" />
                <span>No credit card required</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-accent" />
                <span>14-day free trial</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-accent" />
                <span>Cancel anytime</span>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { icon: Zap, label: '<100ms Cold Starts', value: '<100ms' },
                { icon: Shield, label: 'Enterprise Security', value: 'SOC 2' },
                { icon: Database, label: 'Global Deployment', value: '35+ Regions' },
                { icon: Database, label: 'Uptime Guarantee', value: '99.99%' },
              ].map((stat, index) => (
                <div key={stat.label} className="text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <stat.icon className="h-6 w-6 text-accent" />
                    <span className="font-display font-bold text-2xl text-white">{stat.value}</span>
                  </div>
                  <p className="text-white/70 text-sm">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </Section>
  )
}
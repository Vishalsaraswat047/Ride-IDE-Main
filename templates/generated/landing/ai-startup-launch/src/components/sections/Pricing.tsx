'use client'

import { useState } from 'react'
import { Check, X, Zap, Shield, Database, Globe, Lock, Users, Cpu, Brain, Globe as GlobeIcon, HelpCircle, ArrowRight, CheckCircle, XCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Section, Container } from '@/components/layout/Section'
import { cn } from '@/lib/utils'
import { PricingTier } from '@/lib/types'

const tiers: PricingTier[] = [
  {
    name: 'Developer',
    description: 'Perfect for individuals and side projects',
    price: 0,
    interval: 'month',
    features: [
      'Up to 5 concurrent agents',
      '1,000 agent runs/month',
      'Basic memory (7-day retention)',
      'Community support',
      'Public GitHub repos only',
      'Standard cold starts',
      'Basic observability',
      'Community Discord access',
    ],
    cta: 'Start Free',
    ctaVariant: 'outline',
  },
  {
    name: 'Team',
    description: 'For growing teams building production AI',
    price: 99,
    interval: 'month',
    features: [
      'Up to 25 concurrent agents',
      '100,000 agent runs/month',
      'Extended memory (90-day retention)',
      'Priority email support',
      'Private repos & organizations',
      'Sub-100ms cold starts',
      'Full observability stack',
      'Custom domains',
      'SSO (SAML/OIDC)',
      'Audit logs',
      'Custom domains & SSL',
    ],
    highlighted: true,
    cta: 'Start Free Trial',
    ctaVariant: 'primary',
  },
  {
    name: 'Enterprise',
    description: 'For organizations with advanced requirements',
    price: 499,
    interval: 'month',
    features: [
      'Unlimited concurrent agents',
      'Unlimited agent runs',
      'Unlimited memory retention',
      '24/7 dedicated support + Slack',
      'On-premise / VPC deployment',
      'Custom SLA (99.99%+)',
      'Advanced compliance (HIPAA, FedRAMP)',
      'Dedicated infrastructure options',
      'Custom model deployment',
      'White-glove onboarding',
      'Custom contract & billing',
      'SOC 2 Type II + HIPAA',
    ],
    cta: 'Contact Sales',
    ctaVariant: 'secondary',
  },
]

const featureComparison = [
  { feature: 'Concurrent Agents', developer: '5', team: '25', enterprise: 'Unlimited' },
  { feature: 'Monthly Agent Runs', developer: '1,000', team: '100,000', enterprise: 'Unlimited' },
  { feature: 'Memory Retention', developer: '7 days', team: '90 days', enterprise: 'Unlimited' },
  { feature: 'Cold Start Latency', developer: 'Standard', team: '<100ms', enterprise: '<50ms (dedicated)' },
  { feature: 'Support', developer: 'Community', team: 'Priority Email', enterprise: '24/7 Dedicated + Slack' },
  { feature: 'SSO / RBAC', developer: '✗', team: '✓', enterprise: 'Advanced (ABAC)' },
  { feature: 'Audit Logs', developer: '✗', team: '✓', enterprise: 'Advanced + SIEM' },
  { feature: 'Custom Domains', developer: '✗', team: '✓', enterprise: '✓ + Custom SSL' },
  { feature: 'Deployment Regions', developer: '3', team: '35+', enterprise: 'All + On-premise' },
  { feature: 'Data Residency', developer: '✗', developer: '✗', team: '✓', enterprise: 'Full Control' },
  { feature: 'SLA', developer: 'Best Effort', team: '99.9%', enterprise: '99.99% + Custom' },
  { feature: 'Compliance', developer: '✗', team: 'SOC 2', enterprise: 'SOC 2, HIPAA, FedRAMP' },
  { feature: 'Support Channel', developer: 'Discord', team: 'Email + Discord', enterprise: 'Dedicated Slack + Phone' },
  { feature: 'Onboarding', developer: 'Self-serve', team: 'Guided', enterprise: 'White-glove + Training' },
]

export function Pricing() {
  const [billingCycle, setBillingCycle] = useState<'month' | 'year'>('month')

  const getPrice = (tier: typeof tiers[0]) => {
    if (tier.price === 0) return '$0'
    const annualPrice = tier.price * 12 * 0.8 // 20% discount
    return billingCycle === 'year' ? `$${Math.round(annualPrice)}/yr` : `$${tier.price}/mo`
  }

  return (
    <Section id="pricing" className="bg-surface/50">
      <Container>
        <div className="mx-auto max-w-3xl text-center mb-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 mb-4">
            Simple, Transparent Pricing
          </span>
          <h2 className="font-display font-bold tracking-tight text-3xl md:text-4xl lg:text-5xl text-ink mb-4">
            Choose the Right Plan
            <br />
            for Your AI Journey
          </h2>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            Start free, scale seamlessly. All plans include our core agent runtime, memory layer, and tool ecosystem.
          </p>

          <div className="mt-8 flex items-center justify-center gap-4">
            <span className={cn('text-sm font-medium', billingCycle === 'month' ? 'text-ink' : 'text-ink-muted')}>
              Monthly
            </span>
            <button
              onClick={() => setBillingCycle(billingCycle === 'month' ? 'year' : 'month')}
              className={cn(
                'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                billingCycle === 'year' ? 'bg-accent' : 'bg-border'
              )}
              aria-label={billingCycle === 'month' ? 'Switch to yearly billing' : 'Switch to monthly billing'}
            >
              <span
                className={cn(
                  'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
                  billingCycle === 'year' ? 'translate-x-6' : 'translate-x-0'
                )}
              />
            </button>
            <span className={cn('text-sm font-medium', billingCycle === 'year' ? 'text-ink' : 'text-ink-muted')}>
              Yearly
            </span>
            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Save 20%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {tiers.map((tier, index) => (
            <Card
              key={tier.name}
              variant={tier.highlighted ? 'elevated' : 'outlined'}
              padding="lg"
              className={cn(
                'relative flex flex-col transition-all duration-500',
                tier.highlighted && 'ring-2 ring-accent shadow-xl scale-[1.02] z-10',
                'animate-slide-up'
              )}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              {tier.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-foreground/30" />
                    Most Popular
                  </span>
                </div>
              )}

              <div className="mb-6">
                <h3 className="font-display font-semibold text-xl text-ink mb-1">{tier.name}</h3>
                <p className="text-ink-muted text-sm">{tier.description}</p>
              </div>

              <div className="mb-6">
                <div className="flex items-baseline gap-1">
                  <span className="font-display font-bold text-5xl lg:text-6xl text-ink">
                    {getPrice(tier).startsWith('$0') ? '$0' : getPrice(tier).replace(/(\$\d+)/, '$1')}
                  </span>
                  {tier.price > 0 && (
                    <span className="text-ink-muted self-end mb-1">
                      {billingCycle === 'month' ? '/mo' : '/yr'}
                    </span>
                  )}
                </div>
                {billingCycle === 'year' && tier.price > 0 && (
                  <p className="text-sm text-accent mt-1">Billed yearly • Save 20%</p>
                )}
              </div>

              <Button
                variant={tier.ctaVariant}
                size="lg"
                className="w-full mb-8"
                iconPosition="right"
              >
                {tier.cta}
                {tier.ctaVariant !== 'secondary' && <ArrowRight className="h-5 w-5" />}
              </Button>

              <ul className="space-y-3 mb-8 flex-1" role="list">
                {tier.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-ink-muted">
                    <CheckCircle className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {tier.name === 'Enterprise' && (
                <div className="pt-6 border-t border-border">
                  <p className="text-sm text-ink-muted mb-4">
                    Includes everything in Team, plus:
                  </p>
                  <ul className="space-y-2 text-sm text-ink-muted" role="list">
                    {[
                      'Custom model deployment (your fine-tunes)',
                      'Dedicated infrastructure in your VPC',
                      'SOC 2 Type II + HIPAA + FedRAMP ready',
                      'Custom contract terms & volume discounts',
                      'Dedicated solutions architect',
                      'White-glove migration & training',
                    ].map((item, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-ink-muted">
                        <Check className="h-4 w-4 text-accent flex-shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          ))}
        </div>

        <div className="mt-16">
          <h3 className="font-display font-bold text-2xl md:text-3xl text-center text-ink mb-8">
            Detailed Feature Comparison
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" role="table">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 font-semibold text-ink">Feature</th>
                  <th className="text-center py-3 px-4 font-semibold text-ink">Developer</th>
                  <th className="text-center py-3 px-4 font-semibold text-ink">Team</th>
                  <th className="text-center py-3 px-4 font-semibold text-ink">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {featureComparison.map((row, index) => (
                  <tr key={row.feature} className={index % 2 === 0 ? 'bg-surface/50' : ''}>
                    <td className="py-3 px-4 font-medium text-ink">{row.feature}</td>
                    <td className="text-center py-3 px-4 text-ink-muted">{row.developer}</td>
                    <td className="text-center py-3 px-4 font-medium text-ink">{row.team}</td>
                    <td className="text-center py-3 px-4 font-medium text-accent">{row.enterprise}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-16 rounded-3xl bg-gradient-to-br from-accent/10 to-violet-100/50 dark:from-accent/10 dark:to-violet-900/20 p-8 md:p-12 border border-accent/20 text-center">
          <h3 className="font-display font-bold text-3xl md:text-4xl text-ink mb-4">
            Still have questions?
          </h3>
          <p className="text-lg text-ink-muted mb-8 max-w-xl mx-auto">
            Our team is here to help you find the perfect plan. Schedule a call or start a free trial today.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" iconPosition="right">
              Start Free Trial
              <ArrowRight className="h-5 w-5" />
            </Button>
            <Button variant="outline" size="lg">
              Schedule a Demo
            </Button>
          </div>
        </div>
      </Container>
    </Section>
  )
}
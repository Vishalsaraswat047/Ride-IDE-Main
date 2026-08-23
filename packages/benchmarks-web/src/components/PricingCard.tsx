import React from "react";
import { Check, X, Sparkles, Crown, Shield, Users, Globe, MousePointer } from "lucide-react";

interface PricingCardProps {
  tier: "basic" | "student" | "developer" | "team" | "enterprise";
  name: string;
  price: number;
  currency?: string;
  period: string;
  description: string;
  frodge: { prompts: number; unlimited: boolean; features: string[] };
  ryzen: { trialDays: number; unlimited: boolean; advanced: boolean; features: string[] };
  features: string[];
  popular?: boolean;
  onSelect: (tier: string) => void;
}

export function PricingCard({ 
  tier, 
  name, 
  price, 
  currency = "USD", 
  period, 
  description, 
  frodge, 
  ryzen, 
  features, 
  popular, 
  onSelect 
}: PricingCardProps) {
  const isPopular = popular || tier === "developer";
  const priceDisplay = price === 0 ? "Free" : `${currency}${price}`;
  const periodText = price === 0 ? "" : `/${period}`;

  return (
    <div className={`relative rounded-2xl border-2 p-8 transition-all duration-300 ${
      isPopular 
        ? "border-purple-500 bg-purple-50 shadow-xl ring-2 ring-purple-500" 
        : "border-gray-200 bg-white hover:border-purple-300 hover:shadow-lg transition-all"
    }`}>
      {isPopular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="bg-purple-600 text-white text-xs font-bold px-3 py-1 rounded-full">
            Most Popular
          </span>
        </div>
      )}

      <div className="mb-6">
        <div className="flex items-baseline gap-1 mb-2">
          <span className="text-4xl font-bold text-gray-900">{price === 0 ? "Free" : `$${price}`}</span>
          <span className="text-gray-500">{periodText}</span>
        </div>
        <p className="text-gray-600 text-sm">{description}</p>
      </div>

      <div className="space-y-4 mb-6">
        <div>
          <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l4 4m0 0l4-4m-4 4l4 4" />
              </svg>
            </span>
            FROGDE
          </h4>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-green-500" />
              <span>{frodge.unlimited ? "Unlimited prompts" : `${frodge.prompts} prompts/month`}</span>
            </li>
            {frodge.features.map((feature, i) => (
              <li key={i} className="flex items-center gap-2">
                <Check className="w-4 h-4 text-green-500" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
              <MousePointer className="w-4 h-4" />
            </span>
            RYZEN
          </h4>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-green-500" />
              <span>{ryzen.unlimited ? "Unlimited access" : `${ryzen.trialDays} day trial`}</span>
            </li>
            {ryzen.advanced && (
              <li className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-yellow-500" />
                <span>Advanced features enabled</span>
              </li>
            )}
            {ryzen.features.map((feature, i) => (
              <li key={i} className="flex items-center gap-2">
                <Check className="w-4 h-4 text-green-500" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-gray-200 pt-6 mb-6">
        <h4 className="font-semibold text-gray-900 mb-3">Additional Features</h4>
        <ul className="space-y-2">
          {features.map((feature, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
              <Check className="w-4 h-4 text-green-500" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        onClick={() => window.location.href = `/pricing?select=${tier}`}
        className={`w-full py-3 rounded-xl font-medium transition-all ${
          tier === "developer" || tier === "team" || tier === "enterprise"
            ? "bg-purple-600 text-white hover:bg-purple-700"
            : "bg-gray-100 text-gray-900 hover:bg-gray-200"
        }`}
      >
        {price === 0 ? "Get Started Free" : `Get Started - ${price === 0 ? "Free" : `$${price}/${period}`}`}
      </button>

      <div className="mt-4 text-center text-sm text-gray-500">
        <p>No credit card required · Cancel anytime · 30-day money-back guarantee</p>
      </div>
    </div>
  );
}

export function PricingPage() {
  const tiers = [
    {
      tier: "basic",
      name: "Basic",
      price: 0,
      period: "month",
      description: "Perfect for trying out RIDE",
      frodge: { prompts: 20, unlimited: false, features: ["Basic coding assistance", "Code completion", "Basic debugging"] },
      ryzen: { trialDays: 7, unlimited: false, advanced: false, features: ["Basic browser automation", "Web research"] },
      features: ["Community support", "Basic documentation"],
    },
    {
      tier: "student",
      name: "Student",
      price: 0,
      period: "month",
      description: "Free for verified students",
      frodge: { prompts: -1, unlimited: true, features: ["Unlimited coding", "Debugging", "Testing", "Refactoring"] },
      ryzen: { trialDays: 7, unlimited: false, advanced: false, features: ["Basic browser automation", "Web research"] },
      features: ["Educational resources", "Student community", "GitHub Student Pack integration"],
    },
    {
      tier: "developer",
      name: "Developer",
      price: 29,
      period: "month",
      description: "For professional developers",
      frodge: { prompts: -1, unlimited: true, features: ["Unlimited coding", "Debugging", "Testing", "Refactoring", "Architecture", "Deployment"] },
      ryzen: { trialDays: -1, unlimited: true, advanced: true, features: ["Full browser automation", "Web research", "Computer use", "Error recovery", "Long-horizon tasks"] },
      features: ["Priority support", "Advanced RYZEN features", "API access", "Custom workflows"],
      popular: true,
    },
    {
      tier: "team",
      name: "Team",
      price: 99,
      period: "month",
      description: "For development teams",
      frodge: { prompts: -1, unlimited: true, features: ["Everything in Developer", "Team collaboration", "Shared contexts", "Admin controls"] },
      ryzen: { trialDays: -1, unlimited: true, advanced: true, features: ["Everything in Developer", "Team workflows", "Shared automation"] },
      features: ["Team collaboration", "Shared contexts", "Admin controls", "Analytics", "SSO"],
    },
    {
      tier: "enterprise",
      name: "Enterprise",
      price: 299,
      period: "month",
      description: "For large organizations",
      frodge: { prompts: -1, unlimited: true, features: ["Everything in Team", "Custom models", "On-premise", "SLA", "Dedicated support"] },
      ryzen: { trialDays: -1, unlimited: true, advanced: true, features: ["Everything in Team", "Custom integrations", "SLA", "Dedicated support"] },
      features: ["Custom models", "On-premise deployment", "SLA", "Dedicated support", "Compliance"],
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7v7L4 14v-7l9 9 9-9-9-9-9 9V3z" />
              </svg>
              <span className="text-xl font-bold text-gray-900">RIDE</span>
            </div>
            <nav className="hidden md:flex items-center gap-6">
              <a href="/benchmarks" className="text-gray-600 hover:text-purple-600">Benchmarks</a>
              <a href="#" className="text-gray-600 hover:text-purple-600">Features</a>
              <a href="#" className="text-gray-600 hover:text-purple-600">Docs</a>
              <a href="#" className="text-gray-600 hover:text-purple-600">Community</a>
            </nav>
          </div>
        </div>
      </header>

      <main className="min-h-screen bg-gray-50">
        <section className="py-20 bg-gradient-to-b from-purple-50 to-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
            <h1 className="text-5xl font-bold text-gray-900 mb-6">
              Simple, Transparent Pricing
            </h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto mb-12">
              Choose the plan that's right for you. All plans include access to FROGDE and RYZEN benchmarks.
              No hidden fees. Cancel anytime.
            </p>
            
            <div className="flex justify-center gap-4 mb-12">
              <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium">Monthly</button>
              <button className="px-4 py-2 bg-purple-600 text-white rounded-lg font-medium">Yearly (Save 20%)</button>
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
              {[
                { tier: "basic" as const, name: "Basic", price: 0, period: "month", description: "Perfect for trying out RIDE", frodge: { prompts: 20, unlimited: false, features: ["Basic coding", "Code completion", "Basic debugging"] }, ryzen: { trialDays: 7, unlimited: false, advanced: false, features: ["Basic browser automation", "Web research"] }, features: ["Community support", "Basic docs"], popular: false },
                { tier: "student" as const, name: "Student", price: 0, period: "month", description: "Free for verified students", frodge: { prompts: -1, unlimited: true, features: ["Unlimited coding", "Debugging", "Testing", "Refactoring"] }, ryzen: { trialDays: 7, unlimited: false, advanced: false, features: ["Basic browser automation", "Web research"] }, features: ["Educational resources", "Student community", "GitHub Student Pack"], popular: false },
                { tier: "developer" as const, name: "Developer", price: 29, period: "month", description: "For professional developers", frodge: { prompts: -1, unlimited: true, features: ["Unlimited coding", "Debugging", "Testing", "Refactoring", "Architecture", "Deployment"] }, ryzen: { trialDays: -1, unlimited: true, advanced: true, features: ["Full browser automation", "Web research", "Computer use", "Error recovery", "Long-horizon tasks"] }, features: ["Priority support", "Advanced RYZEN", "API access", "Custom workflows"], popular: true },
                { tier: "team" as const, name: "Team", price: 99, period: "month", description: "For development teams", frodge: { prompts: -1, unlimited: true, features: ["Everything in Developer", "Team collaboration", "Shared contexts", "Admin controls"] }, ryzen: { trialDays: -1, unlimited: true, advanced: true, features: ["Everything in Developer", "Team workflows", "Shared automation"] }, features: ["Team collaboration", "Shared contexts", "Admin controls", "Analytics", "SSO"], popular: false },
                { tier: "enterprise" as const, name: "Enterprise", price: 299, period: "month", description: "For large organizations", frodge: { prompts: -1, unlimited: true, features: ["Everything in Team", "Custom models", "On-premise", "SLA", "Dedicated support"] }, ryzen: { trialDays: -1, unlimited: true, advanced: true, features: ["Everything in Team", "Custom integrations", "SLA", "Dedicated support"] }, features: ["Custom models", "On-premise", "SLA", "Dedicated support", "Compliance"], popular: false }
              ].map(tier => (
                <PricingCard 
                  key={tier.tier} 
                  {...tier} 
                  onSelect={(tier) => console.log(tier)} 
                />
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Feature Comparison</h2>
              <p className="text-gray-600 max-w-2xl mx-auto">Compare what's included in each plan</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px]">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left p-4 font-medium text-gray-500">Feature</th>
                    <th className="text-center p-4 font-medium text-gray-500">Basic</th>
                    <th className="text-center p-4 font-medium text-gray-500">Student</th>
                    <th className="text-center p-4 font-medium text-gray-500">Developer</th>
                    <th className="text-center p-4 font-medium text-gray-500 bg-purple-50">Team</th>
                    <th className="text-center p-4 font-medium text-gray-500">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[
                    { feature: "FROGDE Prompts", basic: "20/month", student: "Unlimited", developer: "Unlimited", team: "Unlimited", enterprise: "Unlimited" },
                    { feature: "FROGDE Features", basic: "Basic", student: "Full", developer: "Full", team: "Full + Team", enterprise: "Full + Custom" },
                    { feature: "RYZEN Access", basic: "7-day trial", student: "7-day trial", developer: "Unlimited", team: "Unlimited", enterprise: "Unlimited" },
                    { feature: "RYZEN Advanced", basic: "✗", student: "✗", developer: "✓", team: "✓", enterprise: "✓" },
                    { feature: "Priority Support", basic: "✗", student: "✗", developer: "✓", team: "✓", enterprise: "✓ (SLA)" },
                    { feature: "Team Features", basic: "✗", student: "✗", developer: "✗", team: "✓", enterprise: "✓" },
                    { feature: "Custom Models", basic: "✗", student: "✗", developer: "✗", team: "✗", enterprise: "✓" },
                    { feature: "On-Premise", basic: "✗", student: "✗", developer: "✗", team: "✗", enterprise: "✓" },
                    { feature: "SLA", basic: "✗", student: "✗", developer: "✗", team: "✗", enterprise: "✓" },
                    { feature: "API Access", basic: "✗", student: "✗", developer: "✓", team: "✓", enterprise: "✓" },
                    { feature: "SSO/SAML", basic: "✗", student: "✗", developer: "✗", team: "✓", enterprise: "✓" },
                    { feature: "Analytics", basic: "Basic", student: "Basic", developer: "Advanced", team: "Team", enterprise: "Enterprise" },
                  ].map((row, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-gray-50" : "bg-white"}>
                      <td className="p-4 font-medium text-gray-900">{row.feature}</td>
                      <td className="text-center p-4 text-gray-600">{row.basic}</td>
                      <td className="text-center p-4 text-gray-600">{row.student}</td>
                      <td className="text-center p-4 text-gray-600">{row.developer}</td>
                      <td className="text-center p-4 text-purple-600 font-medium bg-purple-50">{row.team}</td>
                      <td className="text-center p-4 text-gray-600">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Frequently Asked Questions</h2>
            <p className="text-gray-600 max-w-2xl mx-auto mb-12">Everything you need to know about our pricing</p>
            
            <div className="max-w-3xl mx-auto space-y-4 text-left">
              {[
                { q: "Can I switch plans later?", a: "Yes, you can upgrade or downgrade at any time. Changes take effect immediately, and we'll prorate the difference." },
                { q: "What payment methods do you accept?", a: "We accept all major credit cards, PayPal, and wire transfers for annual enterprise plans." },
                { q: "Is there a free trial?", a: "Yes! Basic and Student plans are free forever. Developer and Team plans have a 14-day free trial. Enterprise includes a 30-day pilot." },
                { q: "Can I cancel anytime?", a: "Yes, you can cancel at any time. You'll continue to have access until the end of your billing period." },
                { q: "Do you offer discounts for non-profits?", a: "Yes! We offer 50% off for qualified non-profits and educational institutions. Contact sales for details." },
                { q: "What's the difference between FROGDE and RYZEN?", a: "FROGDE is the AI software engineer that writes, debugs, and tests code. RYZEN is the computer agent that operates browsers, applications, and the OS to accomplish goals." }
              ].map((faq, i) => (
                <details key={i} className="group bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <summary className="flex items-center justify-between p-5 cursor-pointer list-none">
                    <span className="font-medium text-gray-900">{faq.q}</span>
                    <span className="text-gray-400 group-open:rotate-180 transition-transform">▼</span>
                  </summary>
                  <div className="px-5 pb-5 text-gray-600">{faq.a}</div>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 bg-purple-600">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
            <h2 className="text-3xl font-bold mb-4">Ready to get started?</h2>
            <p className="text-purple-100 mb-8 max-w-2xl mx-auto">
              Join thousands of developers using RIDE to build better software faster.
            </p>
            <div className="flex justify-center gap-4">
              <a href="#" className="bg-white text-purple-600 px-8 py-3 rounded-lg font-medium hover:bg-purple-50 transition-colors">
                Start Free
              </a>
              <a href="#" className="bg-transparent border-2 border-white text-white px-8 py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors">
                Contact Sales
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-gray-900 text-gray-300 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
            <div>
              <svg className="w-8 h-8 text-purple-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7v7L4 14v-7l9 9 9-9-9-9-9 9V3z" />
              </svg>
              <p className="text-gray-400">RIDE - AI-native development environment</p>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-4">Product</h4>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">FROGDE</a></li>
                <li><a href="#" className="hover:text-white">RYZEN</a></li>
                <li><a href="#" className="hover:text-white">Benchmarks</a></li>
                <li><a href="#" className="hover:text-white">Pricing</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-4">Company</h4>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">About</a></li>
                <li><a href="#" className="hover:text-white">Blog</a></li>
                <li><a href="#" className="hover:text-white">Careers</a></li>
                <li><a href="#" className="hover:text-white">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-4">Legal</h4>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">Privacy</a></li>
                <li><a href="#" className="hover:text-white">Terms</a></li>
                <li><a href="#" className="hover:text-white">Security</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-8 text-center text-gray-500">
            <p>© 2024 RIDE. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
'use client'

import { Suspense, lazy } from 'react'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center bg-canvas">
    <div className="animate-spin rounded-full h-12 w-12 border-4 border-accent border-t-transparent" />
  </div>
)

const HeroSection = lazy(() => import('@/components/sections/Hero').then((m) => ({ default: m.Hero })))
const FeaturesSection = lazy(() => import('@/components/sections/Features').then((m) => ({ default: m.Features })))
const SecuritySection = lazy(() => import('@/components/sections/Security').then((m) => ({ default: m.Security })))
const ProductSection = lazy(() => import('@/components/sections/Product').then((m) => ({ default: m.Product })))
const TestimonialsSection = lazy(() => import('@/components/sections/Testimonials').then((m) => ({ default: m.Testimonials })))
const PricingSection = lazy(() => import('@/components/sections/Pricing').then((m) => ({ default: m.Pricing })))
const CTASection = lazy(() => import('@/components/sections/CTA').then((m) => ({ default: m.CTA })))

function App() {
  return (
    <div className="min-h-screen bg-canvas font-body antialiased">
      <Navbar />

      <main id="main-content" className="pt-16">
        <Suspense fallback={<Loading />}>
          <Hero />
        </Suspense>

        <Suspense fallback={<Loading />}>
          <FeaturesSection />
        </Suspense>

        <Suspense fallback={<Loading />}>
          <SecuritySection />
        </Suspense>

        <Suspense fallback={<Loading />}>
          <ProductSection />
        </Suspense>

        <Suspense fallback={<Loading />}>
          <TestimonialsSection />
        </Suspense>

        <Suspense fallback={<Loading />}>
          <PricingSection />
        </Suspense>

        <Suspense fallback={<Loading />}>
          <CTASection />
        </Suspense>
      </main>

      <Footer />
    </div>
  )
}

// Placeholder imports - will be created
const Hero = lazy(() => import('@/components/sections/Hero').then((m) => ({ default: m.Hero })))
const Features = lazy(() => import('@/components/sections/Features').then((m) => ({ default: m.Features })))
const Security = lazy(() => import('@/components/sections/Security').then((m) => ({ default: m.Security })))
const Product = lazy(() => import('@/components/sections/Product').then((m) => ({ default: m.Product })))
const Testimonials = lazy(() => import('@/components/sections/Testimonials').then((m) => ({ default: m.Testimonials })))
const Pricing = lazy(() => import('@/components/sections/Pricing').then((m) => ({ default: m.Pricing })))
const CTA = lazy(() => import('@/components/sections/CTA').then((m) => ({ default: m.CTA })))

export default App
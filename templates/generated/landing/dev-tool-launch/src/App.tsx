'use client'
import { Suspense, lazy } from 'react'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'

const Loading = () => (<div className="min-h-screen flex items-center justify-center bg-canvas"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />)

const HeroSection = lazy(() => import('@/components/sections/Hero').then(m => ({ default: m.Hero })))
const FeaturesSection = lazy(() => import('@/components/sections/Features').then(m => ({ default: m.Features })))
const PricingSection = lazy(() => import('@/components/sections/Pricing').then(m => ({ default: m.Pricing })))
const CTASection = lazy(() => import('@/components/sections/CTA').then(m => ({ default: m.CTA })))

function App() {
  return (
    <div className="min-h-screen bg-canvas font-body antialiased">
      <Navbar />
      <main id="main-content" className="pt-16">
        <Suspense fallback={<Loading />}> <HeroSection /> </Suspense>
        <Suspense fallback={<Loading />}> <FeaturesSection /> </Suspense>
        <Suspense fallback={<Loading />}> <PricingSection /> </Suspense>
        <Suspense fallback={<Loading />}> <CTASection /> </Suspense>
      </main>
      <Footer />
    </div>
  )
}
export default App
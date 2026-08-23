
import { FC } from "react";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { SectionLayout } from "./components/layout/Section";

export const App: FC = () => {
  return (
    <div class="min-h-screen">
      <Navbar />
      <SectionLayout>
        
---
title: "App Name"
subtitle: "Redefining how you experience [category]"
ctaText: "Download App"
ctaLink: "/download"
bgColor: "bg-gradient-to-b from-purple-500 to-pink-600 text-white"
---

<div class="bg-gradient-to-b from-purple-500 to-pink-600 text-white min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 from-indigo-500 to-violet-600">App Name</h1>
    <p class="text-2xl text-text-gray-600 mb-6 max-w-2xl mx-auto">Redefining how you experience [category]</p>
    <div class="space-x-4">
      <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">CTA</button>
      <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Learn More</button>
    </div>
  </div>
</div>


<div class="max-w-6xl mx-auto py-12">
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    
<div class="bg-bg-gray-50 rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
        <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">Beautiful Design</h3>
      <p class="text-text-gray-600">Pixel-perfect UI with smooth animations</p>
    </div>
  </div>
</div>,
<div class="bg-bg-gray-50 rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
        <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">Fast Performance</h3>
      <p class="text-text-gray-600">Optimized for instant loading and responsiveness</p>
    </div>
  </div>
</div>,
<div class="bg-bg-gray-50 rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
        <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">Secure Data</h3>
      <p class="text-text-gray-600">End-to-end encryption and privacy-first approach</p>
    </div>
  </div>
</div>
  </div>
</div>


<div class="bg-gray-50 rounded-3xl p-8 border border-text-gray-600">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-6 text-center">Download Now</h2>
  <p class="text-text-gray-600 text-lg leading-relaxed mb-8 text-center">Available on the App Store and Google Play</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Get It Now</button>
    <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg border border-from-blue-500 to-cyan-600 hover:bg-from-blue-500 to-cyan-600-100 transition-colors">Learn More</button>
  </div>
</div>


      </SectionLayout>
      <Footer />
    </div>
  );
};

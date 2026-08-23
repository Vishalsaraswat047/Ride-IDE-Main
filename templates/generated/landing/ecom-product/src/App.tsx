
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
title: "New Product Launch"
subtitle: "The future of shopping is here"
ctaText: "Shop Now"
ctaLink: "/products"
bgColor: "bg-gradient-to-b from-indigo-500 to-violet-600 text-white"
---

<div class="bg-gradient-to-b from-indigo-500 to-violet-600 text-white min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 from-indigo-500 to-violet-600">New Product Launch</h1>
    <p class="text-2xl text-text-gray-600 mb-6 max-w-2xl mx-auto">The future of shopping is here</p>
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
      <h3 class="text-xl font-medium mb-2">Premium Quality</h3>
      <p class="text-text-gray-600">Carefully selected materials and superior craftsmanship</p>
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
      <h3 class="text-xl font-medium mb-2">Fast Shipping</h3>
      <p class="text-text-gray-600">Order today, receive within 2-3 business days</p>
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
      <h3 class="text-xl font-medium mb-2">Secure Payment</h3>
      <p class="text-text-gray-600">Encrypted transactions and protected customer data</p>
    </div>
  </div>
</div>
  </div>
</div>


<div class="max-w-4xl mx-auto py-12">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-8 text-center">Specifications</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
    
<div class="flex items-start space-x-4">
  <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
    <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
  </div>
  <div>
    <div class="font-medium">Dimensions</div>
    <div>12.5" x 8.5" x 4"</div>
  </div>
</div>,
<div class="flex items-start space-x-4">
  <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
    <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
  </div>
  <div>
    <div class="font-medium">Weight</div>
    <div>2.3 lbs</div>
  </div>
</div>,
<div class="flex items-start space-x-4">
  <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
    <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
  </div>
  <div>
    <div class="font-medium">Material</div>
    <div>Premium Aluminum</div>
  </div>
</div>,
<div class="flex items-start space-x-4">
  <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
    <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
  </div>
  <div>
    <div class="font-medium">Color Options</div>
    <div>3 finishes available</div>
  </div>
</div>
  </div>
</div>


<div class="bg-gray-50 rounded-3xl p-8 border border-text-gray-600">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-6 text-center">Pre-Order Now</h2>
  <p class="text-text-gray-600 text-lg leading-relaxed mb-8 text-center">Secure your unit before the official launch</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Pre-Order</button>
    <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg border border-from-blue-500 to-cyan-600 hover:bg-from-blue-500 to-cyan-600-100 transition-colors">Learn More</button>
  </div>
</div>


      </SectionLayout>
      <Footer />
    </div>
  );
};

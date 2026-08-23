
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
title: "New Collection"
subtitle: "Discover the latest season's style"
ctaText: "Shop Collection"
ctaLink: "/collection"
bgColor: "bg-gradient-to-b from-rose-50 to-white"
---

<div class="bg-gradient-to-b from-rose-50 to-white min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 from-indigo-500 to-violet-600">New Collection</h1>
    <p class="text-2xl text-text-gray-600 mb-6 max-w-2xl mx-auto">Discover the latest season's style</p>
    <div class="space-x-4">
      <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">CTA</button>
      <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Learn More</button>
    </div>
  </div>
</div>


<div class="max-w-5xl mx-auto py-12">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-8 text-center">Lookbook</h2>
  <div class="grid grid-cols-1 gap-6">
    
<div class="bg-bg-gray-50 rounded-2xl overflow-hidden">
  <img class="w-full h-64 object-cover" src="" alt="Urban daytime looks" />
  <div class="p-4">
    <h3 class="font-bold mb-1">Spring/Summer</h3>
    <p class="text-text-gray-600 text-sm">Urban daytime looks</p>
  </div>
</div>,
<div class="bg-bg-gray-50 rounded-2xl overflow-hidden">
  <img class="w-full h-64 object-cover" src="" alt="Vacation-inspired styles" />
  <div class="p-4">
    <h3 class="font-bold mb-1">Resort</h3>
    <p class="text-text-gray-600 text-sm">Vacation-inspired styles</p>
  </div>
</div>
  </div>
</div>


<div class="bg-gray-50 rounded-3xl p-8 border border-text-gray-600">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-6 text-center">Join the Movement</h2>
  <p class="text-text-gray-600 text-lg leading-relaxed mb-8 text-center">Be the first to experience new style</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">View Collection</button>
    <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg border border-from-blue-500 to-cyan-600 hover:bg-from-blue-500 to-cyan-600-100 transition-colors">Shop Now</button>
  </div>
</div>


      </SectionLayout>
      <Footer />
    </div>
  );
};

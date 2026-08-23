import { FC } from "react";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { SectionLayout } from "./components/layout/Section";
export const App: FC = () => <div class="min-h-screen"><Navbar /><SectionLayout>---
title: "Architecture Studio"
subtitle: "Showcasing architectural projects"
ctaText: "Get Started"
ctaLink: "/features"
bgColor: "bg-gradient-to-b from-indigo-50 to-white"
---

<div class="bg-gradient-to-b from-indigo-50 to-white min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 from-indigo-500 to-violet-600">Architecture Studio</h1>
    <p class="text-2xl text-text-gray-600 mb-6 max-w-2xl mx-auto">Showcasing architectural projects</p>
    <div class="space-x-4">
      <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Get Started</button>
      <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Learn More</button>
    </div>
  </div>
</div>

<div class='max-w-6xl mx-auto py-12'><div class='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'><div class="bg-bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
        <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">Design Excellence</h3>
      <p class="text-text-gray-600">Premium services with attention to detail</p>
    </div>
  </div>
</div><div class="bg-bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
        <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">Sustainable Design</h3>
      <p class="text-text-gray-600">Environmentally conscious practices</p>
    </div>
  </div>
</div><div class="bg-bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
  <div class="flex items-start space-x-4">
    <div class="flex-shrink-0">
      <div class="w-12 h-12 rounded-lg flex items-center justify-center from-indigo-500 to-violet-600">
        <svg class="w-6 h-6 text-text-gray-900 fill-current" viewBox="0 0 24 24"><path d="M12 6v6l4 4" /></svg>
      </div>
    </div>
    <div>
      <h3 class="text-xl font-medium mb-2">Technical Precision</h3>
      <p class="text-text-gray-600">Engineering expertise in every project</p>
    </div>
  </div>
</div></div></div>



<div class="bg-white rounded-3xl p-8 border border-text-gray-600">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-6 text-center">Ready to Build?</h2>
  <p class="text-text-gray-600 text-lg leading-relaxed mb-8 text-center">Let's create something extraordinary together</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Contact Us</button>
    <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg border border-from-blue-500 to-cyan-600 hover:bg-from-blue-500 to-cyan-600-100 transition-colors">View Portfolio</button>
  </div>
</div>

</SectionLayout><Footer /></div>;
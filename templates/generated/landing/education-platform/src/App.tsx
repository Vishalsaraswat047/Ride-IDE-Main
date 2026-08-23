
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
title: "Learn Anything"
subtitle: "Join thousands of students mastering new skills"
ctaText: "Get Started"
ctaLink: "/courses"
bgColor: "bg-gradient-to-b from-emerald-500 to-green-600 text-white"
---

<div class="bg-gradient-to-b from-emerald-500 to-green-600 text-white min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 from-indigo-500 to-violet-600">Learn Anything</h1>
    <p class="text-2xl text-text-gray-600 mb-6 max-w-2xl mx-auto">Join thousands of students mastering new skills</p>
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
      <h3 class="text-xl font-medium mb-2">Structured Courses</h3>
      <p class="text-text-gray-600">Step-by-step learning paths for every skill level</p>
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
      <h3 class="text-xl font-medium mb-2">Expert Instructors</h3>
      <p class="text-text-gray-600">Learn from industry professionals and practitioners</p>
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
      <h3 class="text-xl font-medium mb-2">Community Support</h3>
      <p class="text-text-gray-600">Study groups and peer learning communities</p>
    </div>
  </div>
</div>
  </div>
</div>


<div class="max-w-3xl mx-auto py-12">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-8 text-center">Featured Courses</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
    
<div class="bg-bg-gray-50 rounded-xl p-6 hover:shadow-lg transition-shadow">
  <h3 class="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Web Development</h3>
  <p class="text-text-gray-600 mb-1">Full-stack development bootcamp</p>
  <div class="text-sm text-text-gray-600">12 weeks • Beginner to Advanced</div>
</div>,
<div class="bg-bg-gray-50 rounded-xl p-6 hover:shadow-lg transition-shadow">
  <h3 class="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Data Science</h3>
  <p class="text-text-gray-600 mb-1">Machine learning and analytics specialization</p>
  <div class="text-sm text-text-gray-600">8 weeks • Intermediate</div>
</div>
  </div>
</div>


<div class="bg-gray-50 rounded-3xl p-8 border border-text-gray-600">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-6 text-center">Start Learning Today</h2>
  <p class="text-text-gray-600 text-lg leading-relaxed mb-8 text-center">Free trial available for new students</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Explore Courses</button>
    <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg border border-from-blue-500 to-cyan-600 hover:bg-from-blue-500 to-cyan-600-100 transition-colors">View All Courses</button>
  </div>
</div>


      </SectionLayout>
      <Footer />
    </div>
  );
};

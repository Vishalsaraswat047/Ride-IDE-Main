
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
title: "Power Your Business"
subtitle: "Enterprise-grade software solutions"
ctaText: "Request Demo"
ctaLink: "/demo"
bgColor: "bg-gray-50"
---

<div class="bg-gray-50 min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 from-indigo-500 to-violet-600">Power Your Business</h1>
    <p class="text-2xl text-text-gray-600 mb-6 max-w-2xl mx-auto">Enterprise-grade software solutions</p>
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
      <h3 class="text-xl font-medium mb-2">Scalability</h3>
      <p class="text-text-gray-600">Built to grow with your organization from 10 to 10,000+ users</p>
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
      <h3 class="text-xl font-medium mb-2">Security</h3>
      <p class="text-text-gray-600">Enterprise security standards and compliance</p>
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
      <h3 class="text-xl font-medium mb-2">Integrations</h3>
      <p class="text-text-gray-600">Connect with your existing toolstack seamlessly</p>
    </div>
  </div>
</div>
  </div>
</div>


<div class="max-w-4xl mx-auto py-12">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-8 text-center">Integrations</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    
<div class="flex items-center space-x-3 bg-gray-50 rounded-lg p-4">
  <img class="w-8 h-8" src="" alt="Salesforce" />
  <div>
    <div class="font-medium">Salesforce</div>
    <div class="text-text-gray-600 text-sm">CRM and sales automation</div>
  </div>
</div>,
<div class="flex items-center space-x-3 bg-gray-50 rounded-lg p-4">
  <img class="w-8 h-8" src="" alt="Slack" />
  <div>
    <div class="font-medium">Slack</div>
    <div class="text-text-gray-600 text-sm">Team communications and notifications</div>
  </div>
</div>,
<div class="flex items-center space-x-3 bg-gray-50 rounded-lg p-4">
  <img class="w-8 h-8" src="" alt="Jira" />
  <div>
    <div class="font-medium">Jira</div>
    <div class="text-text-gray-600 text-sm">Project tracking and management</div>
  </div>
</div>
  </div>
</div>


<div class="bg-gray-50 rounded-3xl p-8 border border-text-gray-600">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-6 text-center">Transform Your Operations</h2>
  <p class="text-text-gray-600 text-lg leading-relaxed mb-8 text-center">Schedule a personalized demo today</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Get Started</button>
    <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg border border-from-blue-500 to-cyan-600 hover:bg-from-blue-500 to-cyan-600-100 transition-colors">Request Demo</button>
  </div>
</div>


      </SectionLayout>
      <Footer />
    </div>
  );
};

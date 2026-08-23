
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
title: "Work Smarter"
subtitle: "Team collaboration made simple"
ctaText: "Start Free Trial"
ctaLink: "/trial"
bgColor: "bg-gradient-to-b from-blue-500 to-cyan-600 text-white"
---

<div class="bg-gradient-to-b from-blue-500 to-cyan-600 text-white min-h-screen flex items-center justify-center p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-5xl font-bold mb-4 from-indigo-500 to-violet-600">Work Smarter</h1>
    <p class="text-2xl text-text-gray-600 mb-6 max-w-2xl mx-auto">Team collaboration made simple</p>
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
      <h3 class="text-xl font-medium mb-2">Real-time Collaboration</h3>
      <p class="text-text-gray-600">Edit together, see changes instantly</p>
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
      <h3 class="text-xl font-medium mb-2">Task Management</h3>
      <p class="text-text-gray-600">Assign, track, and complete work efficiently</p>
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
      <h3 class="text-xl font-medium mb-2">File Storage</h3>
      <p class="text-text-gray-600">Secure storage and sharing of all assets</p>
    </div>
  </div>
</div>
  </div>
</div>


<div class="max-w-4xl mx-auto py-12">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-8 text-center">Integrations</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    
<div class="flex items-center space-x-3 bg-gray-50 rounded-lg p-4">
  <img class="w-8 h-8" src="" alt="Slack" />
  <div>
    <div class="font-medium">Slack</div>
    <div class="text-text-gray-600 text-sm">Team notifications and updates</div>
  </div>
</div>,
<div class="flex items-center space-x-3 bg-gray-50 rounded-lg p-4">
  <img class="w-8 h-8" src="" alt="Google Calendar" />
  <div>
    <div class="font-medium">Google Calendar</div>
    <div class="text-text-gray-600 text-sm">Schedule and reminders</div>
  </div>
</div>,
<div class="flex items-center space-x-3 bg-gray-50 rounded-lg p-4">
  <img class="w-8 h-8" src="" alt="Zoom" />
  <div>
    <div class="font-medium">Zoom</div>
    <div class="text-text-gray-600 text-sm">Video meetings integrated</div>
  </div>
</div>
  </div>
</div>


<div class="max-w-5xl mx-auto py-12">
  <h2 class="text-4xl font-bold from-indigo-500 to-violet-600 mb-12 text-center">Pricing Plans</h2>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    
<div class="bg-gray-50 rounded-xl p-8 border relative overflow-hidden ">
  <span class="absolute top-0 right-0 bg-indigo-100 text-indigo-600 text-sm font-bold px-3 py-1 rounded"></span>
  <h3 class="text-2xl font-bold mt-6 from-indigo-500 to-violet-600">Free</h3>
  <p class="text-text-gray-600 mb-6">0/month</p>
  <ul class="space-y-4 mb-8">
    <li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Basic tasks</li>,<li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Limited storage</li>,<li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Email support</li>
  </ul>
  <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity absolute bottom-6 left-1/2 -translate-x-1/2">
    Sign Up
  </button>
</div>,
<div class="bg-gray-50 rounded-xl p-8 border relative overflow-hidden ">
  <span class="absolute top-0 right-0 bg-indigo-100 text-indigo-600 text-sm font-bold px-3 py-1 rounded"></span>
  <h3 class="text-2xl font-bold mt-6 from-indigo-500 to-violet-600">Pro</h3>
  <p class="text-text-gray-600 mb-6">$19/month</p>
  <ul class="space-y-4 mb-8">
    <li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Advanced analytics</li>,<li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Unlimited storage</li>,<li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Priority support</li>
  </ul>
  <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity absolute bottom-6 left-1/2 -translate-x-1/2">
    Sign Up
  </button>
</div>,
<div class="bg-gray-50 rounded-xl p-8 border relative overflow-hidden ">
  <span class="absolute top-0 right-0 bg-indigo-100 text-indigo-600 text-sm font-bold px-3 py-1 rounded"></span>
  <h3 class="text-2xl font-bold mt-6 from-indigo-500 to-violet-600">Enterprise</h3>
  <p class="text-text-gray-600 mb-6">Custom</p>
  <ul class="space-y-4 mb-8">
    <li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>SSO</li>,<li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Dedicated account manager</li>,<li class="flex items-start"><svg class="w-4 h-4 text-from-green-500 to-emerald-600 flex-shrink-0 mt-0" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v2h2v8l-2.5 1.5L16 21l-4-6-4 6L8 5z" /></svg>Custom integrations</li>
  </ul>
  <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity absolute bottom-6 left-1/2 -translate-x-1/2">
    Sign Up
  </button>
</div>
  </div>
</div>


<div class="bg-gray-50 rounded-3xl p-8 border border-text-gray-600">
  <h2 class="text-3xl font-bold from-indigo-500 to-violet-600 mb-6 text-center">Start Your Free Trial</h2>
  <p class="text-text-gray-600 text-lg leading-relaxed mb-8 text-center">No credit card required</p>
  <div class="flex flex-col sm:flex-row justify-center gap-4">
    <button class="from-indigo-500 to-violet-600 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">Get Started</button>
    <button class="from-blue-500 to-cyan-600 text-white font-medium py-3 px-6 rounded-lg border border-from-blue-500 to-cyan-600 hover:bg-from-blue-500 to-cyan-600-100 transition-colors">Watch Demo</button>
  </div>
</div>


      </SectionLayout>
      <Footer />
    </div>
  );
};

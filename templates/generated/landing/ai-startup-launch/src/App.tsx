import { FC } from "react";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { SectionLayout } from "./components/layout/Section";
export const App: FC = () => <div class="min-h-screen"><Navbar /><SectionLayout><div class="max-w-3xl mx-auto py-12"><div class="bg-gray-50 min-h-screen p-4">
  <div class="max-w-7xl mx-auto text-center">
    <h1 class="text-4xl font-bold mb-4 from-indigo-500 to-violet-600">AI Startup Launch</h1>
    <p class="text-2xl text-text-gray-600 mb-8 max-w-2xl mx-auto">Artificial intelligence startup platform</p>
    <div class="space-y-6">
      <div class="bg-bg-white rounded-lg p-8 max-w-2xl mx-auto">
        <h2 class="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Features</h2>
        <p class="text-text-gray-600">Premium quality design and functionality.</p>
        <ul class="list-disc pl-5 text-text-gray-600 space-y-2">
          <li>Modern responsive design</li>
          <li>Fast loading performance</li>
          <li>SEO optimized structure</li>
        </ul>
      </div>
      <div class="bg-bg-white rounded-lg p-8 max-w-2xl mx-auto">
        <h2 class="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">About</h2>
        <p class="text-text-gray-600">Learn more about our approach and values.</p>
      </div>
      <div class="bg-bg-white rounded-lg p-8 max-w-2xl mx-auto">
        <h2 class="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Contact</h2>
        <p class="text-text-gray-600">Get in touch with us today.</p>
      </div>
    </div>
  </div></div></div></SectionLayout><Footer /></div>;

import { FC } from "react";

export const Navbar: FC = () => {
  return (
    <nav class="border-b border-text-gray-600 bg-bg-gray-50 fixed top-0 left-0 right-0 z-50">
      <div class="max-w-7xl mx-auto h-16 flex items-center justify-between px-6">
        <div class="flex items-center gap-4">
          <span class="text-xl font-bold from-indigo-500 to-violet-600">RIDE</span>
        </div>
        <div class="hidden sm:flex items-center gap-8">
          <a href="#" class="text-text-gray-600 hover:from-indigo-500 to-violet-600 transition-colors">Features</a>
          <a href="#" class="text-text-gray-600 hover:from-indigo-500 to-violet-600 transition-colors">Pricing</a>
          <a href="#" class="text-text-gray-600 hover:from-indigo-500 to-violet-600 transition-colors">Docs</a>
        </div>
        <div class="flex items-center gap-3">
          <button class="from-indigo-500 to-violet-600 text-white font-medium py-2 px-4 rounded-lg hover:opacity-90 transition-opacity">
            Sign In
          </button>
        </div>
      </div>
    </nav>
  );
};

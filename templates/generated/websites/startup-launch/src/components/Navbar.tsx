import { FC } from "react";

export const Navbar: FC = () => {
  return (
    <nav className="border-b border-gray-200 bg-white py-4">
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        <a href="#" className="text-from-indigo-500 font-bold text-lg">RIDE</a>
        <div className="hidden sm:flex items-center gap-8">
          <a href="#" className="text-gray-600 hover:from-indigo-500 transition-colors">Home</a>
          <a href="#" className="text-gray-600 hover:from-indigo-500 transition-colors">Features</a>
          <a href="#" className="text-gray-600 hover:from-indigo-500 transition-colors">Pricing</a>
        </div>
        <div className="flex items-center gap-3">
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg hover:opacity-90 transition-opacity">
            Get Started
          </button>
        </div>
      </div>
    </nav>
  );
};
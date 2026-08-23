import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Corporate Overview</h1>
      <p className="text-gray-600 text-lg mb-8">Learn about our company history and mission.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity">
          View Story
        </button>
        <button className="from-gray-200 text-white font-medium py-3 px-6 rounded-lg border border-white hover:bg-opacity-20 transition-colors">
          Contact Us
        </button>
      </div>
    </div>
  );
};
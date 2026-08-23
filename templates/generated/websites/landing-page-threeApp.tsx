import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Landing Page Three</h2>
        <p className="text-gray-600 mb-6">A modern landing page with multiple sections.</p>
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg">Get Started</button>
      </div>
    </div>
  );
};
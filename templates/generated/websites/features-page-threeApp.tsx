import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Features Three</h2>
        <p className="text-gray-600 mb-6">Discover key platform features.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Feature A</h3>
            <p className="text-gray-600">Robust functionality</p>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Feature B</h3>
            <p className="text-gray-600">Scalable architecture</p>
          </div>
        </div>
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg mt-6">Get Started</button>
      </div>
    </div>
  );
};
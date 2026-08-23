import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Blog Two</h1>
        <p className="text-gray-600 mb-6">Alternative blog platform.</p>
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg">Get Started</button>
      </div>
    </div>
  );
};
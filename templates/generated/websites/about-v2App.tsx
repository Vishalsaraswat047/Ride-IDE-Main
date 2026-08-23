import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">About Us</h2>
        <p className="text-gray-600 mb-6">We are a team of passionate developers.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Our Story</h3>
            <p className="text-gray-600">Founded in 2024, RIDE aims to empower creativity.</p>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Our Mission</h3>
            <p className="text-gray-600">To provide exceptional digital experiences.</p>
          </div>
        </div>
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg">Get Started</button>
      </div>
    </div>
  );
};
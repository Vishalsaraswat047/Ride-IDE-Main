import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">About Us</h2>
        <p className="text-gray-600 mb-6">Learn about our company mission and team.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Our Mission</h3>
            <p className="text-gray-600">To empower creativity through technology.</p>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Our Team</h3>
            <p className="text-gray-600">Meet the people behind RIDE.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
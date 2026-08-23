import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Services</h1>
      <p className="text-gray-600 text-lg mb-8">Our comprehensive service offerings.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Web Development</h3>
          <p className="text-gray-600">Custom website solutions</p>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Mobile Apps</h3>
          <p className="text-gray-600">iOS and Android applications</p>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">UI/UX Design</h3>
          <p className="text-gray-600">User-centered design services</p>
        </div>
      </div>
    </div>
  );
};
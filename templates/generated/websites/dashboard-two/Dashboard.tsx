import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Dashboard Two</h1>
      <p className="text-gray-600 text-lg mb-8">Alternative analytics dashboard.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Widgets</h3>
          <p className="text-gray-600">Customizable dashboard widgets</p>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Charts</h3>
          <p className="text-gray-600">Interactive data visualizations</p>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Exports</h3>
          <p className="text-gray-600">Download reports in various formats</p>
        </div>
      </div>
    </div>
  );
};
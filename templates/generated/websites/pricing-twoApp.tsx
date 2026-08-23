import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Pricing Two</h1>
      <p className="text-gray-600 text-lg mb-8">Two pricing tier options.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Basic</h3>
          <p className="text-gray-600">Essential features</p>
          <p className="text-3xl font-bold from-indigo-500 to-violet-600 mb-2">$19/month</p>
          <ul className="text-gray-600 space-y-2 mb-6">
            <li>✓ Feature 1</li>
            <li>✓ Feature 2</li>
            <li>✗ Feature 3</li>
          </ul>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Choose Plan</button>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow border-2 border-from-indigo-500">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Pro</h3>
          <p className="text-gray-600">Professional features</p>
          <p className="text-3xl font-bold from-indigo-500 to-violet-600 mb-2">$49/month</p>
          <ul className="text-gray-600 space-y-2 mb-6">
            <li>✓ Feature 1</li>
            <li>✓ Feature 2</li>
            <li>✓ Feature 3</li>
            <li>✓ Feature 4</li>
          </ul>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Choose Plan</button>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Enterprise</h3>
          <p className="text-gray-600">Custom solutions</p>
          <p className="text-3xl font-bold from-indigo-500 to-violet-600 mb-2">Contact us</p>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Contact Sales</button>
        </div>
      </div>
    </div>
  );
};
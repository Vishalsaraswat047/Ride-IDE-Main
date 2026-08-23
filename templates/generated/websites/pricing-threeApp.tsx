import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Pricing Three</h1>
      <p className="text-gray-600 text-lg mb-8">Three pricing options.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Starter</h3>
          <p className="text-gray-600">Basic features</p>
          <p className="text-3xl font-bold from-indigo-500 to-violet-600 mb-2">$9/month</p>
          <ul className="text-gray-600 space-y-2">
            <li>✓ Feature 1</li>
            <li>✗ Feature 2</li>
            <li>✗ Feature 3</li>
          </ul>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Get Started</button>
        </div>
        <div className="border-2 border-from-indigo-500">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Pro</h3>
          <p className="text-gray-600">Professional features</p>
          <p className="text-3xl font-bold from-indigo-500 to-violet-600 mb-2">$29/month</p>
          <ul className="text-gray-600 space-y-2">
            <li>✓ Feature 1</li>
            <li>✓ Feature 2</li>
            <li>✓ Feature 3</li>
            <li>✓ Feature 4</li>
          </ul>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Get Started</button>
        </div>
        <div>
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Enterprise</h3>
          <p className="text-gray-600">Custom solutions</p>
          <p className="text-3xl font-bold from-indigo-500 to-violet-600 mb-2">Contact us</p>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Contact Sales</button>
        </div>
      </div>
    </div>
  );
};
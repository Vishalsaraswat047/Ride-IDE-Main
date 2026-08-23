import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Pricing</h2>
        <p className="text-gray-600 mb-6">Choose the plan that fits your needs</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <span className="text-xs font-bold text-indigo-500 uppercase">Starter</span>
            <h3 className="text-xl">$0 / month</h3>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>Unlimited projects</li>
              <li>1 GB storage</li>
              <li>Email support</li>
            </ul>
            <button className="mt-4 from-indigo-500 text-white font-medium py-2 px-6 rounded-lg">Get Started</button>
          </div>
          <div>
            <span className="text-xs font-bold text-indigo-500 uppercase">Pro</span>
            <h3 className="text-xl">$29 / month</h3>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>Unlimited projects</li>
              <li>10 GB storage</li>
              <li>Priority support</li>
              <li>Analytics dashboard</li>
            </ul>
            <button className="mt-4 from-indigo-500 text-white font-medium py-2 px-6 rounded-lg">Select Pro</button>
          </div>
          <div>
            <span className="text-xs font-bold text-indigo-500 uppercase">Enterprise</span>
            <h3 className="text-xl">Custom</h3>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>Custom everything</li>
              <li>Dedicated account manager</li>
              <li>Custom integrations</li>
            </ul>
            <button className="mt-4 from-indigo-500 text-white font-medium py-2 px-6 rounded-lg">Contact Sales</button>
          </div>
        </div>
      </div>
    </div>
  );
};
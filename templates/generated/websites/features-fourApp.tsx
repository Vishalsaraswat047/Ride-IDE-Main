import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-2xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Features</h2>
        <p className="text-gray-600 mb-8">Feature comparison.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Feature Set A</h3>
            <p className="text-gray-600">Comprehensive toolkit</p>
            <ul className="text-gray-600 space-y-2">
              <li>✓ Feature 1</li>
              <li>✓ Feature 2</li>
              <li>✓ Feature 3</li>
              <li>✓ Feature 4</li>
              <li>✓ Feature 5</li>
            </ul>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Feature Set B</h3>
            <p className="text-gray-600">Essential tools</p>
            <ul className="text-gray-600 space-y-2">
              <li>✓ Feature 1</li>
              <li>✓ Feature 2</li>
              <li>✗ Feature 3</li>
              <li>✗ Feature 4</li>
            </ul>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Feature Set C</h3>
            <p className="text-gray-600">Premium features</p>
            <ul className="text-gray-600 space-y-2">
              <li>✓ Feature 1</li>
              <li>✓ Feature 2</li>
              <li>✓ Feature 3</li>
              <li>✓ Feature 4</li>
              <li>✓ Feature 5</li>
              <li>✓ Feature 6</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
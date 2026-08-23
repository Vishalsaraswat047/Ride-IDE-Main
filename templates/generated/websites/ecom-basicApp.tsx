import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Shop</h1>
      <p className="text-gray-600 text-lg mb-8">Featured products.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Product 1</h3>
          <p className="text-gray-600 text-sm">$49.99</p>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Add to Cart</button>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Product 2</h3>
          <p className="text-gray-600 text-sm">$29.99</p>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Add to Cart</button>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Product 3</h3>
          <p className="text-gray-600 text-sm">$19.99</p>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Add to Cart</button>
        </div>
        <div className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Product 4</h3>
          <p className="text-gray-600 text-sm">$79.99</p>
          <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg">Add to Cart</button>
        </div>
      </div>
    </div>
  );
};
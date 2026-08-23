import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Checkout</h1>
      <p className="text-gray-600 text-lg mb-8">Review your order.</p>
      <div className="bg-white rounded-lg p-6">
        <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Cart Summary</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-gray-600">Item</p>
            <p className="text-gray-500">Product name</p>
          </div>
          <div>
            <p className="text-gray-600">Price</p>
            <p className="text-gray-500">$49.99</p>
          </div>
        </div>
        <div className="border-t border-gray-200 pt-4">
          <p className="font-medium">Total: $49.99</p>
        </div>
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg mt-6 w-full">
          Place Order
        </button>
      </div>
    </div>
  );
};
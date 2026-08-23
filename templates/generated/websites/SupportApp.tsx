import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Support</h2>
        <p className="text-gray-600 mb-8">Get help with our platform.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Contact Support</h3>
            <p className="text-gray-600">Email us at support@ride.io</p>
            <p className="text-gray-600">Response within 24 hours</p>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Live Chat</h3>
            <p className="text-gray-600">Available 24/7</p>
            <button className="from-indigo-500 text-white font-medium py-2 px-4 rounded-lg mt-2">Start Chat</button>
          </div>
        </div>
      </div>
    </div>
  );
};
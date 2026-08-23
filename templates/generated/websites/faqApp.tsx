import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">FAQ</h2>
        <p className="text-gray-600 mb-6">Frequently asked questions.</p>
        <div className="space-y-4">
          <div className="cursor-pointer">
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600">How do I get started?</h3>
            <svg className="w-5 h-5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M5 12h8l2-8h4l2 8H5z"/>
            </svg>
          </div>
          <p className="text-gray-600 mt-2">Download our app and create an account.</p>
          <div className="cursor-pointer">
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600">Is it free?</h3>
            <svg className="w-5 h-5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M5 12h8l2-8h4l2 8H5z"/>
            </svg>
          </div>
          <p className="text-gray-600 mt-2">We offer a free tier with premium upgrades available.</p>
        </div>
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg">Get Started</button>
      </div>
    </div>
  );
};
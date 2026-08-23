import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Login</h2>
        <p className="text-gray-600 mb-6">Sign in to your account</p>
        <div className="space-y-4">
          <input className="border border-gray-300 rounded-pill py-3 px-6 w-full" type="email" placeholder="Email" />
          <input className="border border-gray-300 rounded-pill py-3 px-6 w-full" type="password" placeholder="Password" />
          <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity w-full">
            Sign In
          </button>
          <p className="text-sm text-gray-600">
            <a href="#" className="underline">Forgot password?</a>
          </p>
        </div>
      </div>
    </div>
  );
};
import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Sign Up</h2>
        <p className="text-gray-600 mb-6">Create a new account</p>
        <form className="space-y-4">
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Full name</label>
            <input className="bg-gray-50 border border-gray-300 rounded-md w-full py-2 px-3" type="text" required />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Email address</label>
            <input className="bg-gray-50 border border-gray-300 rounded-md w-full py-2 px-3" type="email" required />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Password</label>
            <input className="bg-gray-50 border border-gray-300 rounded-md w-full py-2 px-3" type="password" required />
          </div>
          <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg hover:opacity-90 transition-opacity w-full">
            Create Account
          </button>
        </form>
      </div>
    </div>
  );
};
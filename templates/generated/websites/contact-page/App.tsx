import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Contact</h2>
        <p className="text-gray-600 mb-6">Get in touch with us</p>
        <form className="space-y-4">
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Name</label>
            <input className="bg-gray-50 border border-gray-300 rounded-md w-full py-2 px-3" type="text" />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Email</label>
            <input className="bg-gray-50 border border-gray-300 rounded-md w-full py-2 px-3" type="email" />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Message</label>
            <textarea className="bg-gray-50 border border-gray-300 rounded-md w-full py-3 px-3 resize-none" rows="4" /></div>
          <button className="from-indigo-500 text-white font-medium py-2 px-6 rounded-lg hover:opacity-90 transition-opacity w-full">
            Send Message
          </button>
        </form>
      </div>
    </div>
  );
};
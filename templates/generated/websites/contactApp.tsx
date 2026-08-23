import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Contact</h1>
      <p className="text-gray-600 text-lg mb-8">Get in touch with us.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg p-6">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Address</h3>
          <p className="text-gray-600">123 Tech Street, San Francisco, CA</p>
          <p className="text-gray-600">United States</p>
        </div>
        <div className="bg-white rounded-lg p-6">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Email</h3>
          <p className="text-gray-600">hello@ride.io</p>
        </div>
        <div className="bg-white rounded-lg p-6">
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Phone</h3>
          <p className="text-gray-600">+1 (555) 123-4567</p>
        </div>
      </div>
      <form className="mt-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-gray-600 mb-2">Name</label>
            <input type="text" className="w-full rounded-lg border border-gray-300 p-3 focus:outline-none focus:ring-2 focus:ring-from-indigo-500" />
          </div>
          <div>
            <label className="block text-gray-600 mb-2">Email</label>
            <input type="email" className="w-full rounded-lg border border-gray-300 p-3 focus:outline-none focus:ring-2 focus:ring-from-indigo-500" />
          </div>
        </div>
        <div>
          <label className="block text-gray-600 mb-2">Message</label>
          <textarea rows={4} className="w-full rounded-lg border border-gray-300 p-3 focus:outline-none focus:ring-2 focus:ring-from-indigo-500 resize-none" />
        </div>
        <button type="submit" className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg mt-4">
          Send Message
        </button>
      </form>
    </div>
  );
};
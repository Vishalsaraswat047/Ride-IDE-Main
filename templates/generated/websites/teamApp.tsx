import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-3xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Team</h2>
        <p className="text-gray-600 mb-8">Meet our founding team.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg p-6 text-center">
            <div className="w-20 h-20 rounded-full mx-auto bg-indigo-100 mb-4 flex items-center justify-center">
              <span className="text-2xl font-bold from-indigo-600 to-violet-600">AJ</span>
            </div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Alex Johnson</h3>
            <p className="text-gray-500 text-sm">CEO & Founder</p>
          </div>
          <div className="bg-white rounded-lg p-6 text-center">
            <div className="w-20 h-20 rounded-full mx-auto bg-indigo-100 mb-4 flex items-center justify-center">
              <span className="text-2xl font-bold from-indigo-600 to-violet-600">SJ</span>
            </div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Sarah Kim</h3>
            <p className="text-gray-500 text-sm">CTO</p>
          </div>
          <div className="bg-white rounded-lg p-6 text-center">
            <div className="w-20 h-20 rounded-full mx-auto bg-indigo-100 mb-4 flex items-center justify-center">
              <span className="text-2xl font-bold from-indigo-600 to-violet-600">MC</span>
            </div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Mike Chen</h3>
            <p className="text-gray-500 text-sm">Lead Designer</p>
          </div>
        </div>
      </div>
    </div>
  );
};
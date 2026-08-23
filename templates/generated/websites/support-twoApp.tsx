import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Support Two</h2>
        <p className="text-gray-600 mb-8">Alternative support page.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Help Center</h3>
            <p className="text-gray-600">Knowledge base articles</p>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Contact Methods</h3>
            <p className="text-gray-600">Email, chat, and phone</p>
          </div>
        </div>
      </div>
    </div>
  );
};
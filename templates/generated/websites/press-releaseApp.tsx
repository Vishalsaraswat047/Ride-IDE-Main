import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-2xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Press Release</h2>
        <p className="text-gray-600 mb-8">Announcing our latest funding round.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Company News</h3>
            <p className="text-gray-600">RIDE raises $10M Series A</p>
            <p className="text-gray-500 text-sm">Led by Sequoia Capital</p>
            <p className="text-gray-500 text-sm">January 15, 2024</p>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Product Launch</h3>
            <p className="text-gray-600">New features coming Q2 2024</p>
            <p className="text-gray-500 text-sm">Exciting updates ahead</p>
          </div>
        </div>
      </div>
    </div>
  );
};
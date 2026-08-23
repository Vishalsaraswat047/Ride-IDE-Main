import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-3xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">HR Two</h2>
        <p className="text-gray-600 mb-8">Alternative HR page.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Team Overview</h3>
            <p className="text-gray-600">Department structure</p>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Open Positions</h3>
            <p className="text-gray-600">Current openings</p>
          </div>
        </div>
      </div>
    </div>
  );
};
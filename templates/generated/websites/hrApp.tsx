import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-3xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Human Resources</h2>
        <p className="text-gray-600 mb-8">Company career opportunities.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Available Positions</h3>
            <ul className="text-gray-600 space-y-2">
              <li>Frontend Developer</li>
              <li>Backend Developer</li>
              <li>UX Designer</li>
              <li>Product Manager</li>
            </ul>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Benefits</h3>
            <ul className="text-gray-600 space-y-2">
              <li>Competitive salary</li>
              <li>Health insurance</li>
              <li>Remote work</li>
              <li>Stock options</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-6">Dashboard Four</h1>
      <p className="text-gray-600 text-lg mb-8">Fourth dashboard variation.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Analytics</h3>
          <p className="text-gray-600">Data overview</p>
        </div>
        <div>
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Notifications</h3>
          <p className="text-gray-600">Manage alerts</p>
        </div>
        <div>
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Integrations</h3>
          <p className="text-gray-600">Connected apps</p>
        </div>
        <div>
          <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-2">Security</h3>
          <p className="text-gray-600">Account settings</p>
        </div>
      </div>
    </div>
  );
};
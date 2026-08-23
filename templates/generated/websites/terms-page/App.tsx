import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Terms of Service</h2>
        <p className="text-gray-600 mb-6">Please read these terms of service carefully.</p>
        <div className="space-y-4 text-sm text-gray-600">
          <p>These terms constitute a legally binding agreement between you and RIDE.</p>
          <p>By accessing this website, you accept these terms.</p>
          <p>You must be 18 years or older to use our services.</p>
        </div>
      </div>
    </div>
  );
};
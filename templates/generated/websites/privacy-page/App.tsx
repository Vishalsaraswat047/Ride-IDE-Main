import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Privacy Policy</h2>
        <p className="text-gray-600 mb-6">We respect your privacy and are committed to protecting it.</p>
        <div className="text-sm text-gray-600 space-y-4">
          <p>Information We Collect: Personal information you provide directly, automatically collected data, cookies and tracking technologies</p>
          <p>How We Use Information: To provide and maintain the service, to detect and prevent fraud, to improve user experience</p>
        </div>
      </div>
    </div>
  );
};
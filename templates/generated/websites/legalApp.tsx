import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-2xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Legal</h2>
        <p className="text-gray-600 mb-8">Terms and conditions.</p>
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Terms of Service</h3>
            <p className="text-gray-600">Please read these terms carefully before using our service.</p>
            <ul className="list-disc pl-5 text-gray-600 space-y-2">
              <li>Users must be at least 18 years old.</li>
              <li>Content must not be illegal or harmful.</li>
              <li>We reserve the right to modify these terms.</li>
            </ul>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Privacy Policy</h3>
            <p className="text-gray-600">We respect your privacy and protect your data.</p>
            <ul className="list-disc pl-5 text-gray-600 space-y-2">
              <li>We do not sell your personal information.</li>
              <li>Data is stored securely with encryption.</li>
              <li>You may request data deletion at any time.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
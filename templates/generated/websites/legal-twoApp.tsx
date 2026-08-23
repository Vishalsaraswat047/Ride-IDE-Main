import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-2xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Legal Two</h2>
        <p className="text-gray-600 mb-8">Updated terms and conditions.</p>
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Terms of Service</h3>
            <p className="text-gray-600">Please read these terms carefully.</p>
            <ul className="list-disc pl-5 text-gray-600 space-y-2">
              <li>Updated effective date</li>
              <li>Modified payment terms</li>
              <li>Revised liability clauses</li>
            </ul>
          </div>
          <div>
            <h3 className="text-xl font-bold from-indigo-500 to-violet-600 mb-4">Privacy Policy</h3>
            <p className="text-gray-600">Your privacy is our priority.</p>
            <ul className="list-disc pl-5 text-gray-600 space-y-2">
              <li>Enhanced data protection</li>
              <li>Clear consent requirements</li>
              <li>Easy opt-out process</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
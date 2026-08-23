import { FC } from "react";

export const Home: FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-8">
      <div className="bg-white rounded-lg p-8 max-w-2xl w-full">
        <h2 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-6">Testimonials</h2>
        <p className="text-gray-600 mb-8">What our users say.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="cursor-pointer">
            <svg className="w-6 h-6 text-indigo-500 mb-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.21L5 12.14 1.82 6.88l-5 4.87 5.36-1.05L12 2z"/>
            </svg>
            <p className="font-medium">"Excellent platform! Really impressed with the features and support."</p>
            <p className="text-gray-500 text-sm">- Sarah J.</p>
          </div>
          <div className="cursor-pointer">
            <svg className="w-6 h-6 text-indigo-500 mb-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.21L5 12.14 1.82 6.88l-5 4.87 5.36-1.05L12 2z"/>
            </svg>
            <p className="font-medium">"Game changer for my workflow. Highly recommended!"</p>
            <p className="text-gray-500 text-sm">- Michael T.</p>
          </div>
          <div className="cursor-pointer">
            <svg className="w-6 h-6 text-indigo-500 mb-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.21L5 12.14 1.82 6.88l-5 4.87 5.36-1.05L12 2z"/>
            </svg>
            <p className="font-medium">"Best tool I've used this year. Worth every penny."</p>
            <p className="text-gray-500 text-sm">- Emily R.</p>
          </div>
        </div>
        <button className="from-indigo-500 text-white font-medium py-3 px-6 rounded-lg mt-8">Get Started</button>
      </div>
    </div>
  );
};
import { FC } from "react";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";

export const App: FC = () => {
  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="py-12 max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold from-indigo-500 to-violet-600 mb-4">Blog Template</h1>
        <p className="text-gray-600 text-lg mb-8">Quick start for a content blog with post management and category filtering</p>
      </div>
      <Footer />
    </div>
  );
};
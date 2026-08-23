import { FC } from "react";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";

export const App: FC = () => {
  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="py-12 max-w-md mx-auto">
        <h1 className="text-2xl font-bold from-indigo-500 to-violet-600 mb-4">Task Manager</h1>
        <p className="text-text-gray-600">Productivity task management</p>
      </div>
      <Footer />
    </div>
  );
};
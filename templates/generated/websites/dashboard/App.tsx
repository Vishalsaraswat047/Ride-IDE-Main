import { FC } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

export const App: FC = () => {
  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="py-12">
        <Home />
      </div>
      <Footer />
    </div>
  );
};
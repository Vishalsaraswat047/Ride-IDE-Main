import { FC } from "react";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { Section } from "./components/Section";

export const App: FC = () => {
  return (
    <div className="min-h-screen">
      <Navbar />
      <Section>
        <div className="py-12">
          <Home />
        </div>
      </Section>
      <Footer />
    </div>
  );
};
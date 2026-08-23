import { FC } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { Section } from "./Section";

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
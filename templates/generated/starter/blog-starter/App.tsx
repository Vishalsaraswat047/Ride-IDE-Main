import { FC } from "react";
import { Button } from "./components/Button";
import { Card } from "./components/Card";

export const App: FC = () => {
  return (
    <div className="min-h-screen">
      <Card>
        <div className="text-center py-12">
          <h1 className="text-3xl font-bold mb-4">Blog Starter</h1>
          <p className="text-gray-600 text-lg mb-8">Quick start for a content blog with post management and category filtering</p>
        </div>
      </Card>
    </div>
  );
};
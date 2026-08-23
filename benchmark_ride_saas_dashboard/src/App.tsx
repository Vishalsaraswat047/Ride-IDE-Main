// src/components/Example.tsx
import React from 'react';

interface ExampleProps {
  title: string;
};

export const Example: React.FC<ExampleProps> = ({ title }) => {
  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold">{title}</h1>
    </div>
  );
};
import { FC } from "react";

export const Button: FC = ({ variant = "primary", size = "md", className, onClick, children }) => {
  const primaryClass = "from-indigo-500 text-white py-3 px-6 rounded-lg hover:opacity-90 transition-opacity";
  const secondaryClass = "from-gray-200 text-white font-medium py-3 px-6 rounded-lg border border-white hover:bg-opacity-20 transition-colors";
  const variantClass = variant === "primary" ? primaryClass : secondaryClass;
  const sizeClass = size === "md" ? "" : `text-${size}`;
  
  return (
    <button onClick={onClick} className={variantClass} sizeClass={sizeClass}>
      {children}
    </button>
  );
};
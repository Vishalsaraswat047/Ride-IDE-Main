
import { FC } from "react";

export const Button: FC = ({
  variant = "primary",
  size = "md",
  className,
  onClick,
  children,
}) => {
  const variantStyles = "from-indigo-500 to-violet-600 text-white";
  const secondaryStyles = "from-blue-500 to-cyan-600 text-white";
  const ghostStyles = "text-text-gray-600 hover-from-indigo-500 transition-colors";
  const sizeStyles = {
    sm: "py-2 px-4 text-sm rounded",
    md: "py-3 px-6 text-base rounded",
    lg: "py-4 px-8 text-lg rounded",
  }[size];

  return (
    <button onClick={onClick} className={variantStyles + " " + (sizeStyles || "") + " " + (className || "")}>
      {children}
    </button>
  );
};

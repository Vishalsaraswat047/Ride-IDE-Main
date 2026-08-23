import { FC } from "react";

export const Section: FC = ({ children }) => {
  return <main className="py-12 max-w-3xl mx-auto">{children}</main>;
};
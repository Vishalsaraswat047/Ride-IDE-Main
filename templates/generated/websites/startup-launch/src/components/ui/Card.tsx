import { FC } from "react";

export const Card: FC = ({ className, class: CardClass, children }) => {
  const baseClass = "bg-white rounded-lg p-6";
  const classValue = baseClass + (className ? " " + className : "") + (CardClass ? " " + CardClass : "");
  return <div className={classValue}>{children}</div>;
};
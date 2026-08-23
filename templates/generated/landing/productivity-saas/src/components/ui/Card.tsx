
import { FC } from "react";

export const Card: FC = ({ className, class: CardClass, children }) => {
  const classValue = DESIGN_SYSTEM.colors.background + " rounded-lg p-6 " + (className || "") + (CardClass ? " " + CardClass : "");
  return (
    <div class={classValue}>
      {children}
    </div>
  );
};

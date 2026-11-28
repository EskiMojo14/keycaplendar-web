import { createContext, useContext } from "react";

import type { ButtonSize } from "#/shared/components/buttons/button";

interface ButtonGroupContextValue {
  size: ButtonSize;
  pressedId?: string;
}

export const ButtonGroupContext = createContext<ButtonGroupContextValue | undefined>(undefined);

export function useButtonGroupItem(size: ButtonSize | undefined, id: string | undefined) {
  const group = useContext(ButtonGroupContext);
  return {
    size: size ?? group?.size ?? "small",
    groupPressed: id !== undefined && group?.pressedId === id,
  };
}

import type { ComponentProps } from "react";

import { useRipple } from "#/shared/components/ripple";

export function PickerButton({ children, ...props }: ComponentProps<"button">) {
  const { handlers, ripple } = useRipple<HTMLButtonElement>(props);

  return (
    <button type="button" {...props} {...handlers}>
      {ripple}
      {children}
    </button>
  );
}

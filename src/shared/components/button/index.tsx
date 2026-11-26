import type { ComponentPropsWithRef, MouseEventHandler, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { withTooltip } from "#/shared/components/tooltip";
import type { TooltipProps } from "#/shared/components/tooltip";

const buttonBem = BEMHelper("button");

type NativeButtonProps = Omit<ComponentPropsWithRef<"button">, "aria-pressed" | "color">;

export type ButtonSize = "extra-small" | "small" | "medium" | "large" | "extra-large";

export type ButtonColor = "elevated" | "filled" | "tonal" | "outlined" | "text";

interface ButtonOptions extends NativeButtonProps {
  color?: ButtonColor;
  icon?: ReactNode;
  selected?: boolean;
  size?: ButtonSize;
}

export type ButtonProps = ButtonOptions & TooltipProps;

function ButtonBase({
  "aria-disabled": ariaDisabled,
  children,
  className,
  color = "filled",
  disabled,
  icon,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  selected,
  size = "small",
  type = "button",
  ...buttonProps
}: ButtonOptions) {
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled,
    "aria-disabled": ariaDisabled,
    onBlur,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });
  const ariaDisabledState = ariaDisabled === true || ariaDisabled === "true";
  const handleClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    if (disabled || ariaDisabledState) {
      event.preventDefault();
      event.stopPropagation();

      return;
    }

    onClick?.(event);
  };

  return (
    <button
      {...buttonProps}
      {...handlers}
      aria-disabled={ariaDisabled}
      aria-pressed={selected}
      {...buttonBem({
        modifiers: [`color-${color}`, `size-${size}`],
        extra: className ?? "",
      })}
      disabled={disabled}
      onClick={handleClick}
      type={type}
    >
      {ripple}
      {icon && (
        <span {...buttonBem({ element: "icon" })} aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </button>
  );
}

export const Button = withTooltip(ButtonBase);

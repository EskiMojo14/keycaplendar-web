import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";

const iconButtonBem = BEMHelper("icon-button");

export type IconButtonColor = "filled" | "tonal" | "outlined" | "standard";
export type IconButtonSize = "extra-small" | "small" | "medium" | "large" | "extra-large";
export type IconButtonShape = "round" | "square";
export type IconButtonWidth = "narrow" | "default" | "wide";

type IconButtonName =
  | { "aria-label": string; "aria-labelledby"?: string }
  | { "aria-label"?: string; "aria-labelledby": string };

type NativeIconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-pressed" | "children" | "color"
>;

interface IconButtonOptions extends NativeIconButtonProps {
  color?: IconButtonColor;
  icon: ReactNode;
  selected?: boolean;
  shape?: IconButtonShape;
  size?: IconButtonSize;
  width?: IconButtonWidth;
}

export type IconButtonProps = IconButtonOptions & IconButtonName;

export function IconButton({
  "aria-disabled": ariaDisabled,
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
  shape = "round",
  size = "small",
  title,
  type = "button",
  width = "default",
  ...buttonProps
}: IconButtonProps) {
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
      {...iconButtonBem({
        modifiers: [`color-${color}`, `shape-${shape}`, `size-${size}`, `width-${width}`],
        extra: className ?? "",
      })}
      disabled={disabled}
      onClick={handleClick}
      title={title ?? buttonProps["aria-label"]}
      type={type}
    >
      {ripple}
      <span {...iconButtonBem({ element: "icon" })} aria-hidden="true">
        {icon}
      </span>
    </button>
  );
}

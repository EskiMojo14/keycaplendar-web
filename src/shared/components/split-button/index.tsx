import { useEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/button";
import type { ButtonColor, ButtonSize } from "#/shared/components/button";
import { IconButton } from "#/shared/components/icon-button";
import { Menu } from "#/shared/components/menu";
import type { MenuProps, MenuTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import type { TooltipProps } from "#/shared/components/tooltip";

const splitBem = BEMHelper("split-button");

export type SplitButtonColor = Exclude<ButtonColor, "text">;

interface SplitButtonOptions extends Omit<
  ComponentPropsWithRef<"button">,
  "children" | "color" | "aria-pressed"
> {
  children: ReactNode;
  color?: SplitButtonColor;
  icon?: ReactNode;
  menu: ReactNode;
  menuLabel: string;
  menuAlign?: MenuProps["align"];
  size?: ButtonSize;
}

export type SplitButtonProps = SplitButtonOptions & TooltipProps;

export function SplitButton({
  children,
  className,
  color = "filled",
  dir,
  disabled,
  icon,
  menu,
  menuLabel,
  menuAlign = "end",
  size = "small",
  style,
  ...buttonProps
}: SplitButtonProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const ariaDisabled = buttonProps["aria-disabled"];
  const blocked = disabled || ariaDisabled === true || ariaDisabled === "true";

  useEffect(() => {
    // Browser support may still be loading when a disabled split button first mounts.
    if (blocked) menuRef.current?.hidePopover?.();
  }, [blocked]);

  function renderTrigger(props: MenuTriggerProps) {
    return (
      <IconButton
        {...props}
        {...splitBem({ element: "trailing", extra: props.className })}
        aria-disabled={ariaDisabled}
        aria-label={menuLabel}
        color={color === "elevated" ? "standard" : color}
        disabled={disabled}
        icon={
          <span {...splitBem({ element: "indicator" })} data-motion="standard">
            <MdSymbol>keyboard_arrow_down</MdSymbol>
          </span>
        }
        size={size}
      />
    );
  }

  return (
    <fieldset
      {...splitBem({ modifiers: [`color-${color}`, `size-${size}`], extra: className ?? "" })}
      dir={dir}
      style={style}
    >
      <Button
        {...buttonProps}
        {...splitBem({ element: "leading" })}
        color={color}
        disabled={disabled}
        icon={icon}
        size={size}
      >
        {children}
      </Button>
      <Menu align={menuAlign} dir={dir} ref={menuRef} trigger={renderTrigger}>
        {menu}
      </Menu>
    </fieldset>
  );
}

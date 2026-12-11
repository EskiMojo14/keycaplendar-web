import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import type { ButtonProps } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import type { FabSize } from "#/shared/components/buttons/fab";
import { Menu } from "#/shared/components/menu";
import type { MenuColor, MenuTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen } from "#/shared/lib/popover";

const bem = BEMHelper("fab-menu");
const itemBem = BEMHelper("fab-menu-item");

export interface FabMenuProps {
  "aria-label": string;
  icon: ReactNode;
  color?: "primary" | "secondary" | "tertiary";
  size?: FabSize;
  disabled?: boolean;
  className?: string;
  mobileMenu: ReactNode;
  webMenu: ReactNode;
  menuColor?: MenuColor;
  menuAlign?: "start" | "end";
}

type FabMenuItemButtonProps<Props> = Props extends ButtonProps
  ? Omit<Props, "color" | "size" | "role" | "tabIndex" | "selected">
  : never;

export type FabMenuItemProps = FabMenuItemButtonProps<ButtonProps>;

export function FabMenuItem({ className, disabled, ...props }: FabMenuItemProps) {
  return (
    <Button
      {...props}
      {...itemBem({ extra: className ?? "" })}
      color="tonal"
      size="medium"
      role="menuitem"
      tabIndex={-1}
      aria-disabled={disabled || props["aria-disabled"]}
    />
  );
}

export function FabMenu({
  color = "primary",
  icon,
  mobileMenu,
  webMenu,
  menuColor = "standard",
  menuAlign = "end",
  size = "baseline",
  className,
  disabled,
  "aria-label": label,
}: FabMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Keep this aligned with --phone in shared/styles/breakpoints.css.
    const media = matchMedia("(max-width: 599px)");
    const closeOnBreakpointChange = () => {
      const menu = menuRef.current;
      if (!menu || !isPopoverOpen(menu)) return;
      triggerRef.current?.focus();
      menu.hidePopover();
    };
    media.addEventListener("change", closeOnBreakpointChange);
    return () => media.removeEventListener("change", closeOnBreakpointChange);
  }, []);

  const renderTrigger = (triggerProps: MenuTriggerProps) => (
    <Fab
      {...triggerProps}
      ref={mergeRefs(triggerProps.ref, triggerRef)}
      aria-label={label}
      disabled={disabled}
      color={`${color}-container`}
      size={size}
      icon={
        <>
          <span {...bem({ element: "open-icon" })}>{icon}</span>
          <span {...bem({ element: "close-icon" })}>
            <MdSymbol>close</MdSymbol>
          </span>
        </>
      }
    />
  );

  return (
    <div {...bem({ modifiers: [`size-${size}`], extra: className ?? "" })}>
      <Menu
        ref={menuRef}
        className={bem({ element: "menu", modifiers: [color] }).className}
        align={menuAlign}
        color={menuColor}
        trigger={renderTrigger}
      >
        <div {...bem({ element: "mobile-items" })}>{mobileMenu}</div>
        <div {...bem({ element: "web-items" })}>{webMenu}</div>
      </Menu>
    </div>
  );
}

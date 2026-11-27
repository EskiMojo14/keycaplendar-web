import { createLink } from "@tanstack/react-router";
import type { ComponentPropsWithRef, MouseEventHandler, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";

const navigationBem = BEMHelper("navigation-rail");
const layoutBem = BEMHelper("navigation-rail-layout");

export interface NavigationRailProps extends ComponentPropsWithRef<"nav"> {
  logo?: ReactNode;
  fab?: ReactNode;
}

export function NavigationRail({ children, className, logo, fab, ...props }: NavigationRailProps) {
  return (
    <nav {...props} {...navigationBem({ extra: className })}>
      {logo && <div {...navigationBem({ element: "logo" })}>{logo}</div>}
      {fab != null && <div {...navigationBem({ element: "fab" })}>{fab}</div>}
      <ul {...navigationBem({ element: "list" })}>{children}</ul>
    </nav>
  );
}

export interface NavigationRailLayoutProps extends ComponentPropsWithRef<"div"> {
  navigation: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  contentProps?: Omit<ComponentPropsWithRef<"main">, "children">;
}

export function NavigationRailLayout({
  navigation,
  header,
  footer,
  children,
  className,
  contentProps,
  ...props
}: NavigationRailLayoutProps) {
  return (
    <div {...props} {...layoutBem({ extra: className })}>
      {navigation}
      <div {...layoutBem({ element: "content" })}>
        {header}
        <main
          {...contentProps}
          {...layoutBem({ element: "main", extra: contentProps?.className })}
          tabIndex={contentProps?.tabIndex ?? 0}
        >
          {children}
        </main>
        {footer}
      </div>
    </div>
  );
}

export interface ExternalLinkNavigationItemProps extends Omit<
  ComponentPropsWithRef<"a">,
  "children"
> {
  children: string;
  icon: ReactNode;
  disabled?: boolean;
}

export function ExternalLinkNavigationItem({
  "aria-disabled": ariaDisabled,
  children,
  className,
  disabled,
  href,
  icon,
  onAuxClick,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  role,
  tabIndex,
  ...props
}: ExternalLinkNavigationItemProps) {
  const isDisabled = disabled || ariaDisabled === true || ariaDisabled === "true";
  const { handlers, ripple } = useRipple<HTMLAnchorElement>({
    disabled: isDisabled,
    onBlur,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  return (
    <li {...navigationBem({ element: "item" })}>
      <a
        {...props}
        {...handlers}
        {...navigationBem({ element: "link", extra: className })}
        aria-disabled={isDisabled || ariaDisabled}
        href={isDisabled ? undefined : href}
        onAuxClick={isDisabled ? handleClick : onAuxClick}
        onClick={handleClick}
        role={isDisabled ? "link" : role}
        tabIndex={disabled ? -1 : (tabIndex ?? (isDisabled ? 0 : undefined))}
      >
        <span {...navigationBem({ element: "indicator" })}>
          {ripple}
          <span {...navigationBem({ element: "icon" })} aria-hidden="true">
            {icon}
          </span>
          <span {...navigationBem({ element: "label" })}>{children}</span>
        </span>
      </a>
    </li>
  );
}

export const InternalLinkNavigationItem = createLink(ExternalLinkNavigationItem);

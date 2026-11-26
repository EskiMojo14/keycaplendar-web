/*
 * Adapted from EskiMojo14/eskimojo at 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see LICENSE.
 */
import { createLink } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  ComponentPropsWithoutRef,
  CSSProperties,
  KeyboardEvent,
  ReactNode,
} from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";

const tabsBem = BEMHelper("tabs");

interface TabsAppearance {
  variant?: "primary" | "secondary";
  responsive?: boolean;
}

type TabsLabel = { "aria-label": string } | { "aria-labelledby": string };
type TabsOrientation = "horizontal" | "vertical";
type TabListStyle = CSSProperties & { "--tabs-active-label": string };

interface TabContentProps {
  icon?: ReactNode;
  children?: ReactNode;
}

function TabContent({ icon, children }: TabContentProps) {
  return (
    <span {...tabsBem({ element: "content" })}>
      {icon && (
        <span {...tabsBem({ element: "icon" })} aria-hidden="true">
          {icon}
        </span>
      )}
      <span {...tabsBem({ element: "label" })}>{children}</span>
    </span>
  );
}

export type TabNavProps = ComponentPropsWithoutRef<"nav"> &
  TabsAppearance &
  TabsLabel & { orientation?: TabsOrientation };

export function TabNav({
  variant = "primary",
  orientation = "horizontal",
  responsive = false,
  className,
  children,
  ...props
}: TabNavProps) {
  const anchorId = useId().replaceAll(":", "");
  const listStyle: TabListStyle = { "--tabs-active-label": `--tabs-label-${anchorId}` };

  return (
    <nav
      {...props}
      {...tabsBem({
        modifiers: [`variant-${variant}`, ...(responsive ? ["responsive"] : [])],
        extra: className,
      })}
    >
      <div {...tabsBem({ element: "list" })} data-orientation={orientation} style={listStyle}>
        {children}
      </div>
    </nav>
  );
}

export interface ExternalLinkTabProps extends ComponentPropsWithRef<"a"> {
  icon?: ReactNode;
  disabled?: boolean;
}

export function ExternalLinkTab({
  "aria-disabled": ariaDisabled,
  className,
  children,
  disabled,
  href,
  icon,
  onAuxClick,
  onClick,
  role,
  tabIndex,
  ...props
}: ExternalLinkTabProps) {
  const isDisabled = disabled || ariaDisabled === true || ariaDisabled === "true";
  const { handlers, ripple } = useRipple<HTMLAnchorElement>({ ...props, disabled: isDisabled });
  const handleClick: ExternalLinkTabProps["onClick"] = (event) => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    onClick?.(event);
  };

  return (
    <a
      {...props}
      {...handlers}
      {...tabsBem({ element: "tab", extra: className })}
      aria-disabled={isDisabled || ariaDisabled}
      href={isDisabled ? undefined : href}
      onAuxClick={isDisabled ? handleClick : onAuxClick}
      onClick={handleClick}
      role={isDisabled ? "link" : role}
      tabIndex={disabled ? -1 : (tabIndex ?? (isDisabled ? 0 : undefined))}
    >
      {ripple}
      <TabContent icon={icon}>{children}</TabContent>
    </a>
  );
}

export const InternalLinkTab = createLink(ExternalLinkTab);

interface TabsContextValue {
  value: string | undefined;
  select: (value: string) => void;
  idFor: (value: string, part: "tab" | "panel") => string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const context = useContext(TabsContext);

  if (!context) throw new Error("Tab components must be rendered inside Tabs.");
  return context;
}

export type TabsProps = Omit<ComponentPropsWithoutRef<"div">, "defaultValue" | "onChange"> &
  TabsAppearance & {
    onValueChange?: (value: string) => void;
    children: ReactNode;
  } & ({ value: string; defaultValue?: never } | { defaultValue: string; value?: never });

export function Tabs({
  value: controlledValue,
  defaultValue,
  onValueChange,
  variant = "primary",
  responsive = false,
  className,
  children,
  ...props
}: TabsProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const value = controlledValue ?? uncontrolledValue;
  const id = useId().replaceAll(":", "");
  const context: TabsContextValue = {
    value,
    select: (nextValue) => {
      if (nextValue === value) return;
      if (controlledValue === undefined) setUncontrolledValue(nextValue);
      onValueChange?.(nextValue);
    },
    idFor: (tabValue, part) => `tabs-${id}-${encodeURIComponent(tabValue)}-${part}`,
  };

  return (
    <TabsContext value={context}>
      <div
        {...props}
        {...tabsBem({
          modifiers: [`variant-${variant}`, ...(responsive ? ["responsive"] : [])],
          extra: className,
        })}
      >
        {children}
      </div>
    </TabsContext>
  );
}

export type TabListProps = Omit<ComponentPropsWithoutRef<"div">, "role"> &
  TabsLabel & { orientation?: TabsOrientation };

function availableTabs(list: HTMLDivElement) {
  return [...list.querySelectorAll<HTMLButtonElement>(":scope > [role='tab']")].filter(
    (tab) =>
      !tab.matches(':disabled, [aria-disabled="true"], [hidden], [inert], [inert] *') &&
      tab.checkVisibility({ visibilityProperty: true }),
  );
}

function revealTab(list: HTMLDivElement, tab: HTMLElement) {
  const listRect = list.getBoundingClientRect();
  const tabRect = tab.getBoundingClientRect();
  const startX = listRect.left + list.clientLeft;
  const endX = startX + list.clientWidth;
  const startY = listRect.top + list.clientTop;
  const endY = startY + list.clientHeight;
  const left = tabRect.left < startX ? tabRect.left - startX : Math.max(0, tabRect.right - endX);
  const top = tabRect.top < startY ? tabRect.top - startY : Math.max(0, tabRect.bottom - endY);

  // scrollIntoView also changes the browser's sequential focus starting point.
  list.scrollBy({ left, top, behavior: "instant" });
}

export function TabList({
  orientation = "horizontal",
  className,
  style,
  onKeyDown,
  ...props
}: TabListProps) {
  const { select } = useTabsContext();
  const listRef = useRef<HTMLDivElement>(null);
  const anchorId = useId().replaceAll(":", "");
  const listStyle: TabListStyle = { ...style, "--tabs-active-label": `--tabs-label-${anchorId}` };

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const originalTabIndexes = new Map<HTMLElement, string | null>();
    let previousSelected: HTMLElement | undefined;

    const synchronizeTabStops = () => {
      const tabs = [...list.querySelectorAll<HTMLElement>(":scope > [role='tab']")];

      for (const tab of tabs) {
        if (!originalTabIndexes.has(tab)) {
          originalTabIndexes.set(tab, tab.getAttribute("tabindex"));
        }
      }

      const available = availableTabs(list);
      const selected = available.find((tab) => tab.getAttribute("aria-selected") === "true");
      const tabStop = selected ?? available[0];

      for (const tab of tabs) tab.tabIndex = tab === tabStop ? 0 : -1;

      if (selected && selected !== previousSelected) {
        revealTab(list, selected);
      }
      previousSelected = selected;
    };

    synchronizeTabStops();
    const observer = new MutationObserver(synchronizeTabStops);
    observer.observe(list, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "hidden", "inert", "aria-selected"],
    });

    return () => {
      observer.disconnect();
      for (const [tab, tabIndex] of originalTabIndexes) {
        if (tabIndex === null) tab.removeAttribute("tabindex");
        else tab.setAttribute("tabindex", tabIndex);
      }
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;

    const list = event.currentTarget;
    const current = event.target;
    if (!(current instanceof HTMLButtonElement)) return;
    const tabs = availableTabs(list);
    const index = tabs.indexOf(current);
    if (index === -1) return;
    const rtl = getComputedStyle(list).direction === "rtl";
    let next: HTMLButtonElement | undefined;

    switch (event.key) {
      case "ArrowRight":
        if (orientation === "horizontal")
          next = tabs[(index + (rtl ? -1 : 1) + tabs.length) % tabs.length];
        break;
      case "ArrowLeft":
        if (orientation === "horizontal")
          next = tabs[(index + (rtl ? 1 : -1) + tabs.length) % tabs.length];
        break;
      case "ArrowDown":
        if (orientation === "vertical") next = tabs[(index + 1) % tabs.length];
        break;
      case "ArrowUp":
        if (orientation === "vertical") next = tabs[(index - 1 + tabs.length) % tabs.length];
        break;
      case "Home":
        next = tabs[0];
        break;
      case "End":
        next = tabs.at(-1);
        break;
      default:
        return;
    }

    if (!next) return;
    event.preventDefault();
    next.focus({ preventScroll: true });
    const nextValue = next.dataset.value;
    if (nextValue !== undefined) select(nextValue);
    revealTab(list, next);
  }

  return (
    <div
      {...props}
      {...tabsBem({ element: "list", extra: className })}
      ref={listRef}
      role="tablist"
      tabIndex={-1}
      aria-orientation={orientation}
      data-orientation={orientation}
      style={listStyle}
      onKeyDown={handleKeyDown}
    />
  );
}

export interface TabProps extends Omit<ComponentPropsWithRef<"button">, "role" | "value"> {
  value: string;
  icon?: ReactNode;
}

export function Tab({ value, icon, className, children, onClick, ...props }: TabProps) {
  const context = useTabsContext();
  const { handlers, ripple } = useRipple<HTMLButtonElement>(props);
  const selected = context.value === value;
  const disabled =
    props.disabled || props["aria-disabled"] === true || props["aria-disabled"] === "true";

  return (
    <button
      {...props}
      {...handlers}
      {...tabsBem({ element: "tab", extra: className })}
      id={context.idFor(value, "tab")}
      type="button"
      role="tab"
      data-value={value}
      aria-selected={selected}
      aria-controls={context.idFor(value, "panel")}
      tabIndex={selected ? 0 : -1}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.(event);
        if (!event.defaultPrevented) context.select(value);
      }}
    >
      {ripple}
      <TabContent icon={icon}>{children}</TabContent>
    </button>
  );
}

export interface TabPanelProps extends Omit<ComponentPropsWithRef<"div">, "role"> {
  value: string;
}

export function TabPanel({ value, className, ...props }: TabPanelProps) {
  const context = useTabsContext();
  const selected = context.value === value;

  return (
    <div
      {...props}
      {...tabsBem({ element: "panel", extra: className })}
      id={context.idFor(value, "panel")}
      role="tabpanel"
      aria-labelledby={context.idFor(value, "tab")}
      hidden={!selected}
      tabIndex={selected ? (props.tabIndex ?? 0) : undefined}
    />
  );
}

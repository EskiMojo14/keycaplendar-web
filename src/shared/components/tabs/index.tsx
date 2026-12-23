/*
 * Adapted from EskiMojo14/eskimojo at 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import {
  createContext,
  Suspense,
  cloneElement,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ComponentPropsWithRef,
  ComponentPropsWithoutRef,
  CSSProperties,
  KeyboardEvent,
  ReactElement,
  ReactNode,
} from "react";
import { FocusScope, useFocusManager } from "react-aria/FocusScope";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";

import { LoadingPlaceholder } from "#/shared/components/loading-indicator";
import { useRipple } from "#/shared/components/ripple";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { useHapticFeedback, type TriggerHaptic } from "#/shared/lib/feedback/haptics";
import { useSoundEffect, type PlaySoundEffect } from "#/shared/lib/feedback/sounds";
import { isLinkNavigationClick } from "#/shared/lib/links";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";
import { revealTab } from "./scroll";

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
      <WillEmphasize>{children}</WillEmphasize>
    </span>
  );
}

export type TabNavProps = ComponentPropsWithoutRef<"nav"> &
  TabsAppearance &
  TabsLabel & { orientation?: TabsOrientation; panelId?: string };

export function TabNav({
  variant = "primary",
  orientation = "horizontal",
  responsive = false,
  panelId,
  className,
  children,
  ...props
}: TabNavProps) {
  const anchorId = useId().replaceAll(":", "");
  const listStyle: TabListStyle = { "--tabs-active-label": `--tabs-label-${anchorId}` };
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;

    const synchronizeNavigation = () => {
      synchronizeScrollability(list);
      const current = list.querySelector<HTMLElement>(':scope > [aria-current="page"]');
      if (current) revealTab(list, current);
    };
    synchronizeNavigation();
    const resizeObserver = new ResizeObserver(synchronizeNavigation);
    resizeObserver.observe(list);
    const mutationObserver = new MutationObserver((mutations) => {
      const tabsChanged = mutations.some(
        (mutation) =>
          (mutation.type === "childList" && mutation.target === list) ||
          (mutation.type === "attributes" && mutation.target.parentElement === list),
      );
      if (tabsChanged) synchronizeNavigation();
    });
    mutationObserver.observe(list, {
      attributes: true,
      attributeFilter: ["aria-current"],
      childList: true,
      subtree: true,
    });

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

  return (
    <nav
      {...props}
      data-tabs-panel={panelId}
      {...tabsBem({
        modifiers: [`variant-${variant}`, ...(responsive ? ["responsive"] : [])],
        extra: className,
      })}
    >
      <div
        {...tabsBem({ element: "list" })}
        ref={listRef}
        data-orientation={orientation}
        style={listStyle}
      >
        {children}
      </div>
    </nav>
  );
}

export interface ExternalLinkTabProps extends ComponentPropsWithRef<"a"> {
  icon?: ReactNode;
  disabled?: boolean;
}

function ExternalLinkTabBase({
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

function playNavigationFeedback(
  event: Parameters<NonNullable<ExternalLinkTabProps["onClick"]>>[0],
  playSoundEffect: PlaySoundEffect,
  triggerHaptic: TriggerHaptic,
) {
  if (event.defaultPrevented || !isLinkNavigationClick(event)) return;
  triggerHaptic("selection");
  playSoundEffect("navigate");
}

export function ExternalLinkTab(props: ExternalLinkTabProps) {
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const handleClick: ExternalLinkTabProps["onClick"] = (event) => {
    props.onClick?.(event);
    playNavigationFeedback(event, playSoundEffect, triggerHaptic);
  };
  return <ExternalLinkTabBase {...props} onClick={handleClick} />;
}

const RouterLinkTab = createLink(ExternalLinkTabBase);

type InternalLinkTabComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<typeof ExternalLinkTabBase, TRouter, TFrom, TTo, TMaskFrom, TMaskTo>,
) => ReactElement;

function InternalLinkTabImplementation<
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(props: LinkComponentProps<typeof ExternalLinkTabBase, TRouter, TFrom, TTo, TMaskFrom, TMaskTo>) {
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const handleClick: ExternalLinkTabProps["onClick"] = (event) => {
    props.onClick?.(event);
    playNavigationFeedback(event, playSoundEffect, triggerHaptic);
  };
  const link = <RouterLinkTab {...props} />;
  return cloneElement(link, { onClick: handleClick });
}

export const InternalLinkTab: InternalLinkTabComponent = InternalLinkTabImplementation;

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

export type TabsProps = Omit<ComponentPropsWithRef<"div">, "defaultValue" | "onChange"> &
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
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const value = controlledValue ?? uncontrolledValue;
  const id = useId().replaceAll(":", "");
  const context: TabsContextValue = {
    value,
    select: (nextValue) => {
      if (nextValue === value) return;
      triggerHaptic("selection");
      playSoundEffect("navigate");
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

function isAvailableTab(tab: Element) {
  return (
    !tab.matches(':disabled, [aria-disabled="true"], [hidden], [inert], [inert] *') &&
    tab.checkVisibility({ visibilityProperty: true })
  );
}

function updateTabStops(list: HTMLDivElement, focused: EventTarget | null = null) {
  const tabs = [...list.querySelectorAll<HTMLButtonElement>(":scope > [role='tab']")];
  const available = tabs.filter(isAvailableTab);
  const selected = available.find((tab) => tab.getAttribute("aria-selected") === "true");
  const tabStop = available.find((tab) => tab === focused) ?? selected ?? available[0];
  for (const tab of tabs) tab.tabIndex = tab === tabStop ? 0 : -1;
  return selected;
}

function synchronizeScrollability(list: HTMLDivElement) {
  if (list.dataset.orientation !== "horizontal") {
    list.removeAttribute("data-scrollable");
    return;
  }
  list.toggleAttribute("data-scrollable", list.scrollWidth > list.clientWidth);
}

export function TabList(props: TabListProps) {
  return (
    <FocusScope>
      <LocalTabList {...props} />
    </FocusScope>
  );
}

function LocalTabList({
  orientation = "horizontal",
  className,
  style,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: TabListProps) {
  useTabsContext();
  const focusManager = useFocusManager();
  const listRef = useRef<HTMLDivElement>(null);
  const anchorId = useId().replaceAll(":", "");
  const listStyle: TabListStyle = { ...style, "--tabs-active-label": `--tabs-label-${anchorId}` };

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const originalTabIndexes = new Map<HTMLElement, string | null>();
    let previousSelected: HTMLElement | undefined;

    const synchronizeTabStops = () => {
      synchronizeScrollability(list);
      for (const tab of list.querySelectorAll<HTMLElement>(":scope > [role='tab']")) {
        if (!originalTabIndexes.has(tab)) {
          originalTabIndexes.set(tab, tab.getAttribute("tabindex"));
        }
      }
      const selected = updateTabStops(list, list.ownerDocument.activeElement);
      if (selected && selected !== previousSelected) {
        revealTab(list, selected);
      }
      previousSelected = selected;
    };

    synchronizeTabStops();
    const resizeObserver = new ResizeObserver(() => synchronizeScrollability(list));
    resizeObserver.observe(list);
    const observer = new MutationObserver(synchronizeTabStops);
    observer.observe(list, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "hidden", "inert", "aria-selected"],
    });

    return () => {
      resizeObserver.disconnect();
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
    const accept = (tab: Element) =>
      tab.parentElement === list && tab.getAttribute("role") === "tab" && isAvailableTab(tab);
    if (!(event.target instanceof HTMLElement) || !accept(event.target) || !focusManager) return;
    const options = { accept, wrap: true };
    const rtl = orientation === "horizontal" && getComputedStyle(list).direction === "rtl";
    const forward = orientation === "vertical" ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
    const backward = orientation === "vertical" ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    const { key } = event;
    if (key !== "Home" && key !== "End" && key !== forward && key !== backward) return;

    event.preventDefault();
    if (key === "Home") focusManager.focusFirst(options);
    else if (key === "End") focusManager.focusLast(options);
    else if (key === forward) focusManager.focusNext(options);
    else focusManager.focusPrevious(options);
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
      onFocus={(event) => {
        onFocus?.(event);
        updateTabStops(event.currentTarget, event.target);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        if (!event.currentTarget.contains(event.relatedTarget)) updateTabStops(event.currentTarget);
      }}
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

export interface TabPanelsProps extends ComponentPropsWithRef<"div"> {
  /**
   * Content after the panels, outside a route panel's content inset, such as
   * the footer of panels that are also a scrolling pane.
   */
  footer?: ReactNode;
}

export function TabPanels({ children, className, ref, footer, ...props }: TabPanelsProps) {
  const context = useContext(TabsContext);
  if (context) {
    return (
      <LocalTabPanels {...props} className={className} ref={ref} footer={footer}>
        {children}
      </LocalTabPanels>
    );
  }
  return (
    <div {...props} {...tabsBem({ element: "panels", extra: className })} ref={ref}>
      <div {...tabsBem({ element: "route-panel" })}>
        <Suspense fallback={<LoadingPlaceholder label={copy.loading} />}>{children}</Suspense>
      </div>
      {footer}
    </div>
  );
}

function LocalTabPanels({ children, className, ref, footer, ...props }: TabPanelsProps) {
  const context = useTabsContext();
  // Keep the outgoing panel rendered until the scoped transition captures it.
  const [displayedValue, setDisplayedValue] = useState(context.value);
  const requestedValue = useRef(context.value);
  const scopeRef = useRef<HTMLDivElement>(null);
  const transitionRef = useRef<ViewTransition | null>(null);
  const generationRef = useRef(0);
  const { value, idFor } = context;
  const mergedRef = useMemo(() => mergeRefs(scopeRef, ref), [ref]);

  useEffect(
    () => () => {
      generationRef.current += 1;
      transitionRef.current?.skipTransition();
    },
    [],
  );

  useLayoutEffect(() => {
    if (requestedValue.current === value) return;
    requestedValue.current = value;
    const generation = ++generationRef.current;
    transitionRef.current?.skipTransition();
    transitionRef.current = null;
    if (displayedValue === value) return;

    const scope = scopeRef.current;
    const previousTab =
      displayedValue === undefined
        ? null
        : scope?.ownerDocument.getElementById(idFor(displayedValue, "tab"));
    const nextTab =
      value === undefined ? null : scope?.ownerDocument.getElementById(idFor(value, "tab"));
    const list = previousTab?.parentElement;

    if (
      !scope?.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !previousTab ||
      !nextTab ||
      !list ||
      nextTab.parentElement !== list
    ) {
      if (scope?.contains(scope.ownerDocument.activeElement)) {
        nextTab?.focus({ preventScroll: true });
      }
      setDisplayedValue(value);
      return;
    }

    const tabs = [...list.querySelectorAll(":scope > [role='tab']")];
    const forward = tabs.indexOf(nextTab) > tabs.indexOf(previousTab);
    const types = [forward ? "tabs-forward" : "tabs-backward"];
    if (list.getAttribute("aria-orientation") === "vertical") types.push("tabs-vertical");

    const transition = scope.startViewTransition({
      types,
      update: () => {
        if (generationRef.current !== generation) return;
        const hadPanelFocus = scope.contains(scope.ownerDocument.activeElement);
        flushSync(() => setDisplayedValue(value));
        if (hadPanelFocus) nextTab.focus({ preventScroll: true });
      },
    });
    transitionRef.current = transition;

    void transition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Tab panel view transition could not start.", error);
      }
    });
    const clearTransition = () => {
      if (transitionRef.current === transition) transitionRef.current = null;
    };
    void Promise.all([transition.updateCallbackDone, transition.finished]).then(
      clearTransition,
      (error: unknown) => {
        console.error("Tab panel view transition update failed.", error);
        clearTransition();
      },
    );
  }, [value, displayedValue, idFor]);

  return (
    <div {...props} {...tabsBem({ element: "panels", extra: className })} ref={mergedRef}>
      <TabsContext value={{ ...context, value: displayedValue }}>{children}</TabsContext>
      {footer}
    </div>
  );
}

export interface TabPanelProps extends Omit<ComponentPropsWithRef<"div">, "role"> {
  value: string;
}

export function TabPanel({ value, className, children, ...props }: TabPanelProps) {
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
    >
      <Suspense fallback={<LoadingPlaceholder label={copy.loading} />}>{children}</Suspense>
    </div>
  );
}

import { createLink } from "@tanstack/react-router";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { mergeRefs } from "#/shared/lib/merge-refs";

const navigationBem = BEMHelper("navigation-rail");
const layoutBem = BEMHelper("navigation-rail-layout");

export interface NavigationRailProps extends ComponentPropsWithRef<"nav"> {
  logo?: ReactNode;
  fab?: ReactNode;
}

interface NavigationFabState {
  source: ReactNode;
  rendered: ReactNode;
  outgoing: ReactNode;
  version: number;
}

export function NavigationRail({
  children,
  className,
  logo,
  fab,
  ref,
  ...props
}: NavigationRailProps) {
  const navigationRef = useRef<HTMLElement>(null);
  const mergedRef = useMemo(() => mergeRefs(navigationRef, ref), [ref]);
  const fabRef = useRef<HTMLDivElement>(null);
  const incomingRef = useRef<HTMLDivElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const [fabState, setFabState] = useState<NavigationFabState>({
    source: fab,
    rendered: fab,
    outgoing: null,
    version: 0,
  });
  const hasFab = fab != null;

  useEffect(() => {
    const navigation = navigationRef.current;
    if (!navigation) return undefined;
    const updateSize = () => {
      navigation.style.setProperty(
        "--navigation-rail-block-size",
        `${navigation.getBoundingClientRect().height}px`,
      );
    };
    const observer = new ResizeObserver(updateSize);
    observer.observe(navigation);
    updateSize();
    return () => {
      observer.disconnect();
      navigation.style.removeProperty("--navigation-rail-block-size");
    };
  }, []);

  // Keep the outgoing node until its visual exit finishes.
  if (fabState.source !== fab) {
    const swapping = hasFab && fabState.source != null;
    setFabState({
      source: fab,
      rendered: hasFab ? fab : fabState.rendered,
      outgoing: swapping ? fabState.rendered : null,
      version: fabState.version + (swapping ? 1 : 0),
    });
  }

  useEffect(() => {
    if (hasFab && !outgoingRef.current) return undefined;
    const version = fabState.version;
    const animations = fabRef.current?.getAnimations() ?? [];
    animations.push(...(incomingRef.current?.getAnimations() ?? []));
    animations.push(...(outgoingRef.current?.getAnimations() ?? []));
    let cancelled = false;
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!cancelled) {
        setFabState((state) =>
          state.version === version
            ? { ...state, rendered: hasFab ? state.rendered : null, outgoing: null }
            : state,
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasFab, fabState.version]);

  return (
    <nav {...props} ref={mergedRef} {...navigationBem({ extra: className })}>
      {logo && <div {...navigationBem({ element: "logo" })}>{logo}</div>}
      <div
        ref={fabRef}
        {...navigationBem({ element: "fab" })}
        data-present={hasFab || undefined}
        inert={!hasFab}
        aria-hidden={!hasFab}
      >
        <div {...navigationBem({ element: "fab-content" })}>
          {fabState.outgoing != null && (
            <div
              key={fabState.version - 1}
              ref={outgoingRef}
              {...navigationBem({ element: "fab-item" })}
              data-outgoing
              inert
              aria-hidden
            >
              {fabState.outgoing}
            </div>
          )}
          <div
            key={fabState.version}
            ref={incomingRef}
            {...navigationBem({ element: "fab-item" })}
            data-incoming={fabState.outgoing != null || undefined}
          >
            {fabState.rendered}
          </div>
        </div>
      </div>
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

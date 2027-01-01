import type { PayloadAction } from "@reduxjs/toolkit";
import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import {
  cloneElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ComponentPropsWithRef,
  type MouseEvent,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
} from "react";
import BEMHelper from "react-bem-helper";
import { usePlainLocalSlice } from "use-local-slice";

import { PaneExpectedContext } from "#/shared/components/pane/context";
import { useRipple } from "#/shared/components/ripple";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { useHapticFeedback, type TriggerHaptic } from "#/shared/lib/feedback/haptics";
import { useSoundEffect, type PlaySoundEffect } from "#/shared/lib/feedback/sounds";
import { isLinkNavigationClick } from "#/shared/lib/links";
import { mergeRefs } from "#/shared/lib/merge-refs";

const navigationBem = BEMHelper("navigation-rail");
const layoutBem = BEMHelper("navigation-rail-layout");
// Matches the phone and small-tablet breakpoints in shared/styles/breakpoints.css.
const mobileQuery = "(max-width: 904px)";

function subscribeToMobile(onChange: () => void) {
  const media = matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isMobile() {
  return matchMedia(mobileQuery).matches;
}

function serverIsMobile() {
  return false;
}

export interface NavigationRailProps extends ComponentPropsWithRef<"nav"> {
  fab?: ReactElement | null;
  hideOnMobile?: boolean;
}

type NavigationFab = ReactElement | null | undefined;

/** Keeps a FAB rendered until it has animated out, whether another replaces it or not. */
type NavigationFabState = {
  /** The FAB last passed in, to detect a change. */
  source: NavigationFab;
  /** Increases whenever one FAB replaces another, so each has its own element. */
  version: number;
} & (
  | { phase: "absent" | "present" | "exiting"; rendered: NavigationFab }
  | { phase: "swapping"; rendered: NavigationFab; outgoing: NavigationFab }
);

interface FinishedFabAnimation {
  phase: "swapping" | "exiting";
  version: number;
}

function getInitialFabState(fab: NavigationFab): NavigationFabState {
  return { source: fab, rendered: fab, phase: fab == null ? "absent" : "present", version: 0 };
}

// These use a plain slice: Immer would freeze the elements, including any refs in their props.
const navigationFabReducers = {
  changed(
    state: NavigationFabState,
    { payload: fab }: PayloadAction<NavigationFab>,
  ): NavigationFabState {
    const { source, version, rendered } = state;
    if (fab == null) {
      if (source == null) return { ...state, source: fab };
      return { source: fab, version, phase: "exiting", rendered };
    }
    // A FAB that returns while the last one exits takes over its element.
    if (source == null) return { source: fab, version, phase: "present", rendered: fab };
    return {
      source: fab,
      version: version + 1,
      phase: "swapping",
      rendered: fab,
      outgoing: rendered,
    };
  },
  animationFinished(
    state: NavigationFabState,
    { payload }: PayloadAction<FinishedFabAnimation>,
  ): NavigationFabState {
    const { source, version, phase, rendered } = state;
    // Another change can start before this one's animations finish.
    if (phase !== payload.phase || version !== payload.version) return state;
    if (phase === "exiting") return { source, version, phase: "absent", rendered: null };
    return { source, version, phase: "present", rendered };
  },
};

function updateFabSize(incoming: HTMLDivElement) {
  const stage = incoming.parentElement;
  if (!stage) return;
  stage.style.blockSize = `${incoming.offsetHeight}px`;
}

export function NavigationRail({
  children,
  className,
  fab,
  hideOnMobile = false,
  inert,
  ref,
  ...props
}: NavigationRailProps) {
  const mobile = useSyncExternalStore(subscribeToMobile, isMobile, serverIsMobile);
  const navigationRef = useRef<HTMLElement>(null);
  const mergedRef = useMemo(() => mergeRefs(navigationRef, ref), [ref]);
  const fabRef = useRef<HTMLDivElement>(null);
  const incomingRef = useRef<HTMLDivElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const observeIncoming = useCallback((incoming: HTMLDivElement | null) => {
    incomingRef.current = incoming;
    if (!incoming) return undefined;

    const updateSize = () => {
      if (fabRef.current?.hasAttribute("data-present")) updateFabSize(incoming);
    };
    const observer = new ResizeObserver(updateSize);
    observer.observe(incoming);
    updateSize();
    return () => {
      observer.disconnect();
      incomingRef.current = null;
    };
  }, []);
  const [fabState, fabActions] = usePlainLocalSlice({
    initialState: getInitialFabState(fab),
    reducers: navigationFabReducers,
  });
  const hasFab = fab != null;

  useLayoutEffect(() => {
    if (hasFab && incomingRef.current) updateFabSize(incomingRef.current);
  }, [hasFab]);

  useEffect(() => {
    const navigation = navigationRef.current;
    if (!navigation) return undefined;
    const layout = navigation.parentElement;
    const fabElement = fabRef.current;
    const updateSize = () => {
      const size = `${navigation.getBoundingClientRect().height}px`;
      navigation.style.setProperty("--navigation-rail-block-size", size);
      layout?.style.setProperty("--navigation-rail-block-size", size);
      if (fabElement) {
        // The grid track collapses during exit while its button still paints outside it.
        const fabSize = Math.max(fabElement.offsetHeight, fabElement.scrollHeight);
        layout?.style.setProperty("--navigation-fab-block-size", `${fabSize}px`);
      }
    };
    const observer = new ResizeObserver(updateSize);
    observer.observe(navigation);
    if (fabElement) observer.observe(fabElement);
    updateSize();
    return () => {
      observer.disconnect();
      navigation.style.removeProperty("--navigation-rail-block-size");
      layout?.style.removeProperty("--navigation-rail-block-size");
      layout?.style.removeProperty("--navigation-fab-block-size");
    };
  }, []);

  // Keep the outgoing node until its visual exit finishes.
  if (fabState.source !== fab) {
    fabActions.changed(fab);
  }

  const { phase, version } = fabState;
  useEffect(() => {
    if (phase !== "swapping" && phase !== "exiting") return undefined;
    const animations = fabRef.current?.getAnimations() ?? [];
    animations.push(...(incomingRef.current?.getAnimations() ?? []));
    animations.push(...(outgoingRef.current?.getAnimations() ?? []));
    let cancelled = false;
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!cancelled) fabActions.animationFinished({ phase, version });
    });
    return () => {
      cancelled = true;
    };
  }, [phase, version, fabActions]);

  return (
    <nav
      {...props}
      ref={mergedRef}
      {...navigationBem({ extra: className })}
      data-hidden-mobile={hideOnMobile || undefined}
      inert={inert || (hideOnMobile && mobile)}
    >
      <div
        ref={fabRef}
        {...navigationBem({ element: "fab" })}
        data-present={hasFab || undefined}
        inert={!hasFab}
        aria-hidden={!hasFab}
      >
        <div {...navigationBem({ element: "fab-content" })}>
          <div {...navigationBem({ element: "fab-stage" })}>
            {fabState.phase === "swapping" && (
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
              ref={observeIncoming}
              {...navigationBem({ element: "fab-item" })}
              data-incoming={fabState.phase === "swapping" || undefined}
            >
              {fabState.rendered}
            </div>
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
  contentProps?: Omit<ComponentPropsWithRef<"div">, "children">;
  /** The page is a `Pane`, which holds its own main region and footer. */
  pane?: boolean;
  /** `wide` lets browsing content, such as keyset grids, use more of wide windows. */
  contentWidth?: "default" | "wide";
}

export function NavigationRailLayout({
  navigation,
  header,
  footer,
  children,
  className,
  contentProps,
  pane = false,
  contentWidth = "default",
  ...props
}: NavigationRailLayoutProps) {
  return (
    <div {...props} {...layoutBem({ extra: className })}>
      {navigation}
      <div {...layoutBem({ element: "content" })}>
        {header}
        {/* A role rather than a `main` element, as changing the element would remount the page. */}
        <div
          role={pane ? undefined : "main"}
          {...contentProps}
          {...layoutBem({
            element: "main",
            modifiers: { pane, wide: contentWidth === "wide" },
            extra: contentProps?.className,
          })}
          tabIndex={contentProps?.tabIndex ?? (pane ? undefined : 0)}
        >
          <PaneExpectedContext value={pane}>{children}</PaneExpectedContext>
        </div>
        {!pane && footer}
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

function ExternalLinkNavigationItemBase({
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
          <WillEmphasize {...navigationBem({ element: "label" })}>{children}</WillEmphasize>
        </span>
      </a>
    </li>
  );
}

function playNavigationFeedback(
  event: MouseEvent<HTMLAnchorElement>,
  playSoundEffect: PlaySoundEffect,
  triggerHaptic: TriggerHaptic,
) {
  if (event.defaultPrevented || !isLinkNavigationClick(event)) return;
  triggerHaptic("selection");
  playSoundEffect("navigate");
}

export function ExternalLinkNavigationItem(props: ExternalLinkNavigationItemProps) {
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const onClick = props.onClick;
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    onClick?.(event);
    playNavigationFeedback(event, playSoundEffect, triggerHaptic);
  };
  return <ExternalLinkNavigationItemBase {...props} onClick={handleClick} />;
}

const RouterLinkNavigationItem = createLink(ExternalLinkNavigationItemBase);

type InternalLinkNavigationItemComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<
    typeof ExternalLinkNavigationItemBase,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  >,
) => ReactElement;

function InternalLinkNavigationItemImplementation<
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<
    typeof ExternalLinkNavigationItemBase,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  >,
) {
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const onClick = props.onClick;
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    onClick?.(event);
    playNavigationFeedback(event, playSoundEffect, triggerHaptic);
  };
  const link = <RouterLinkNavigationItem {...props} />;
  return cloneElement(link, { onClick: handleClick });
}

export const InternalLinkNavigationItem: InternalLinkNavigationItemComponent =
  InternalLinkNavigationItemImplementation;

import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import {
  cloneElement,
  useEffect,
  useMemo,
  useRef,
  type ComponentPropsWithRef,
  type MouseEvent,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
} from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { useLocalSlice } from "#/shared/hooks/use-local-slice";
import { triggerHaptic } from "#/shared/lib/haptics";
import { isLinkNavigationClick } from "#/shared/lib/links";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { useSoundEffect, type PlaySoundEffect } from "#/shared/lib/sounds";

const navigationBem = BEMHelper("navigation-rail");
const layoutBem = BEMHelper("navigation-rail-layout");

export interface NavigationRailProps extends ComponentPropsWithRef<"nav"> {
  fab?: ReactNode;
}

interface NavigationFabState {
  source: ReactNode;
  rendered: ReactNode;
  outgoing: ReactNode;
  version: number;
}

interface FabSourceChanged {
  source: ReactNode;
}

interface FabTransitionFinished {
  version: number;
  hasFab: boolean;
}

export function NavigationRail({ children, className, fab, ref, ...props }: NavigationRailProps) {
  const navigationRef = useRef<HTMLElement>(null);
  const mergedRef = useMemo(() => mergeRefs(navigationRef, ref), [ref]);
  const fabRef = useRef<HTMLDivElement>(null);
  const incomingRef = useRef<HTMLDivElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const initialFabState: NavigationFabState = {
    source: fab,
    rendered: fab,
    outgoing: null,
    version: 0,
  };
  const [fabState, fabActions] = useLocalSlice({
    initialState: initialFabState,
    reducers: {
      sourceChanged(state, action: useLocalSlice.PayloadAction<FabSourceChanged>) {
        const source = action.payload.source;
        const hasFab = source != null;
        const swapping = hasFab && state.source != null;
        state.source = source;
        state.outgoing = swapping ? state.rendered : null;
        if (hasFab) state.rendered = source;
        if (swapping) state.version += 1;
      },
      transitionFinished(state, action: useLocalSlice.PayloadAction<FabTransitionFinished>) {
        if (state.version !== action.payload.version) return;
        if (!action.payload.hasFab) state.rendered = null;
        state.outgoing = null;
      },
    },
  });
  const hasFab = fab != null;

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
    fabActions.sourceChanged({ source: fab });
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
        fabActions.transitionFinished({ version, hasFab });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasFab, fabState.version, fabActions]);

  return (
    <nav {...props} ref={mergedRef} {...navigationBem({ extra: className })}>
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
          <span {...navigationBem({ element: "label" })}>{children}</span>
        </span>
      </a>
    </li>
  );
}

function playNavigationFeedback(
  event: MouseEvent<HTMLAnchorElement>,
  playSoundEffect: PlaySoundEffect,
) {
  if (event.defaultPrevented || !isLinkNavigationClick(event)) return;
  triggerHaptic("selection");
  playSoundEffect("navigate");
}

export function ExternalLinkNavigationItem(props: ExternalLinkNavigationItemProps) {
  const playSoundEffect = useSoundEffect();
  const onClick = props.onClick;
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    onClick?.(event);
    playNavigationFeedback(event, playSoundEffect);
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
  const onClick = props.onClick;
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    onClick?.(event);
    playNavigationFeedback(event, playSoundEffect);
  };
  const link = <RouterLinkNavigationItem {...props} />;
  return cloneElement(link, { onClick: handleClick });
}

export const InternalLinkNavigationItem: InternalLinkNavigationItemComponent =
  InternalLinkNavigationItemImplementation;

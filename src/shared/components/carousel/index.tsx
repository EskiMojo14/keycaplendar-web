import { CarouselLayout } from "@kyralabs/m3e-elements/carousel-layout.js";
import { createLink, useRouter } from "@tanstack/react-router";
import type { ActiveLinkOptions, AnyRouter } from "@tanstack/react-router";
import { radEventListeners } from "rad-event-listeners";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  CSSProperties,
  FocusEvent,
  MouseEvent,
  MouseEventHandler,
  PointerEvent,
  ReactNode,
} from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";

const carouselBem = BEMHelper("carousel");

export type CarouselVariant =
  | "multi-browse"
  | "uncontained"
  | "uncontained-multi-aspect"
  | "hero"
  | "centered-hero"
  | "full-screen";

interface CarouselItemContent {
  id: string;
  label: string;
  content: ReactNode;
  /** Width divided by height, for an uncontained multi-aspect carousel. */
  aspectRatio?: number;
}

interface CarouselButtonItem extends CarouselItemContent {
  href?: never;
  to?: never;
  onClick: MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
}

interface CarouselLinkItem extends CarouselItemContent {
  href: string;
  to?: never;
  target?: string;
  rel?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  disabled?: boolean;
}

// Each item can have a different route and updater type; callers validate it with linkOptions.
type RouterLinkOptions = ActiveLinkOptions<"a", AnyRouter, string, string, string, string>;

type CarouselRouterLinkItem = CarouselItemContent &
  Omit<RouterLinkOptions, "href" | "to"> & {
    href?: never;
    to: NonNullable<RouterLinkOptions["to"]>;
    rel?: string;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
    disabled?: boolean;
  };

interface CarouselStaticItem extends CarouselItemContent {
  href?: never;
  to?: never;
  onClick?: never;
  disabled?: never;
}

export type CarouselItem =
  | CarouselButtonItem
  | CarouselLinkItem
  | CarouselRouterLinkItem
  | CarouselStaticItem;

export interface CarouselProps extends Omit<
  ComponentPropsWithRef<"section">,
  "aria-label" | "children"
> {
  label: string;
  items: ReadonlyArray<CarouselItem>;
  variant?: CarouselVariant;
  /** Preferred large item width in pixels; hero layouts fill the available space by default. */
  itemWidth?: number;
  /** Item height, or the viewport height for the full-screen layout. */
  itemHeight?: CSSProperties["height"];
}

interface CarouselStyle extends CSSProperties {
  "--md-comp-carousel-default-item-width"?: string;
  "--md-comp-carousel-item-height"?: string;
  "--m3e-comp-carousel-item-width"?: string;
}

interface ScrollPosition {
  scrollLeft: number;
  scrollTop: number;
}

interface PointerPress extends ScrollPosition {
  pointerId: number;
  startX: number;
  startY: number;
  index: number;
}

/** A press becomes a drag once it moves far enough, and a finished drag suppresses its click. */
type PointerGesture =
  | { phase: "idle" }
  | { phase: "pressed" | "dragging"; press: PointerPress }
  | { phase: "released"; resetTimer: number };

/** Where the viewport was when a mouse press began. */
interface FocusPress extends ScrollPosition {
  resetTimer: number;
}

interface CarouselSlideProps {
  item: CarouselItem;
  index: number;
  count: number;
}

interface CarouselButtonProps {
  item: CarouselButtonItem;
}

interface CarouselLinkProps extends Omit<ComponentPropsWithRef<"a">, "aria-label" | "children"> {
  label: string;
  disabled?: boolean;
}

interface CarouselRouterLinkProps {
  item: CarouselRouterLinkItem;
}

function CarouselButton({ item }: CarouselButtonProps) {
  const { handlers, ripple } = useRipple<HTMLButtonElement>({ disabled: item.disabled });

  return (
    <button
      {...handlers}
      {...carouselBem({ element: "action", extra: "m3e-carousel__action" })}
      aria-disabled={item.disabled || undefined}
      aria-label={item.label}
      type="button"
      onClick={(event) => {
        if (item.disabled) {
          event.preventDefault();
          return;
        }
        item.onClick(event);
      }}
    >
      {ripple}
    </button>
  );
}

function CarouselLink({
  "aria-disabled": ariaDisabled,
  className,
  disabled,
  href,
  label,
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
}: CarouselLinkProps) {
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
      return;
    }
    onClick?.(event);
  };

  return (
    <a
      {...props}
      {...handlers}
      {...carouselBem({
        element: "action",
        extra: `m3e-carousel__action ${className ?? ""}`,
      })}
      aria-disabled={isDisabled || undefined}
      aria-label={label}
      draggable={false}
      href={isDisabled ? undefined : href}
      onAuxClick={isDisabled ? handleClick : onAuxClick}
      onClick={handleClick}
      role={isDisabled ? "link" : role}
      tabIndex={isDisabled ? 0 : tabIndex}
    >
      {ripple}
    </a>
  );
}

const RouterCarouselLink = createLink(CarouselLink);

function CarouselRouterLink({ item }: CarouselRouterLinkProps) {
  const { id: _id, label, content: _content, aspectRatio: _aspectRatio, ...options } = item;
  return (
    <RouterCarouselLink<AnyRouter, string, string, string, string> {...options} label={label} />
  );
}

function CarouselSlide({ item, index, count }: CarouselSlideProps) {
  const interactive =
    item.to !== undefined || item.href !== undefined || item.onClick !== undefined;

  return (
    <div
      {...carouselBem({ element: "item", extra: "m3e-carousel__item" })}
      aria-label={copy.itemPosition(item.label, index, count)}
      aria-roledescription={copy.itemRole}
      // A carousel slide is an ARIA group, not a form fieldset.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      style={{ aspectRatio: item.aspectRatio }}
      tabIndex={interactive ? undefined : 0}
    >
      <div {...carouselBem({ element: "mask" })}>
        <div {...carouselBem({ element: "content" })}>{item.content}</div>
      </div>
      {item.to !== undefined ? (
        <CarouselRouterLink item={item} />
      ) : item.href !== undefined ? (
        <CarouselLink
          label={item.label}
          disabled={item.disabled}
          href={item.href}
          onClick={item.onClick}
          rel={item.rel}
          target={item.target}
        />
      ) : item.onClick !== undefined ? (
        <CarouselButton item={item} />
      ) : null}
    </div>
  );
}

/** Stops the layout's own scrolling, leaving the viewport at the given position. */
function holdScroll(
  layout: CarouselLayout | null,
  viewport: HTMLElement,
  { scrollLeft, scrollTop }: ScrollPosition,
) {
  layout?.scrollToItem(layout.currentItem, false);
  viewport.scrollLeft = scrollLeft;
  viewport.scrollTop = scrollTop;
}

export function Carousel({
  className,
  itemHeight,
  items,
  itemWidth,
  label,
  ref,
  style,
  variant = "multi-browse",
  ...props
}: CarouselProps) {
  if (itemWidth !== undefined && (!Number.isFinite(itemWidth) || itemWidth <= 0)) {
    throw new RangeError("Carousel itemWidth must be a positive number.");
  }
  if (typeof itemHeight === "number" && (!Number.isFinite(itemHeight) || itemHeight <= 0)) {
    throw new RangeError("Carousel itemHeight must be a positive number.");
  }
  if (
    variant === "uncontained-multi-aspect" &&
    items.some(
      (item) =>
        item.aspectRatio !== undefined &&
        (!Number.isFinite(item.aspectRatio) ||
          item.aspectRatio < 9 / 16 ||
          item.aspectRatio > 16 / 9),
    )
  ) {
    throw new RangeError("Carousel aspect ratios must be between 9:16 and 16:9.");
  }

  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef<CarouselLayout | null>(null);
  const measureRef = useRef<(() => void) | null>(null);
  const settleAfterAnimationRef = useRef<(() => void) | null>(null);
  const gestureRef = useRef<PointerGesture>({ phase: "idle" });
  /** Set from a press beginning until it has moved focus. */
  const focusPressRef = useRef<FocusPress | null>(null);
  const targetIndexRef = useRef<number | null>(null);
  const interactedRef = useRef(false);
  const lastAnnouncedRef = useRef(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [announcedIndex, setAnnouncedIndex] = useState<number | null>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const mergedRef = useMemo(() => mergeRefs(rootRef, ref), [ref]);
  const router = useRouter({ warn: false });

  // Restoring the scroll position only moves the items on the next frame, too late for a view
  // transition to capture where they belong.
  useEffect(() => router?.subscribe("onRendered", () => layoutRef.current?.update()), [router]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const viewport = viewportRef.current;
    if (!root || !viewport) return undefined;
    const carouselElement = root;
    const scrollElement = viewport;

    const layout = new CarouselLayout(carouselElement);
    layoutRef.current = layout;
    const listeners = new AbortController();
    const supportsScrollEnd = "onscrollend" in scrollElement;
    let scrollFrame = 0;
    let measureFrame = 0;
    let settleFrame = 0;
    let settleTimer = 0;

    function measureOverflow() {
      cancelAnimationFrame(measureFrame);
      measureFrame = requestAnimationFrame(() => {
        const vertical = layout.layout === "full-screen";
        const overflow = vertical
          ? scrollElement.scrollHeight - scrollElement.clientHeight
          : scrollElement.scrollWidth - scrollElement.clientWidth;
        setHasOverflow(overflow > 1);
      });
    }

    function settle() {
      if (
        carouselElement.hasAttribute("data-dragging") ||
        carouselElement.hasAttribute("data-scrolling")
      )
        return;
      const index = Math.min(
        targetIndexRef.current ?? layout.currentItem,
        Math.max(layout.items.length - 1, 0),
      );
      setCurrentIndex(index);
      if (interactedRef.current && index !== lastAnnouncedRef.current) {
        lastAnnouncedRef.current = index;
        setAnnouncedIndex(index);
      }
    }

    function settleAfterAnimation() {
      cancelAnimationFrame(settleFrame);
      function waitForAnimation() {
        if (carouselElement.hasAttribute("data-scrolling")) {
          settleFrame = requestAnimationFrame(waitForAnimation);
        } else {
          settle();
        }
      }
      settleFrame = requestAnimationFrame(waitForAnimation);
    }

    function handleScroll() {
      if (scrollFrame === 0) {
        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          if (targetIndexRef.current === null) setCurrentIndex(layout.currentItem);
        });
      }
      if (!supportsScrollEnd) {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(settle, 150);
      }
    }

    if (supportsScrollEnd) {
      radEventListeners(
        scrollElement,
        { scroll: handleScroll, scrollend: settle },
        { passive: true, signal: listeners.signal },
      );
    } else {
      radEventListeners(
        scrollElement,
        { scroll: handleScroll },
        { passive: true, signal: listeners.signal },
      );
    }

    const resizeObserver = new ResizeObserver(measureOverflow);
    resizeObserver.observe(scrollElement);
    const mutationObserver = new MutationObserver(() => {
      targetIndexRef.current = null;
      interactedRef.current = false;
      layout.update();
      const index = layout.currentItem;
      lastAnnouncedRef.current = index;
      setCurrentIndex(index);
      setAnnouncedIndex(null);
      measureOverflow();
    });
    mutationObserver.observe(scrollElement, { childList: true });
    measureRef.current = measureOverflow;
    settleAfterAnimationRef.current = settleAfterAnimation;
    measureOverflow();

    return () => {
      listeners.abort();
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      cancelAnimationFrame(scrollFrame);
      cancelAnimationFrame(measureFrame);
      cancelAnimationFrame(settleFrame);
      window.clearTimeout(settleTimer);
      if (gestureRef.current.phase === "released") {
        window.clearTimeout(gestureRef.current.resetTimer);
      }
      gestureRef.current = { phase: "idle" };
      window.clearTimeout(focusPressRef.current?.resetTimer);
      focusPressRef.current = null;
      layout.destroy();
      layoutRef.current = null;
      measureRef.current = null;
      settleAfterAnimationRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    layoutRef.current?.update();
    measureRef.current?.();
  });

  function moveTo(index: number) {
    const layout = layoutRef.current;
    if (!layout || items.length === 0) return;
    const target = Math.max(0, Math.min(index, items.length - 1));
    interactedRef.current = true;
    targetIndexRef.current = target;
    setCurrentIndex(target);
    layout.scrollToItem(target);
    settleAfterAnimationRef.current?.();
  }

  function navigate(offset: number) {
    const current = Math.min(targetIndexRef.current ?? currentIndex, items.length - 1);
    moveTo(current + offset);
  }

  function handleItemFocus(event: FocusEvent<HTMLDivElement>) {
    const layout = layoutRef.current;
    if (!layout) return;
    const index = layout.items.findIndex((item) => item.contains(event.target));
    if (index < 0) return;
    if (focusPressRef.current) {
      // The layout has just scrolled to the item, which would move it from under the pointer
      // before the click. Clicking it scrolls to it instead.
      holdScroll(layout, event.currentTarget, focusPressRef.current);
      return;
    }
    interactedRef.current = true;
    targetIndexRef.current = index;
    setCurrentIndex(index);
    settleAfterAnimationRef.current?.();
  }

  function handleMouseDown(event: MouseEvent<HTMLDivElement>) {
    const { scrollLeft, scrollTop } = event.currentTarget;
    // Focus moves as soon as this event has been dispatched, so any later focus isn't the press's.
    window.clearTimeout(focusPressRef.current?.resetTimer);
    const resetTimer = window.setTimeout(() => {
      focusPressRef.current = null;
    }, 0);
    focusPressRef.current = { scrollLeft, scrollTop, resetTimer };
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (gestureRef.current.phase === "released") {
      event.preventDefault();
      event.stopPropagation();
      window.clearTimeout(gestureRef.current.resetTimer);
      gestureRef.current = { phase: "idle" };
      return;
    }
    // Not left to focus: an earlier press may have focused the item without clicking it.
    const { target } = event;
    if (!(target instanceof Node)) return;
    const index = layoutRef.current?.items.findIndex((item) => item.contains(target)) ?? -1;
    if (index >= 0) moveTo(index);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    interactedRef.current = true;
    if (targetIndexRef.current !== null) {
      targetIndexRef.current = null;
      setCurrentIndex(layoutRef.current?.currentItem ?? 0);
    }
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, select, textarea, [contenteditable='true']")
    ) {
      return;
    }
    if (gestureRef.current.phase === "released") {
      window.clearTimeout(gestureRef.current.resetTimer);
    }
    const press: PointerPress = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: event.currentTarget.scrollLeft,
      scrollTop: event.currentTarget.scrollTop,
      index: layoutRef.current?.currentItem ?? 0,
    };
    gestureRef.current = { phase: "pressed", press };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current;
    if (gesture.phase !== "pressed" && gesture.phase !== "dragging") return;
    const { press } = gesture;
    if (press.pointerId !== event.pointerId) return;
    if ((event.buttons & 1) === 0) {
      finishPointerDrag(event, true);
      return;
    }
    const vertical = variant === "full-screen";
    const delta = vertical ? event.clientY - press.startY : event.clientX - press.startX;
    if (gesture.phase === "pressed" && Math.abs(delta) < 6) return;

    const viewport = event.currentTarget;
    if (gesture.phase === "pressed") {
      gestureRef.current = { phase: "dragging", press };
      targetIndexRef.current = null;
      rootRef.current?.setAttribute("data-dragging", "");
      viewport.setPointerCapture(event.pointerId);
      if (rootRef.current?.hasAttribute("data-scrolling")) {
        const { scrollLeft, scrollTop } = viewport;
        holdScroll(layoutRef.current, viewport, { scrollLeft, scrollTop });
      }
    }
    event.preventDefault();
    if (vertical) viewport.scrollTop = press.scrollTop - delta;
    else viewport.scrollLeft = press.scrollLeft - delta;
  }

  function finishPointerDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const gesture = gestureRef.current;
    if (gesture.phase !== "pressed" && gesture.phase !== "dragging") return;
    const { press } = gesture;
    if (press.pointerId !== event.pointerId) return;
    if (gesture.phase === "pressed") {
      gestureRef.current = { phase: "idle" };
      return;
    }

    const resetTimer = window.setTimeout(() => {
      gestureRef.current = { phase: "idle" };
    }, 0);
    gestureRef.current = { phase: "released", resetTimer };
    if (
      !cancelled &&
      (variant === "hero" || variant === "centered-hero" || variant === "full-screen")
    ) {
      const viewport = event.currentTarget;
      const vertical = variant === "full-screen";
      const difference = vertical
        ? viewport.scrollTop - press.scrollTop
        : viewport.scrollLeft - press.scrollLeft;
      const rtl = !vertical && getComputedStyle(viewport).direction === "rtl";
      const direction = Math.sign(rtl ? -difference : difference);
      if (direction !== 0) moveTo(press.index + direction);
    }
    rootRef.current?.removeAttribute("data-dragging");
    settleAfterAnimationRef.current?.();
  }

  const engineVariant = variant === "uncontained-multi-aspect" ? "uncontained" : variant;
  const preferredWidth =
    variant === "uncontained-multi-aspect"
      ? undefined
      : (itemWidth ?? (variant === "multi-browse" || variant === "uncontained" ? 240 : undefined));
  const carouselStyle: CarouselStyle = {
    ...style,
    "--md-comp-carousel-default-item-width":
      preferredWidth === undefined ? undefined : `${preferredWidth}px`,
    "--md-comp-carousel-item-height":
      typeof itemHeight === "number" ? `${itemHeight}px` : itemHeight?.toString(),
    "--m3e-comp-carousel-item-width": preferredWidth === undefined ? "auto" : `${preferredWidth}px`,
  };
  const visibleIndex = Math.min(currentIndex, Math.max(items.length - 1, 0));
  const announcedItem = announcedIndex === null ? undefined : items[announcedIndex];
  const vertical = variant === "full-screen";

  return (
    <section
      {...props}
      {...carouselBem({
        modifiers: variant,
        extra: `m3e-carousel m3e-carousel--${engineVariant} ${className ?? ""}`,
      })}
      aria-label={label}
      aria-roledescription={copy.carouselRole}
      ref={mergedRef}
      style={carouselStyle}
    >
      <div
        {...carouselBem({ element: "viewport", extra: "m3e-carousel__viewport" })}
        ref={viewportRef}
        onClickCapture={handleClickCapture}
        onDragStart={(event) => {
          if (event.target instanceof HTMLImageElement) event.preventDefault();
        }}
        // Not the capture phase: this has to run after the layout's own focus listener.
        onFocus={handleItemFocus}
        onMouseDownCapture={handleMouseDown}
        onPointerCancel={(event) => finishPointerDrag(event, true)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onWheel={() => {
          interactedRef.current = true;
          targetIndexRef.current = null;
        }}
      >
        {items.length === 0 ? (
          <p {...carouselBem({ element: "empty" })}>{copy.empty}</p>
        ) : (
          items.map((item, index) => (
            <CarouselSlide key={item.id} item={item} index={index} count={items.length} />
          ))
        )}
      </div>
      {items.length > 1 && (
        <div {...carouselBem({ element: "controls" })}>
          <span {...carouselBem({ element: "position" })} aria-hidden="true">
            {copy.position(visibleIndex, items.length)}
          </span>
          <div {...carouselBem({ element: "buttons" })}>
            <IconButton
              aria-disabled={!hasOverflow || visibleIndex === 0}
              tooltip={copy.previous}
              color="standard"
              icon={
                vertical ? (
                  <MdSymbol>arrow_upward</MdSymbol>
                ) : (
                  <MdSymbol flipRtl>arrow_back</MdSymbol>
                )
              }
              onClick={() => navigate(-1)}
            />
            <IconButton
              aria-disabled={!hasOverflow || visibleIndex === items.length - 1}
              tooltip={copy.next}
              color="standard"
              icon={
                vertical ? (
                  <MdSymbol>arrow_downward</MdSymbol>
                ) : (
                  <MdSymbol flipRtl>arrow_forward</MdSymbol>
                )
              }
              onClick={() => navigate(1)}
            />
          </div>
        </div>
      )}
      <output {...carouselBem({ element: "status" })} aria-live="polite">
        {announcedItem && announcedIndex !== null
          ? copy.itemPosition(announcedItem.label, announcedIndex, items.length)
          : ""}
      </output>
    </section>
  );
}

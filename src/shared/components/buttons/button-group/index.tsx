import { radEventListeners } from "rad-event-listeners";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, PointerEvent } from "react";
import BEMHelper from "react-bem-helper";

import type { ButtonSize } from "#/shared/components/buttons/button";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { durationInMilliseconds } from "#/shared/styles/motion/time";

import { ButtonGroupContext } from "./context";

const groupBem = BEMHelper("button-group");
const controlSelector = ":scope > :is(.button, .icon-button)";

export interface ButtonGroupProps extends Omit<
  ComponentPropsWithRef<"fieldset">,
  "role" | "disabled"
> {
  variant?: "standard" | "connected";
  shape?: "round" | "square";
  size?: ButtonSize;
}

interface ItemMeasurement {
  control: HTMLElement;
  width: number;
  minimum: number;
  paddingStart: number;
  paddingEnd: number;
}

type PressSource = { type: "pointer"; pointerId: number } | { type: "key"; key: string };

interface GroupPress {
  items: Array<ItemMeasurement>;
  control: HTMLElement;
  source: PressSource;
  /** A releasing group is animating back to its resting widths. */
  phase: "pressed" | "releasing";
}

function controls(group: HTMLElement) {
  return [...group.querySelectorAll<HTMLElement>(controlSelector)];
}

function eventControl(group: HTMLElement, target: EventTarget | null) {
  if (!(target instanceof Element)) return undefined;
  const control = target.closest<HTMLElement>(".button, .icon-button");
  return control?.parentElement === group ? control : undefined;
}

export function ButtonGroup({
  children,
  className,
  onBlur,
  onKeyDown,
  onPointerDown,
  ref,
  shape = "round",
  size = "small",
  variant = "standard",
  ...props
}: ButtonGroupProps) {
  const groupRef = useRef<HTMLFieldSetElement>(null);
  const pressRef = useRef<GroupPress | null>(null);
  const animationsRef = useRef<Array<Animation>>([]);
  const [pressedId, setPressedId] = useState<string>();
  const mergedRef = useMemo(() => mergeRefs(groupRef, ref), [ref]);

  const cancelMotion = useCallback(() => {
    for (const animation of animationsRef.current) animation.cancel();
    animationsRef.current = [];
    pressRef.current = null;
  }, []);

  const animateWidths = useCallback((press: GroupPress, widths: Array<number>) => {
    const currentWidths = press.items.map(({ control }) => control.getBoundingClientRect().width);
    const currentStyles = press.items.map(({ control }) => getComputedStyle(control));
    const currentPaddings = currentStyles.map((style) => ({
      start: Number.parseFloat(style.paddingInlineStart),
      end: Number.parseFloat(style.paddingInlineEnd),
    }));
    const group = groupRef.current;
    if (!group) return;
    const style = getComputedStyle(group);
    const duration = durationInMilliseconds(style, "--md-sys-motion-spring-fast-spatial-duration");
    const easing = style.getPropertyValue("--md-sys-motion-spring-fast-spatial").trim();

    for (const animation of animationsRef.current) animation.cancel();
    animationsRef.current = press.items.map((item, index) => {
      const paddingChange = (widths[index]! - item.width) / 2;
      const animation = item.control.animate(
        [
          {
            inlineSize: `${currentWidths[index]}px`,
            minInlineSize: `${item.minimum}px`,
            paddingInlineStart: `${currentPaddings[index]!.start}px`,
            paddingInlineEnd: `${currentPaddings[index]!.end}px`,
          },
          {
            inlineSize: `${widths[index]}px`,
            minInlineSize: `${item.minimum}px`,
            paddingInlineStart: `${Math.max(0, item.paddingStart + paddingChange)}px`,
            paddingInlineEnd: `${Math.max(0, item.paddingEnd + paddingChange)}px`,
          },
        ],
        { duration, easing, fill: "forwards" },
      );
      animation.onfinish = () => {
        if (
          pressRef.current?.phase === "releasing" &&
          animationsRef.current.every((current) => current.playState === "finished")
        ) {
          for (const current of animationsRef.current) current.cancel();
          animationsRef.current = [];
          pressRef.current = null;
        }
      };
      return animation;
    });
  }, []);

  const release = useCallback(() => {
    const press = pressRef.current;
    if (!press || press.phase === "releasing") return;
    setPressedId(undefined);
    press.phase = "releasing";
    if (!animationsRef.current.length) {
      pressRef.current = null;
      return;
    }
    const restingWidths = press.items.map((item) => item.width);
    animateWidths(press, restingWidths);
  }, [animateWidths]);

  useEffect(() => {
    const endPointer = (event: globalThis.PointerEvent) => {
      const source = pressRef.current?.source;
      if (source?.type === "pointer" && source.pointerId === event.pointerId) release();
    };
    const endKey = (event: globalThis.KeyboardEvent) => {
      const source = pressRef.current?.source;
      if (source?.type === "key" && source.key === event.key) release();
    };
    const reset = () => {
      cancelMotion();
      setPressedId(undefined);
    };
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const listeners = new AbortController();
    const { signal } = listeners;
    radEventListeners(
      document,
      { pointerup: endPointer, pointercancel: endPointer, keyup: endKey },
      { capture: true, signal },
    );
    radEventListeners(window, { blur: reset, resize: reset }, { signal });
    radEventListeners(preference, { change: reset }, { signal });
    const group = groupRef.current;
    let height = group?.getBoundingClientRect().height;
    const observer = new ResizeObserver(() => {
      const nextHeight = group?.getBoundingClientRect().height;
      if (nextHeight !== height) reset();
      height = nextHeight;
    });
    if (group) observer.observe(group);
    const attributes = new MutationObserver(reset);
    if (group) attributes.observe(group, { attributes: true, attributeFilter: ["class", "style"] });
    return () => {
      attributes.disconnect();
      observer.disconnect();
      listeners.abort();
      cancelMotion();
    };
  }, [cancelMotion, release]);

  function startPress(control: HTMLElement, source: PressSource) {
    const group = groupRef.current;
    if (!group || control.matches(":disabled, [aria-disabled='true']")) return;
    if (variant === "connected") {
      pressRef.current = { items: [], control, source, phase: "pressed" };
      setPressedId(control.id);
      return;
    }
    const gap = Number.parseFloat(getComputedStyle(group).columnGap);
    const currentControls = controls(group);
    const previous = pressRef.current?.items;
    const sameControls =
      previous?.length === currentControls.length &&
      previous.every((item, index) => item.control === currentControls[index]);
    const items = sameControls
      ? previous
      : currentControls.map((item) => {
          const style = getComputedStyle(item);
          const width = item.getBoundingClientRect().width;
          const paddingStart = Number.parseFloat(style.paddingInlineStart);
          const paddingEnd = Number.parseFloat(style.paddingInlineEnd);
          const icon = item.querySelector<HTMLElement>(":scope > .icon-button__icon");
          const contentWidth = icon
            ? icon.getBoundingClientRect().width +
              Number.parseFloat(style.borderInlineStartWidth) +
              Number.parseFloat(style.borderInlineEndWidth)
            : width - paddingStart - paddingEnd;
          return {
            control: item,
            width,
            minimum: Math.max(48 - gap, contentWidth),
            paddingStart,
            paddingEnd,
          };
        });
    const press: GroupPress = { items, control, source, phase: "pressed" };
    pressRef.current = press;
    setPressedId(control.id);
    const index = items.findIndex((item) => item.control === control);
    const item = items[index];
    if (!item) return;
    const neighbors = [index - 1, index + 1].filter((neighbor) => items[neighbor] !== undefined);
    if (!neighbors.length) return;
    const widths = items.map((current) => current.width);
    // Narrow controls may not have room for the full 15% without overlapping hit targets.
    const growth = item.width * 0.15;
    let remaining = growth;
    for (const limit of [growth / neighbors.length, Number.POSITIVE_INFINITY]) {
      for (const neighbor of neighbors) {
        const capacity = Math.max(0, widths[neighbor]! - items[neighbor]!.minimum);
        const reduction = Math.min(capacity, remaining, limit);
        widths[neighbor]! -= reduction;
        widths[index]! += reduction;
        remaining -= reduction;
      }
    }
    animateWidths(press, widths);
  }

  function handlePointerDown(event: PointerEvent<HTMLFieldSetElement>) {
    onPointerDown?.(event);
    if (event.defaultPrevented || !event.isPrimary || event.button !== 0) return;
    const control = eventControl(event.currentTarget, event.target);
    if (control) startPress(control, { type: "pointer", pointerId: event.pointerId });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFieldSetElement>) {
    onKeyDown?.(event);
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.nativeEvent.isComposing
    )
      return;
    const control = eventControl(event.currentTarget, event.target);
    if (!control) return;
    const items = controls(event.currentTarget).filter(
      (item) => !item.matches(":disabled, a:not([href])"),
    );
    const index = items.indexOf(control);
    if (index < 0) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key === "ArrowRight")
      next = (index + (rtl ? -1 : 1) + items.length) % items.length;
    else if (event.key === "ArrowLeft")
      next = (index + (rtl ? 1 : -1) + items.length) % items.length;
    else {
      if (
        !event.repeat &&
        (event.key === "Enter" || (event.key === " " && control.tagName === "BUTTON"))
      ) {
        startPress(control, { type: "key", key: event.key });
      }
      return;
    }
    event.preventDefault();
    items[next]?.focus();
  }

  return (
    <ButtonGroupContext value={{ size, pressedId }}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Delegate child-control events without making the group itself focusable. */}
      <fieldset
        {...props}
        {...groupBem({
          modifiers: [variant, `shape-${shape}`, `size-${size}`],
          extra: className ?? "",
        })}
        ref={mergedRef}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        onBlur={(event) => {
          onBlur?.(event);
          if (event.target === pressRef.current?.control) release();
        }}
      >
        {children}
      </fieldset>
    </ButtonGroupContext>
  );
}

/*
 * Adapted from https://github.com/EskiMojo14/eskimojo/tree/main/src/shared/components/ripple
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see LICENSE.
 */
import { useCallback, useEffect, useRef, type DOMAttributes } from "react";

type RippleHandlers<T extends HTMLElement> = Pick<
  DOMAttributes<T>,
  "onPointerDown" | "onPointerLeave" | "onKeyDown" | "onKeyUp" | "onBlur"
> & {
  disabled?: boolean;
  "aria-disabled"?: boolean | "true" | "false";
};

interface PointerPoint {
  x: number;
  y: number;
}

interface ActiveRipple {
  wave: HTMLSpanElement;
  animations: Array<Animation>;
  listeners: AbortController;
  started: number;
  released: boolean;
  reducedMotion: boolean;
  pointerId?: number;
  key?: string;
}

function durationInMilliseconds(style: CSSStyleDeclaration, property: string) {
  const value = style.getPropertyValue(property).trim();
  const duration = Number.parseFloat(value);

  if (!Number.isFinite(duration) || !value.endsWith("s")) {
    throw new Error(`Expected a CSS time for ${property}, received "${value}"`);
  }

  return duration * (value.endsWith("ms") ? 1 : 1000);
}

/** Render `ripple` inside a positioned, isolated host and spread `handlers` onto it. */
export function useRipple<T extends HTMLElement>(props: RippleHandlers<T> = {}, unbounded = false) {
  const layerRef = useRef<HTMLSpanElement>(null);
  const activeRef = useRef<ActiveRipple | null>(null);

  const clear = useCallback(() => {
    const active = activeRef.current;

    if (!active) return;
    active.listeners.abort();

    for (const animation of active.animations) animation.cancel();
    active.wave.remove();
    layerRef.current?.removeAttribute("data-active");
    activeRef.current = null;
  }, []);

  useEffect(() => clear, [clear]);

  const disabled =
    props.disabled || props["aria-disabled"] === true || props["aria-disabled"] === "true";

  useEffect(() => {
    if (disabled) clear();
  }, [disabled, clear]);

  function release() {
    const active = activeRef.current;
    const layer = layerRef.current;

    if (!active || !layer || active.released) return;
    active.released = true;
    active.listeners.abort();

    if (active.reducedMotion) {
      clear();

      return;
    }

    const style = getComputedStyle(layer);
    const duration = durationInMilliseconds(style, "--md-comp-ripple-fade-duration");
    const minimumPressDuration = durationInMilliseconds(
      style,
      "--md-comp-ripple-minimum-press-duration",
    );
    const pressDuration = performance.now() - active.started;
    const delay = Math.max(0, minimumPressDuration - pressDuration);

    const fade = active.wave.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration,
      delay,
      easing: style.getPropertyValue("--md-sys-motion-easing-linear").trim(),
      fill: "forwards",
    });

    active.animations.push(fade);
    fade.onfinish = () => {
      if (activeRef.current === active) clear();
    };
  }

  function start(host: T, point?: PointerPoint, pointerId?: number, key?: string) {
    const layer = layerRef.current;

    if (
      disabled ||
      !layer ||
      host.matches(":disabled, [aria-disabled='true'], label:has(input:disabled)")
    ) {
      return;
    }

    clear();

    const rect = layer.getBoundingClientRect();
    const x =
      unbounded || !point ? rect.width / 2 : Math.max(0, Math.min(rect.width, point.x - rect.left));
    const y =
      unbounded || !point
        ? rect.height / 2
        : Math.max(0, Math.min(rect.height, point.y - rect.top));
    const maxDimension = Math.max(rect.width, rect.height);
    const initialSize = Math.max(1, Math.floor(maxDimension * 0.2));
    const softEdgeSize = Math.max(maxDimension * 0.35, 75);
    const scale = (Math.hypot(rect.width, rect.height) + 10 + softEdgeSize) / initialSize;
    const wave = document.createElement("span");
    wave.className = "ripple__wave";
    const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
    const reducedMotion = motionPreference.matches;

    if (!reducedMotion) {
      Object.assign(wave.style, {
        width: `${initialSize}px`,
        height: `${initialSize}px`,
        left: `${x - initialSize / 2}px`,
        top: `${y - initialSize / 2}px`,
        // Clear opposing insets so RTL positioning honors the supplied left offset.
        right: "auto",
        bottom: "auto",
      });
    } else {
      wave.style.background = "currentColor";
    }

    layer.append(wave);
    layer.dataset.active = "";

    const active: ActiveRipple = {
      wave,
      animations: [],
      listeners: new AbortController(),
      started: performance.now(),
      released: false,
      reducedMotion,
      pointerId,
      key,
    };

    activeRef.current = active;

    if (!reducedMotion) {
      const style = getComputedStyle(layer);
      const growDuration = durationInMilliseconds(style, "--md-comp-ripple-grow-duration");
      const fadeInDuration = durationInMilliseconds(style, "--md-comp-ripple-fade-in-duration");
      const standardEasing = style.getPropertyValue("--md-sys-motion-easing-standard").trim();
      const linearEasing = style.getPropertyValue("--md-sys-motion-easing-linear").trim();
      const targetTransform = `translate(${rect.width / 2 - x}px, ${rect.height / 2 - y}px) scale(${scale})`;

      const grow = wave.animate(
        [{ transform: "translate(0, 0) scale(1)" }, { transform: targetTransform }],
        {
          duration: growDuration,
          easing: standardEasing,
          fill: "forwards",
        },
      );
      const fadeIn = wave.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: fadeInDuration,
        easing: linearEasing,
        fill: "forwards",
      });

      active.animations.push(grow, fadeIn);
    }

    const options = { signal: active.listeners.signal, capture: true };
    motionPreference.addEventListener("change", clear, options);
    host.ownerDocument.addEventListener(
      "pointerup",
      (event) => {
        if (event.pointerId === active.pointerId) release();
      },
      options,
    );
    host.ownerDocument.addEventListener(
      "pointercancel",
      (event) => {
        if (event.pointerId === active.pointerId) clear();
      },
      options,
    );
    host.ownerDocument.defaultView?.addEventListener("blur", clear, {
      signal: active.listeners.signal,
    });
  }

  const handlers: RippleHandlers<T> = {
    onPointerDown(event) {
      props.onPointerDown?.(event);

      const middleClickLink =
        event.button === 1 &&
        event.pointerType === "mouse" &&
        event.currentTarget.matches("a[href]");

      if (!event.defaultPrevented && event.isPrimary && (event.button === 0 || middleClickLink)) {
        start(event.currentTarget, { x: event.clientX, y: event.clientY }, event.pointerId);
      }
    },
    onPointerLeave(event) {
      props.onPointerLeave?.(event);

      if (activeRef.current?.pointerId === event.pointerId) release();
    },
    onKeyDown(event) {
      props.onKeyDown?.(event);

      const activates =
        (event.key === "Enter" && event.currentTarget.tagName !== "LABEL") ||
        (event.key === " " &&
          (event.currentTarget.tagName === "BUTTON" ||
            (event.currentTarget.tagName === "LABEL" &&
              event.target instanceof HTMLInputElement &&
              (event.target.type === "checkbox" || event.target.type === "radio")) ||
            (event.currentTarget.getAttribute("role") === "tab" &&
              !event.altKey &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing)));

      if (!event.defaultPrevented && !event.repeat && activates) {
        start(event.currentTarget, undefined, undefined, event.key);
      }
    },
    onKeyUp(event) {
      props.onKeyUp?.(event);

      if (event.key === activeRef.current?.key) release();
    },
    onBlur(event) {
      props.onBlur?.(event);
      clear();
    },
  };

  return {
    handlers,
    ripple: <span className="ripple" ref={layerRef} aria-hidden="true" />,
  };
}

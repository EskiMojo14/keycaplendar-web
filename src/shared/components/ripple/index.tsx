/*
 * Adapted from https://github.com/EskiMojo14/eskimojo/tree/main/src/shared/components/ripple
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import { radEventListeners } from "rad-event-listeners";
import { useCallback, useEffect, useRef, type DOMAttributes } from "react";

import { durationInMilliseconds } from "#/shared/styles/motion/time";

type RippleHandlers<T extends HTMLElement> = Pick<
  DOMAttributes<T>,
  "onPointerDown" | "onPointerLeave" | "onKeyDown" | "onKeyUp" | "onBlur"
> & {
  disabled?: boolean;
  "aria-disabled"?: boolean | "true" | "false";
  // Let dismissing surfaces restore focus without canceling their visible press.
  releaseOnBlur?: boolean;
};

interface PointerPoint {
  x: number;
  y: number;
}

type PressSource = { type: "pointer"; pointerId: number } | { type: "key"; key: string };

interface ActiveRipple {
  wave: HTMLSpanElement;
  animations: Array<Animation>;
  listeners: AbortController;
  started: number;
  phase: "pressed" | "fading";
  reducedMotion: boolean;
  source: PressSource;
}

function isPointer(source: PressSource | undefined, pointerId: number) {
  return source?.type === "pointer" && source.pointerId === pointerId;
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

    if (!active || !layer || active.phase === "fading") return;
    active.phase = "fading";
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

  function start(host: T, source: PressSource, point?: PointerPoint) {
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
      phase: "pressed",
      reducedMotion,
      source,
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

    const { signal } = active.listeners;
    radEventListeners(motionPreference, { change: clear }, { capture: true, signal });
    radEventListeners(
      host.ownerDocument,
      {
        pointerup(event) {
          if (isPointer(source, event.pointerId)) release();
        },
        pointercancel(event) {
          if (isPointer(source, event.pointerId)) clear();
        },
      },
      { capture: true, signal },
    );
    const view = host.ownerDocument.defaultView;
    if (view) radEventListeners(view, { blur: clear }, { signal });
  }

  const handlers: RippleHandlers<T> = {
    onPointerDown(event) {
      props.onPointerDown?.(event);

      const middleClickLink =
        event.button === 1 &&
        event.pointerType === "mouse" &&
        event.currentTarget.matches("a[href]");

      if (!event.defaultPrevented && event.isPrimary && (event.button === 0 || middleClickLink)) {
        const point = { x: event.clientX, y: event.clientY };
        start(event.currentTarget, { type: "pointer", pointerId: event.pointerId }, point);
      }
    },
    onPointerLeave(event) {
      props.onPointerLeave?.(event);

      if (isPointer(activeRef.current?.source, event.pointerId)) release();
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
        start(event.currentTarget, { type: "key", key: event.key });
      }
    },
    onKeyUp(event) {
      props.onKeyUp?.(event);

      const source = activeRef.current?.source;
      if (source?.type === "key" && source.key === event.key) release();
    },
    onBlur(event) {
      props.onBlur?.(event);
      if (props.releaseOnBlur) release();
      else clear();
    },
  };

  return {
    handlers,
    ripple: <span className="ripple" ref={layerRef} aria-hidden="true" />,
  };
}

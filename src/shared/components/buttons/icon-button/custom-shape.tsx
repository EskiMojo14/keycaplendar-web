import { Morph, morphToPath, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import type { RoundedPolygon } from "@kyralabs/m3e-shapes";
import { radEventListeners } from "rad-event-listeners";
import { useEffect, useId, useRef, useState, type DOMAttributes } from "react";
import BEMHelper from "react-bem-helper";

import { useLocalSlice } from "#/shared/hooks/use-local-slice";
import { durationInMilliseconds } from "#/shared/styles/motion/time";

import { initialShapeState, shapeReducers } from "./custom-shape-state";

const iconButtonBem = BEMHelper("icon-button");

type ShapeHandlers<T extends HTMLElement> = Pick<
  DOMAttributes<T>,
  "onPointerDown" | "onPointerLeave" | "onKeyDown" | "onKeyUp" | "onBlur"
>;

interface ShapeAnimation {
  id: number;
  morph: Morph;
  progress: number;
}

interface CustomShapeOptions<T extends HTMLElement> {
  shape: RoundedPolygon | undefined;
  pressedShape: RoundedPolygon | undefined;
  selectedShape: RoundedPolygon | undefined;
  selected: boolean;
  unavailable: boolean;
  handlers: ShapeHandlers<T>;
}

export function useCustomShape<T extends HTMLElement>({
  shape,
  pressedShape,
  selectedShape,
  selected,
  unavailable,
  handlers,
}: CustomShapeOptions<T>) {
  const clipId = useId();
  const surfaceRef = useRef<SVGSVGElement>(null);
  const clipPathRef = useRef<SVGPathElement>(null);
  const surfacePathRef = useRef<SVGPathElement>(null);
  const animationRef = useRef<ShapeAnimation | null>(null);
  const pointerListenersRef = useRef<AbortController | null>(null);
  const initialShape = (selected && selectedShape) || shape;
  const [press, pressActions] = useLocalSlice({
    init: initialShapeState,
    initialArg: initialShape,
    reducers: shapeReducers,
  });
  const pressed = press.pointerId !== null || press.key !== null;
  const target =
    (shape && pressed && !unavailable && pressedShape) ||
    (shape && selected && selectedShape) ||
    shape;
  if ((unavailable || !shape || !pressedShape) && pressed) {
    pressActions.cancelled();
  } else if (press.target !== target) {
    pressActions.targetChanged(target);
  }

  const [initialPath] = useState(() => {
    return initialShape ? toSvgPathData(polygonToPath(initialShape)) : undefined;
  });

  useEffect(() => () => pointerListenersRef.current?.abort(), []);

  useEffect(() => {
    if (!unavailable && shape && pressedShape) return;
    pointerListenersRef.current?.abort();
    pointerListenersRef.current = null;
  }, [shape, pressedShape, unavailable]);

  useEffect(() => {
    const view = surfaceRef.current?.ownerDocument.defaultView;
    if (!view || press.key === null) return undefined;
    const listeners = new AbortController();
    radEventListeners(
      view,
      {
        blur() {
          pointerListenersRef.current?.abort();
          pointerListenersRef.current = null;
          pressActions.cancelled();
        },
      },
      { signal: listeners.signal },
    );
    return () => listeners.abort();
  }, [press.key, pressActions]);

  useEffect(() => {
    const surface = surfaceRef.current;
    const clipPath = clipPathRef.current;
    const surfacePath = surfacePathRef.current;
    if (!surface || !clipPath || !surfacePath || !press.settled) {
      animationRef.current = null;
      return undefined;
    }

    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let animation: Animation | undefined;

    const drawPath = (path: string) => {
      clipPath.setAttribute("d", path);
      surfacePath.setAttribute("d", path);
    };

    const transition = press.transition;
    if (!transition) {
      animationRef.current = null;
      drawPath(toSvgPathData(polygonToPath(press.settled)));
      return undefined;
    }

    if (animationRef.current?.id !== transition.id) {
      animationRef.current = {
        id: transition.id,
        morph: new Morph(transition.from, transition.to),
        progress: 0,
      };
    }
    const geometry = animationRef.current;
    const { destination, id } = transition;
    const start = geometry.progress;
    const finish = () => {
      cancelAnimationFrame(frame);
      geometry.progress = destination;
      drawPath(toSvgPathData(morphToPath(geometry.morph, destination)));
      pressActions.transitionFinished({ id, destination });
    };
    const reduceMotion = () => {
      if (preference.matches) pressActions.motionReduced();
    };

    if (preference.matches) {
      frame = requestAnimationFrame(reduceMotion);
    } else if (start === destination) {
      frame = requestAnimationFrame(finish);
    } else {
      const style = getComputedStyle(surface);
      const duration = durationInMilliseconds(
        style,
        "--md-sys-motion-spring-fast-spatial-duration",
      );
      const easing = style.getPropertyValue("--md-sys-motion-spring-fast-spatial").trim();
      animation = surface.animate([{ opacity: 1 }, { opacity: 1 }], { duration, easing });

      const draw = (progress: number) => {
        geometry.progress = progress;
        const path = toSvgPathData(morphToPath(geometry.morph, progress));
        drawPath(path);
      };
      const tick = () => {
        const progress = animation?.effect?.getComputedTiming().progress;
        if (progress !== null && progress !== undefined)
          draw(start + (destination - start) * progress);
        frame = requestAnimationFrame(tick);
      };
      animation.onfinish = finish;
      frame = requestAnimationFrame(tick);
    }

    preference.addEventListener("change", reduceMotion);

    return () => {
      preference.removeEventListener("change", reduceMotion);
      cancelAnimationFrame(frame);
      if (animation) animation.onfinish = null;
      animation?.cancel();
    };
  }, [press.settled, press.transition, pressActions]);

  function clearPress() {
    pointerListenersRef.current?.abort();
    pointerListenersRef.current = null;
    pressActions.cancelled();
  }

  const shapeHandlers: ShapeHandlers<T> = {
    onPointerDown(event) {
      handlers.onPointerDown?.(event);
      if (
        !shape ||
        !pressedShape ||
        unavailable ||
        event.defaultPrevented ||
        !event.isPrimary ||
        event.button !== 0
      )
        return;
      pointerListenersRef.current?.abort();
      const listeners = new AbortController();
      const pointerId = event.pointerId;
      pointerListenersRef.current = listeners;
      const release = (releaseEvent: PointerEvent) => {
        if (releaseEvent.pointerId !== pointerId) return;
        listeners.abort();
        pointerListenersRef.current = null;
        pressActions.pointerReleased(pointerId);
      };
      const document = event.currentTarget.ownerDocument;
      const { signal } = listeners;
      radEventListeners(document, { pointerup: release, pointercancel: release }, { signal });
      if (document.defaultView) {
        radEventListeners(document.defaultView, { blur: clearPress }, { signal });
      }
      pressActions.pointerPressed(pointerId);
    },
    onPointerLeave(event) {
      handlers.onPointerLeave?.(event);
      if (press.pointerId !== event.pointerId) return;
      pointerListenersRef.current?.abort();
      pointerListenersRef.current = null;
      pressActions.pointerReleased(event.pointerId);
    },
    onKeyDown(event) {
      handlers.onKeyDown?.(event);
      const activates =
        event.key === "Enter" || (event.key === " " && event.currentTarget.tagName === "BUTTON");
      if (
        !shape ||
        !pressedShape ||
        unavailable ||
        event.defaultPrevented ||
        event.repeat ||
        !activates
      )
        return;
      pressActions.keyPressed(event.key);
    },
    onKeyUp(event) {
      handlers.onKeyUp?.(event);
      pressActions.keyReleased(event.key);
    },
    onBlur(event) {
      handlers.onBlur?.(event);
      clearPress();
    },
  };

  const surface = shape ? (
    <svg
      {...iconButtonBem({ element: "surface" })}
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      ref={surfaceRef}
    >
      <defs>
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path ref={clipPathRef} d={initialPath} />
        </clipPath>
      </defs>
      <path ref={surfacePathRef} d={initialPath} vectorEffect="non-scaling-stroke" />
    </svg>
  ) : null;

  return {
    handlers: shapeHandlers,
    surface,
    clip: shape ? `url("#${clipId}")` : undefined,
  };
}

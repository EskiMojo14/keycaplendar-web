import { loadingIndicatorShapes } from "@kyralabs/m3e-shapes";
import { useEffect, useRef, type ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { durationInMilliseconds } from "#/shared/styles/motion/time";

const loadingBem = BEMHelper("loading-indicator");
const placeholderBem = BEMHelper("loading-placeholder");
const shapes = loadingIndicatorShapes(null, true, 38 / 48);
const initialPath = shapes.pathData(0, 0, 100);

export interface LoadingIndicatorProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  label: string;
  contained?: boolean;
}

export function LoadingIndicator({
  label,
  contained = false,
  className,
  ...props
}: LoadingIndicatorProps) {
  const shapeRef = useRef<SVGGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const shape = shapeRef.current;
    const path = pathRef.current;
    if (!shape || !path) return undefined;

    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let animation: Animation | undefined;
    let frame = 0;

    function stop() {
      cancelAnimationFrame(frame);
      animation?.cancel();
      animation = undefined;
    }

    const start = () => {
      stop();
      path.setAttribute("d", initialPath);
      shape.style.removeProperty("--loading-indicator-step");
      if (preference.matches) return;

      const style = getComputedStyle(shape);
      const duration = durationInMilliseconds(
        style,
        "--md-sys-motion-spring-default-spatial-duration",
      );
      const interval = Math.max(
        duration,
        durationInMilliseconds(style, "--loading-indicator-morph-interval"),
      );
      const easing = style.getPropertyValue("--md-sys-motion-spring-default-spatial").trim();

      // The native spring drives geometry and quarter turns together, then rests until the next morph.
      animation = shape.animate(
        [
          { "--loading-indicator-progress": 0, easing },
          { "--loading-indicator-progress": 1, offset: duration / interval },
          { "--loading-indicator-progress": 1 },
        ],
        { duration: interval, iterations: Infinity },
      );

      const draw = () => {
        const time = animation?.currentTime;
        if (typeof time === "number") {
          const cycle = Math.floor(Math.max(time, 0) / interval);
          const progress = Number.parseFloat(
            getComputedStyle(shape).getPropertyValue("--loading-indicator-progress"),
          );
          const data = shapes.pathData(cycle % shapes.morphs.length, progress, 100);
          path.setAttribute("d", data);
          shape.style.setProperty("--loading-indicator-step", String((cycle + 1) % 4));
        }
        frame = requestAnimationFrame(draw);
      };

      frame = requestAnimationFrame(draw);
    };

    start();
    preference.addEventListener("change", start);
    return () => {
      preference.removeEventListener("change", start);
      stop();
    };
  }, []);

  return (
    <span {...props} {...loadingBem({ modifier: { contained }, extra: className })}>
      <progress {...loadingBem({ element: "semantics" })} aria-label={label} />
      <svg
        {...loadingBem({ element: "visual" })}
        viewBox="0 0 100 100"
        aria-hidden="true"
        focusable="false"
      >
        <g ref={shapeRef} {...loadingBem({ element: "shape" })}>
          <path ref={pathRef} d={initialPath} />
        </g>
      </svg>
    </span>
  );
}

export type LoadingPlaceholderProps = Pick<LoadingIndicatorProps, "label">;

export function LoadingPlaceholder({ label }: LoadingPlaceholderProps) {
  return (
    <div {...placeholderBem()}>
      <LoadingIndicator label={label} />
    </div>
  );
}

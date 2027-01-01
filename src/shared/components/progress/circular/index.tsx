/*
 * Adapted from EskiMojo14/eskimojo, revision 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { getProgressValue } from "#/shared/components/progress/value";
import { getWaveAmplitude } from "#/shared/components/progress/wave";

import { WavyCircularVisual } from "./wavy";

const progressBem = BEMHelper("circular-progress");

const ringPath = "M36 20A16 16 0 0 1 4 20A16 16 0 0 1 36 20";

export interface CircularProgressProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  label: string;
  value?: number;
  max?: number;
  track?: boolean;
  shape?: "flat" | "wavy";
}

export function CircularProgress({
  label,
  value,
  max = 1,
  track = true,
  shape = "flat",
  className,
  style,
  ...props
}: CircularProgressProps) {
  const progress = getProgressValue(value, max);
  const fraction = progress === undefined ? undefined : progress / max;
  const amplitude = getWaveAmplitude(fraction);

  return (
    <span
      {...props}
      {...progressBem({
        modifier: {
          indeterminate: progress === undefined,
          determinate: progress !== undefined,
          wavy: shape === "wavy",
          "wave-flat": shape === "wavy" && amplitude === 0,
        },
        extra: className,
      })}
      style={{
        "--_circular-progress-value": fraction === undefined ? undefined : fraction * 100,
        "--_circular-progress-fraction": fraction,
        "--_circular-progress-wave-target": amplitude,
        ...style,
      }}
    >
      <progress
        {...progressBem({ element: "semantics" })}
        aria-label={label}
        value={progress}
        max={max}
      />
      {shape === "wavy" ? (
        <WavyCircularVisual progress={fraction} track={track} />
      ) : (
        <svg
          {...progressBem({ element: "visual" })}
          viewBox="0 0 40 40"
          aria-hidden="true"
          focusable="false"
        >
          <g {...progressBem({ element: "rotation" })}>
            {track && (
              <path
                {...progressBem({ element: "track" })}
                d={ringPath}
                visibility={progress === max ? "hidden" : undefined}
              />
            )}
            <path
              {...progressBem({ element: "indicator" })}
              d={ringPath}
              visibility={progress === 0 ? "hidden" : undefined}
            />
          </g>
        </svg>
      )}
    </span>
  );
}

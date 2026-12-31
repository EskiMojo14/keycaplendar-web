/*
 * Adapted from EskiMojo14/eskimojo, revision 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { getProgressValue } from "#/shared/components/progress/value";
import { getWaveAmplitude } from "#/shared/components/progress/wave";

import { WavyLinearVisual } from "./wavy";

const progressBem = BEMHelper("linear-progress");

export interface LinearProgressProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  label: string;
  value?: number;
  max?: number;
  shape?: "flat" | "wavy";
}

export function LinearProgress({
  label,
  value,
  max = 1,
  shape = "flat",
  className,
  style,
  ...props
}: LinearProgressProps) {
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
        "--_linear-progress-value": fraction === undefined ? undefined : `${fraction * 100}%`,
        "--_linear-progress-fraction": fraction,
        "--_linear-progress-wave-target": amplitude,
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
        <WavyLinearVisual progress={fraction} />
      ) : (
        <span {...progressBem({ element: "visual" })} aria-hidden="true">
          <span {...progressBem({ element: "track", modifier: "leading" })} />
          <span {...progressBem({ element: "track", modifier: "trailing" })} />
          <span {...progressBem({ element: "indicator" })} hidden={progress === 0} />
          {progress !== undefined && progress < max && (
            <span {...progressBem({ element: "stop" })} />
          )}
        </span>
      )}
    </span>
  );
}

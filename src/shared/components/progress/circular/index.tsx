/*
 * Adapted from EskiMojo14/eskimojo, revision 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { getProgressValue } from "#/shared/components/progress/value";

const progressBem = BEMHelper("circular-progress");

// Arcs avoid Chromium's pathLength scaling drift at the beveled caps.
const ringPath = "M36 20A16 16 0 0 1 4 20A16 16 0 0 1 36 20";

interface CapProps {
  modifier: "indicator-start" | "indicator-end" | "track-start" | "track-end";
}

function Cap({ modifier }: CapProps) {
  return <path {...progressBem({ element: "cap", modifier })} d="M36 18 38 20 36 22 34 20Z" />;
}

export interface CircularProgressProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  label: string;
  value?: number;
  max?: number;
  track?: boolean;
}

export function CircularProgress({
  label,
  value,
  max = 1,
  track = true,
  className,
  style,
  ...props
}: CircularProgressProps) {
  const progress = getProgressValue(value, max);

  return (
    <span
      {...props}
      {...progressBem({
        modifier: progress === undefined ? "indeterminate" : "determinate",
        extra: className,
      })}
      style={{
        "--circular-progress-value": progress === undefined ? undefined : (progress / max) * 100,
        ...style,
      }}
    >
      <progress
        {...progressBem({ element: "semantics" })}
        aria-label={label}
        value={progress}
        max={max}
      />
      <svg
        {...progressBem({ element: "visual" })}
        viewBox="0 0 40 40"
        aria-hidden="true"
        focusable="false"
      >
        {track && (
          <g visibility={progress === max ? "hidden" : undefined}>
            <path {...progressBem({ element: "track" })} d={ringPath} />
            {progress !== 0 && (
              <>
                <Cap modifier="track-start" />
                <Cap modifier="track-end" />
              </>
            )}
          </g>
        )}
        <g visibility={progress === 0 ? "hidden" : undefined}>
          <path {...progressBem({ element: "indicator" })} d={ringPath} />
          {progress !== max && (
            <>
              <Cap modifier="indicator-start" />
              <Cap modifier="indicator-end" />
            </>
          )}
        </g>
      </svg>
    </span>
  );
}

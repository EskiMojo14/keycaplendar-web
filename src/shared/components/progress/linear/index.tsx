/*
 * Adapted from EskiMojo14/eskimojo, revision 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { getProgressValue } from "#/shared/components/progress/value";

const progressBem = BEMHelper("linear-progress");

export interface LinearProgressProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  label: string;
  value?: number;
  max?: number;
}

export function LinearProgress({
  label,
  value,
  max = 1,
  className,
  style,
  ...props
}: LinearProgressProps) {
  const progress = getProgressValue(value, max);

  return (
    <span
      {...props}
      {...progressBem({
        modifier: progress === undefined ? "indeterminate" : "determinate",
        extra: className,
      })}
      style={{
        "--linear-progress-value":
          progress === undefined ? undefined : `${(progress / max) * 100}%`,
        ...style,
      }}
    >
      <progress
        {...progressBem({ element: "semantics" })}
        aria-label={label}
        value={progress}
        max={max}
      />
      <span {...progressBem({ element: "visual" })} aria-hidden="true">
        <span {...progressBem({ element: "track", modifier: "leading" })} />
        <span {...progressBem({ element: "track", modifier: "trailing" })} />
        <span {...progressBem({ element: "indicator" })} hidden={progress === 0} />
        {progress !== undefined && progress < max && <span {...progressBem({ element: "stop" })} />}
      </span>
    </span>
  );
}

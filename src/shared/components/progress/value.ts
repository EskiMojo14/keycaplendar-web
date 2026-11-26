/*
 * Adapted from EskiMojo14/eskimojo, revision 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
export function getProgressValue(value: number | undefined, max: number) {
  if (!Number.isFinite(max) || max <= 0) {
    throw new RangeError("Progress max must be a positive finite number.");
  }

  if (value !== undefined && !Number.isFinite(value)) {
    throw new RangeError("Progress value must be finite.");
  }

  return value === undefined ? undefined : Math.min(max, Math.max(0, value));
}

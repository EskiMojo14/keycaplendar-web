import type { ChartAnimationOptions } from "@tanstack/charts";

import { spatialSprings, springTiming } from "#/shared/lib/springs";

/**
 * Tweens chart geometry between data updates, such as a filter or view change, with the
 * page's default spatial spring (`--md-sys-motion-spring-default-spatial`). Skipped for
 * reduced motion and on resize; server-rendered charts paint their final state.
 */
export const chartAnimation: ChartAnimationOptions = springTiming(
  spatialSprings.expressive.default,
);

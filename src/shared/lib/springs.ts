/**
 * Material 3 spring parameters and their analytic solution, shared by the CSS token
 * generator (scripts/generate-motion.ts) and JavaScript animations that need to match it.
 *
 * The damping ratios and stiffnesses are copied from Compose Material 3's
 * StandardMotionTokens.kt and ExpressiveMotionTokens.kt.
 */

export interface Spring {
  damping: number;
  stiffness: number;
}

export type SpringSpeed = "fast" | "default" | "slow";

export const spatialSprings: Record<"standard" | "expressive", Record<SpringSpeed, Spring>> = {
  standard: {
    fast: { damping: 0.9, stiffness: 1400 },
    default: { damping: 0.9, stiffness: 700 },
    slow: { damping: 0.9, stiffness: 300 },
  },
  expressive: {
    fast: { damping: 0.6, stiffness: 800 },
    default: { damping: 0.8, stiffness: 380 },
    slow: { damping: 0.8, stiffness: 200 },
  },
};

/** Effects springs never overshoot and are the same in both schemes. */
export const effectsSprings: Record<SpringSpeed, Spring> = {
  fast: { damping: 1, stiffness: 3800 },
  default: { damping: 1, stiffness: 1600 },
  slow: { damping: 1, stiffness: 800 },
};

/** How close to the target (as a fraction of the distance) counts as settled. */
const settleThreshold = 0.001;

/** Progress (0 at rest → 1 at the target) after t seconds, for mass 1 starting at rest. */
export function springPosition({ damping: z, stiffness }: Spring, t: number): number {
  const w0 = Math.sqrt(stiffness);

  if (z >= 1) {
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  }

  const wd = w0 * Math.sqrt(1 - z * z);

  return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
}

/** Seconds until the spring stays within settleThreshold of the target. */
export function springSettleTime(spring: Spring): number {
  const step = 0.0005;
  let lastOutside = 0;

  for (let t = 0; t < 5; t += step) {
    if (Math.abs(1 - springPosition(spring, t)) > settleThreshold) lastOutside = t;
  }

  return lastOutside + step;
}

/**
 * A spring as a duration in milliseconds and an easing function over normalised time,
 * matching the generated CSS `linear()` token for the same spring.
 */
export function springTiming(spring: Spring): {
  duration: number;
  easing: (progress: number) => number;
} {
  const seconds = springSettleTime(spring);

  return {
    duration: Math.round(seconds * 1000),
    easing: (progress) => (progress >= 1 ? 1 : springPosition(spring, progress * seconds)),
  };
}

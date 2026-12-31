import { LinearWavyPathCache, linearWavyStopIndicator, toSvgPathData } from "@kyralabs/m3e-shapes";
import { useCallback, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import {
  advanceWave,
  getWaveAmplitude,
  readWaveNumber,
  useWaveAnimation,
  type WaveClock,
  type WaveFrame,
} from "#/shared/components/progress/wave";

const progressBem = BEMHelper("linear-progress");

interface WavyLinearVisualProps {
  progress: number | undefined;
}

export function WavyLinearVisual({ progress }: WavyLinearVisualProps) {
  const [initial] = useState(() => {
    const cache = new LinearWavyPathCache();
    const fractions = progress === undefined ? [0, 0.25, 0, 0] : [0, progress];
    const paths = cache.paths({
      width: 240,
      height: 10,
      wavelength: progress === undefined ? 20 : 40,
      fractions,
      amplitude: getWaveAmplitude(progress),
      waveOffset: 0,
      gap: 4,
      stroke: 4,
      trackStroke: 4,
    });
    const first = paths.progress[0];
    if (!first) throw new Error("Linear wave geometry is missing its first progress path.");
    const stop =
      progress === undefined ? null : linearWavyStopIndicator(progress, 240, 4, paths.capWidth, 4);
    return { cache, paths, first, stop };
  });
  const visualRef = useRef<SVGSVGElement>(null);
  const trackRef = useRef<SVGPathElement>(null);
  const firstRef = useRef<SVGPathElement>(null);
  const secondRef = useRef<SVGPathElement>(null);
  const stopRef = useRef<SVGCircleElement>(null);
  const clockRef = useRef<WaveClock>({ offset: 0 });

  const draw = useCallback(
    ({ visual, width, height, time, reducedMotion }: WaveFrame) => {
      const style = getComputedStyle(visual);
      const stroke = readWaveNumber(style, "stroke-width");
      const amplitude = readWaveNumber(style, "--_linear-progress-wave-amplitude");
      const current = readWaveNumber(style, "--_linear-progress-wave-current");
      const offset = advanceWave(clockRef.current, time, 1000, !reducedMotion && amplitude > 0);
      const fractions =
        progress === undefined
          ? [
              readWaveNumber(style, "--_linear-progress-wave-first-tail"),
              readWaveNumber(style, "--_linear-progress-wave-first-head"),
              readWaveNumber(style, "--_linear-progress-wave-second-tail"),
              readWaveNumber(style, "--_linear-progress-wave-second-head"),
            ]
          : [0, current];
      const paths = initial.cache.paths({
        width,
        height,
        wavelength: progress === undefined ? 20 : 40,
        fractions,
        amplitude,
        waveOffset: offset,
        gap: 4,
        stroke,
        trackStroke: stroke,
      });
      const first = paths.progress[0];
      if (!first) throw new Error("Linear wave geometry is missing its first progress path.");

      const viewBox = `0 0 ${width} ${height}`;
      if (visual.getAttribute("viewBox") !== viewBox) visual.setAttribute("viewBox", viewBox);
      trackRef.current?.setAttribute("d", toSvgPathData(paths.track));
      firstRef.current?.setAttribute("d", toSvgPathData(first));
      secondRef.current?.setAttribute("d", toSvgPathData(paths.progress[1] ?? []));

      if (progress !== undefined && stopRef.current) {
        const stop = linearWavyStopIndicator(current, width, 4, paths.capWidth, stroke);
        stopRef.current.setAttribute("cx", String(stop ? stop.x + stop.size / 2 : width));
        stopRef.current.setAttribute("cy", String(height / 2));
        stopRef.current.setAttribute("r", String(stop ? stop.size / 2 : 0));
      }

      return (
        progress === undefined ||
        (!reducedMotion &&
          (amplitude > 0 ||
            Math.abs(current - progress) > 0.0001 ||
            Math.abs(amplitude - getWaveAmplitude(progress)) > 0.0001))
      );
    },
    [initial, progress],
  );
  useWaveAnimation(visualRef, draw);

  return (
    <svg
      ref={visualRef}
      {...progressBem({ element: "wave" })}
      viewBox="0 0 240 10"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        ref={trackRef}
        {...progressBem({ element: "wave-track" })}
        d={toSvgPathData(initial.paths.track)}
      />
      <path
        ref={firstRef}
        {...progressBem({ element: "wave-indicator" })}
        d={toSvgPathData(initial.first)}
      />
      <path
        ref={secondRef}
        {...progressBem({ element: "wave-indicator" })}
        d={toSvgPathData(initial.paths.progress[1] ?? [])}
      />
      {progress !== undefined && (
        <circle
          ref={stopRef}
          {...progressBem({ element: "wave-stop" })}
          cx={initial.stop ? initial.stop.x + initial.stop.size / 2 : 240}
          cy={5}
          r={initial.stop ? initial.stop.size / 2 : 0}
        />
      )}
    </svg>
  );
}

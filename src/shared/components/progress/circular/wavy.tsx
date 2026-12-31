import {
  CircularWavyPathCache,
  circularWavyVertexCount,
  toSvgPathData,
} from "@kyralabs/m3e-shapes";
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

const progressBem = BEMHelper("circular-progress");

interface WavyCircularVisualProps {
  progress: number | undefined;
  track: boolean;
}

export function WavyCircularVisual({ progress, track }: WavyCircularVisualProps) {
  const [initial] = useState(() => {
    const cache = new CircularWavyPathCache();
    const paths = cache.paths(
      {
        size: 48,
        wavelength: 15,
        start: 0,
        end: progress ?? 0.25,
        amplitude: getWaveAmplitude(progress),
        waveOffset: 0,
        motion: true,
        gap: 4,
        stroke: 4,
        trackStroke: 4,
      },
      false,
    );
    return { cache, paths };
  });
  const cacheRef = useRef(initial.cache);
  const strokeRef = useRef(4);
  const visualRef = useRef<SVGSVGElement>(null);
  const trackRef = useRef<SVGPathElement>(null);
  const indicatorRef = useRef<SVGPathElement>(null);
  const clockRef = useRef<WaveClock>({ offset: 0 });

  const draw = useCallback(
    ({ visual, width, height, time, reducedMotion }: WaveFrame) => {
      const size = Math.min(width, height);
      const style = getComputedStyle(visual);
      const stroke = readWaveNumber(style, "stroke-width");
      const current = readWaveNumber(style, "--_circular-progress-wave-current");
      const amplitude = readWaveNumber(style, "--_circular-progress-wave-amplitude");
      const scale = (size - stroke) / 44;
      if (scale <= 0) {
        throw new RangeError("Circular progress stroke must be smaller than its size.");
      }

      if (strokeRef.current !== stroke) {
        cacheRef.current = new CircularWavyPathCache();
        strokeRef.current = stroke;
      }

      const wavelength = 15 * scale;
      const vertices = circularWavyVertexCount(size, wavelength, stroke);
      const motion = amplitude > 0;
      const offset = advanceWave(clockRef.current, time, vertices * 1000, !reducedMotion && motion);
      const paths = cacheRef.current.paths(
        {
          size,
          wavelength,
          start: 0,
          end: current,
          amplitude,
          waveOffset: offset,
          motion,
          gap: 4 * scale,
          stroke,
          trackStroke: stroke,
        },
        amplitude > 0 && amplitude < 1,
      );

      const viewBox = `0 0 ${size} ${size}`;
      if (visual.getAttribute("viewBox") !== viewBox) visual.setAttribute("viewBox", viewBox);
      trackRef.current?.setAttribute("d", toSvgPathData(paths.track));
      indicatorRef.current?.setAttribute("d", current === 0 ? "" : toSvgPathData(paths.progress));

      return (
        (progress === undefined && !reducedMotion) ||
        (!reducedMotion &&
          progress !== undefined &&
          (amplitude > 0 ||
            Math.abs(current - progress) > 0.0001 ||
            Math.abs(amplitude - getWaveAmplitude(progress)) > 0.0001))
      );
    },
    [progress],
  );
  useWaveAnimation(visualRef, draw);

  return (
    <svg
      ref={visualRef}
      {...progressBem({ element: "wave" })}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <g {...progressBem({ element: "wave-rotation" })}>
        {track && (
          <path
            ref={trackRef}
            {...progressBem({ element: "wave-track" })}
            d={toSvgPathData(initial.paths.track)}
          />
        )}
        <path
          ref={indicatorRef}
          {...progressBem({ element: "wave-indicator" })}
          d={progress === 0 ? "" : toSvgPathData(initial.paths.progress)}
        />
      </g>
    </svg>
  );
}

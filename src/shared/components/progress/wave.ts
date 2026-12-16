import { useEffect, type RefObject } from "react";

export interface WaveFrame {
  visual: SVGSVGElement;
  width: number;
  height: number;
  time: number;
  reducedMotion: boolean;
}

export interface WaveClock {
  offset: number;
  time?: number;
}

type DrawWave = (frame: WaveFrame) => boolean;

export function getWaveAmplitude(progress: number | undefined) {
  return progress === undefined || (progress > 0.1 && progress < 0.95) ? 1 : 0;
}

export function readWaveNumber(style: CSSStyleDeclaration, property: string) {
  const raw = style.getPropertyValue(property);
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`Expected a number for ${property}, received "${raw}".`);
  }
  return value;
}

export function advanceWave(clock: WaveClock, time: number, duration: number, moving: boolean) {
  if (moving && clock.time !== undefined) {
    // Avoid a sudden phase jump after a background tab resumes.
    const elapsed = Math.min(time - clock.time, 100);
    clock.offset = (clock.offset + elapsed / duration) % 1;
  }
  clock.time = moving ? time : undefined;
  return clock.offset;
}

export function useWaveAnimation(visualRef: RefObject<SVGSVGElement | null>, draw: DrawWave) {
  useEffect(() => {
    const element = visualRef.current;
    if (!element) return undefined;
    const visual: SVGSVGElement = element;

    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frame = 0;

    function schedule() {
      if (!frame) frame = requestAnimationFrame(render);
    }

    function render(time: number) {
      frame = 0;
      if (!visual.isConnected || width <= 0 || height <= 0) return;

      const keepAnimating = draw({
        visual,
        width,
        height,
        time,
        reducedMotion: preference.matches,
      });
      if (keepAnimating) schedule();
    }

    const observer = new ResizeObserver((entries) => {
      const bounds = entries[0]?.contentRect;
      if (!bounds) return;
      width = bounds.width;
      height = bounds.height;
      schedule();
    });

    observer.observe(visual);
    preference.addEventListener("change", schedule);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener("change", schedule);
    };
  });
}

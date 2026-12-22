import { argbFromHex, Hct, hexFromArgb } from "@material/material-color-utilities";

export interface HctColor {
  hue: number;
  chroma: number;
  tone: number;
}

export type HctChannel = keyof HctColor;

export interface ChannelRange {
  min: number;
  max: number;
}

export const channelRanges = {
  hue: { min: 0, max: 360 },
  // HCT can request more chroma than sRGB can show; the solver clamps it.
  chroma: { min: 0, max: 150 },
  tone: { min: 0, max: 100 },
} as const satisfies Record<HctChannel, ChannelRange>;

const hexPattern = /^#?(?:[\da-f]{3}|[\da-f]{6})$/i;

export const isHexColor = (value: string) => hexPattern.test(value.trim());

const leadingHash = /^#/;

/** Hex fields show their `#` as a prefix, so the input holds only the digits. */
export const hexFieldText = (value: string) => value.trim().replace(leadingHash, "");

/** Restores the `#` to a hex field's text, whether or not the editor typed or pasted one. */
export function hexFromFieldText(text: string): string {
  const digits = hexFieldText(text);
  return digits && `#${digits}`;
}

/** Lowercase `#rrggbb`, expanding shorthand and adding a missing `#`. */
export function normalizeHex(value: string): string {
  const argb = argbFromHex(value.trim());
  return hexFromArgb(argb);
}

export function hctFromHex(hex: string): HctColor {
  const argb = argbFromHex(hex.trim());
  const { hue, chroma, tone } = Hct.fromInt(argb);
  return { hue, chroma, tone };
}

export function hexFromHct({ hue, chroma, tone }: HctColor): string {
  const argb = Hct.from(hue, chroma, tone).toInt();
  return hexFromArgb(argb);
}

export const clampChannel = (channel: HctChannel, value: number) => {
  const { min, max } = channelRanges[channel];
  return Math.min(max, Math.max(min, value));
};

const gradientStopCount = 24;

/** Gradient stops showing how the color changes along one channel. */
export function channelGradient(
  color: HctColor,
  channel: HctChannel,
  sliderValue: number,
  hex: string,
): string {
  const { min, max } = channelRanges[channel];
  const selectedFraction = (sliderValue - min) / (max - min);
  const stops: Array<string> = [];
  let addedSelectedStop = false;
  for (let index = 0; index <= gradientStopCount; index++) {
    const fraction = index / gradientStopCount;
    if (!addedSelectedStop && fraction >= selectedFraction) {
      stops.push(`${hex} ${selectedFraction * 100}%`);
      addedSelectedStop = true;
    }
    if (fraction === selectedFraction) continue;

    const channelValue = min + (max - min) * fraction;
    const stopHex = hexFromHct({ ...color, [channel]: channelValue });
    stops.push(`${stopHex} ${fraction * 100}%`);
  }
  return stops.join(", ");
}

/** Rounds to at most two decimal places for display. */
export const formatChannel = (value: number) => String(Math.round(value * 100) / 100);

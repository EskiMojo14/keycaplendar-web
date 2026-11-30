import { useState } from "react";
import type { ChangeEvent, ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { TextField } from "#/shared/components/text-field";

import { ColorSlider } from "./color-slider";
import * as copy from "./copy";
import {
  channelGradient,
  channelRanges,
  clampChannel,
  formatChannel,
  hctFromHex,
  hexFromHct,
  isHexColor,
  normalizeHex,
} from "./hct";
import type { HctChannel, HctColor } from "./hct";

const pickerBem = BEMHelper("color-picker");

const channels = ["hue", "chroma", "tone"] as const satisfies Array<HctChannel>;

const channelLabels = {
  hue: copy.hue,
  chroma: copy.chroma,
  tone: copy.tone,
} as const satisfies Record<HctChannel, string>;

type PickerField = "hex" | HctChannel;

interface FieldDraft {
  field: PickerField;
  text: string;
}

interface PickerState {
  /** The normalized hex last received or emitted, used to detect outside changes. */
  hex: string;
  /** The requested HCT values, which may exceed what the hex color can represent. */
  color: HctColor;
}

export interface ColorPickerProps extends Omit<
  ComponentPropsWithRef<"fieldset">,
  "children" | "defaultValue" | "name" | "onChange"
> {
  /** Group label, shown as a legend unless hidden. */
  label: string;
  hideLabel?: boolean;
  hexTrailingIcon?: ReactNode;
  /** Any `#rgb` or `#rrggbb` color. */
  value: string;
  /** Receives a lowercase `#rrggbb` color. */
  onValueChange: (hex: string) => void;
  /** Submits the hex color with a form. */
  name?: string;
}

function stateFromHex(hex: string): PickerState {
  const normalized = normalizeHex(hex);
  const color = hctFromHex(normalized);
  return { hex: normalized, color };
}

export function ColorPicker({
  className,
  label,
  hideLabel,
  hexTrailingIcon,
  name,
  onValueChange,
  value,
  ...fieldsetProps
}: ColorPickerProps) {
  const [state, setState] = useState(() => stateFromHex(value));
  const [draft, setDraft] = useState<FieldDraft | null>(null);

  // Keep the requested HCT values while the value matches, so hue survives zero
  // chroma and sliders don't snap to the gamut-clamped color.
  const normalizedValue = normalizeHex(value);
  let current = state;
  if (normalizedValue !== state.hex) {
    current = stateFromHex(normalizedValue);
    setState(current);
  }
  const { color, hex } = current;

  const commitColor = (nextColor: HctColor) => {
    const nextHex = hexFromHct(nextColor);
    setState({ hex: nextHex, color: nextColor });
    if (nextHex !== hex) onValueChange(nextHex);
  };

  const fieldText = (field: PickerField) => {
    if (draft?.field === field) return draft.text;
    if (field === "hex") return hex.toUpperCase();
    return formatChannel(color[field]);
  };

  const commitHex = (text: string) => {
    const next = stateFromHex(text);
    setState(next);
    if (next.hex !== hex) onValueChange(next.hex);
  };

  const handleHexChange = (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.currentTarget.value;
    setDraft({ field: "hex", text });
    if (isHexColor(text)) commitHex(text);
  };

  const handleChannelText = (channel: HctChannel, event: ChangeEvent<HTMLInputElement>) => {
    const text = event.currentTarget.value;
    setDraft({ field: channel, text });
    const parsed = event.currentTarget.valueAsNumber;
    if (!Number.isFinite(parsed)) return;
    const channelValue = clampChannel(channel, parsed);
    commitColor({ ...color, [channel]: channelValue });
  };

  const handleSlider = (channel: HctChannel, channelValue: number) => {
    commitColor({ ...color, [channel]: channelValue });
  };

  const clearDraft = () => setDraft(null);

  return (
    <fieldset
      {...pickerBem({ extra: className ?? "" })}
      aria-label={hideLabel ? label : undefined}
      {...fieldsetProps}
    >
      {!hideLabel && <legend {...pickerBem({ element: "label" })}>{label}</legend>}
      <TextField
        {...pickerBem({ element: "field", modifier: "hex" })}
        label={copy.hex}
        name={name}
        value={fieldText("hex")}
        onChange={handleHexChange}
        onBlur={clearDraft}
        autoComplete="off"
        spellCheck={false}
        maxLength={7}
        trailingIcon={hexTrailingIcon}
        interactiveLeadingIcon
        leadingIcon={
          <span {...pickerBem({ element: "swatch" })} style={{ background: hex }}>
            <input
              {...pickerBem({ element: "native-input" })}
              type="color"
              aria-label={copy.chooseColor}
              value={hex}
              onChange={(event) => {
                clearDraft();
                commitHex(event.currentTarget.value);
              }}
            />
          </span>
        }
      />
      {channels.map((channel) => {
        const { min, max } = channelRanges[channel];
        const channelLabel = channelLabels[channel];
        // Match the native step so the browser doesn't sanitize React's controlled value.
        const sliderValue = Math.round(color[channel]);
        const gradient = channelGradient(color, channel, sliderValue, hex);
        return (
          <div key={channel} {...pickerBem({ element: "channel", modifier: channel })}>
            <TextField
              {...pickerBem({ element: "field" })}
              label={channelLabel}
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step="any"
              value={fieldText(channel)}
              onChange={(event) => handleChannelText(channel, event)}
              onBlur={clearDraft}
            />
            <ColorSlider
              label={channelLabel}
              valueText={channel === "hue" ? copy.hueValueText(sliderValue) : undefined}
              min={min}
              max={max}
              value={sliderValue}
              gradient={gradient}
              onValueChange={(channelValue) => handleSlider(channel, channelValue)}
            />
          </div>
        );
      })}
    </fieldset>
  );
}

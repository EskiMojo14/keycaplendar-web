import { materialShape } from "@kyralabs/m3e-shapes";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { ChangeEvent, ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { UnmarkedFields } from "#/shared/components/field-requirements";
import { MenuSheet } from "#/shared/components/menu";
import type { MenuSheetTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field";
import { extendedColorSeed } from "#/shared/constants/colors";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
import { unsafeKeys } from "#/utils";

import { ColorSlider } from "./color-slider";
import * as copy from "./copy";
import {
  channelGradient,
  channelRanges,
  clampChannel,
  formatChannel,
  hctFromHex,
  hexFieldText,
  hexFromFieldText,
  hexFromHct,
  isHexColor,
  normalizeHex,
} from "./hct";
import type { HctChannel, HctColor } from "./hct";
import { ColorSwatch } from "./swatch";

import presetColorStyles from "./preset-colors.gen.css?url";

const pickerBem = BEMHelper("color-picker");

const presetShape = materialShape("SoftBurst");
const selectedPresetShape = materialShape("Clover4Leaf");

const channels = ["hue", "chroma", "tone"] as const satisfies Array<HctChannel>;

const channelLabels = {
  hue: copy.hue,
  chroma: copy.chroma,
  tone: copy.tone,
} as const satisfies Record<HctChannel, string>;

type PickerField = "hex" | HctChannel;

type FieldDraft = { field: PickerField; text: string };

interface PickerState {
  /** The normalized hex last received or emitted, used to detect outside changes. */
  hex: string;
  /** The requested HCT values, which may exceed what the hex color can represent. */
  color: HctColor;
}

interface PickerEditingState {
  selection: PickerState;
  draft: FieldDraft | null;
}

function initialPickerState(hex: string): PickerEditingState {
  const selection = stateFromHex(hex);
  return { selection, draft: null };
}

const pickerReducers = {
  colourChanged(state: PickerEditingState, action: PayloadAction<PickerState>) {
    state.selection = action.payload;
  },
  valueReplaced(state: PickerEditingState, action: PayloadAction<PickerState>) {
    state.selection = action.payload;
    state.draft = null;
  },
  fieldEdited(state: PickerEditingState, action: PayloadAction<FieldDraft>) {
    state.draft = action.payload;
  },
  draftCleared(state: PickerEditingState) {
    state.draft = null;
  },
};

export interface ColorPickerProps extends Omit<
  ComponentPropsWithRef<"fieldset">,
  "children" | "defaultValue" | "name" | "form" | "onChange"
> {
  /** Group label, shown as a legend unless hidden. */
  label: string;
  textFieldVariant?: SingleLineTextFieldProps["variant"];
  hideLabel?: boolean;
  /** Optional reset control shown in the preset palette. */
  resetAction?: ReactNode;
  /** Highlighted preset. Omit to derive from `value`; use null for no selection. */
  selectedPreset?: string | null;
  /** Called when a preset is activated, including when its value is unchanged. */
  onPresetSelect?: (hex: string, origin: HTMLElement) => void;
  /** Any `#rgb` or `#rrggbb` color. */
  value: string;
  /** Receives a lowercase `#rrggbb` color. */
  onValueChange: (hex: string) => void;
}

interface PresetColorPaletteProps {
  selectedHex: string | null;
  onSelect: (hex: string, origin: HTMLElement) => void;
  resetAction?: ReactNode;
}

function renderPresetColorTrigger(triggerProps: MenuSheetTriggerProps) {
  return (
    <IconButton
      {...triggerProps}
      className={
        pickerBem({
          element: "preset-trigger",
          extra: triggerProps.className,
        }).className
      }
      tooltip={copy.presetColors}
      color="tonal"
      shape={presetShape}
      icon={<MdSymbol>palette</MdSymbol>}
    />
  );
}

function PresetColorPalette({ selectedHex, onSelect, resetAction }: PresetColorPaletteProps) {
  return (
    <MenuSheet
      align="end"
      className={pickerBem({ element: "preset-popover" }).className}
      data-density="medium"
      triggerClassName="menu-sheet-trigger"
      trigger={renderPresetColorTrigger}
      // The named preset group isn't a form fieldset.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={copy.presetColors}
    >
      <div {...pickerBem({ element: "preset-grid" })} data-preset-colors="">
        {unsafeKeys(copy.colourLabels).map((preset) => {
          const presetHex = extendedColorSeed(preset);
          const selected = selectedHex === presetHex;
          const onColor = `--md-extended-color-${preset}-on-color`;
          const onContainer = `--md-extended-color-${preset}-on-color-container`;

          return (
            <IconButton
              key={preset}
              {...pickerBem({ element: "preset-swatch-button" })}
              tooltip={copy.colourLabels[preset]}
              selected={selected}
              shape={presetShape}
              selectedShape={selectedPresetShape}
              size="small"
              color="outlined"
              style={{
                "--_preset-color": `var(--md-extended-color-${preset}-color)`,
                "--_preset-on-color": `var(${onColor})`,
                "--_preset-on-color-is-light": schemeLightnessValue(onColor),
                "--_preset-color-container": `var(--md-extended-color-${preset}-color-container)`,
                "--_preset-on-color-container": `var(${onContainer})`,
                "--_preset-on-color-container-is-light": schemeLightnessValue(onContainer),
              }}
              icon={
                <MdSymbol className={pickerBem({ element: "preset-icon" }).className}>
                  colorize
                </MdSymbol>
              }
              onClick={(event) => {
                // IconButton uses default prevention to skip selection feedback.
                if (selected) event.preventDefault();
                onSelect(presetHex, event.currentTarget);
              }}
            />
          );
        })}
      </div>
      {resetAction && <div {...pickerBem({ element: "preset-reset" })}>{resetAction}</div>}
    </MenuSheet>
  );
}

function stateFromHex(hex: string): PickerState {
  if (!isHexColor(hex)) throw new Error("ColorPicker requires a valid hex colour.");
  const normalized = normalizeHex(hex);
  const color = hctFromHex(normalized);
  return { hex: normalized, color };
}

export function ColorPicker({
  className,
  label,
  textFieldVariant,
  hideLabel,
  resetAction,
  selectedPreset,
  onPresetSelect,
  onValueChange,
  value,
  ...fieldsetProps
}: ColorPickerProps) {
  const [picker, pickerActions] = useLocalSlice({
    initialArg: value,
    init: initialPickerState,
    reducers: pickerReducers,
  });

  // Keep the requested HCT values while the value matches, so hue survives zero
  // chroma and sliders don't snap to the gamut-clamped color.
  const normalizedValue = normalizeHex(value);
  let current = picker.selection;
  if (normalizedValue !== picker.selection.hex) {
    current = stateFromHex(normalizedValue);
    pickerActions.valueReplaced(current);
  }
  const { color, hex } = current;

  const commitColor = (nextColor: HctColor) => {
    const nextHex = hexFromHct(nextColor);
    pickerActions.colourChanged({ hex: nextHex, color: nextColor });
    if (nextHex !== hex) onValueChange(nextHex);
  };

  const fieldText = (field: PickerField) => {
    if (picker.draft?.field === field) return picker.draft.text;
    if (field === "hex") return hexFieldText(hex.toUpperCase());
    return formatChannel(color[field]);
  };

  const commitHex = (text: string) => {
    const next = stateFromHex(text);
    pickerActions.colourChanged(next);
    if (next.hex !== hex) onValueChange(next.hex);
  };

  const handlePresetSelect = (presetHex: string, origin: HTMLElement) => {
    commitHex(presetHex);
    onPresetSelect?.(presetHex, origin);
  };

  const handleHexChange = (event: ChangeEvent<HTMLInputElement>) => {
    const text = hexFieldText(event.currentTarget.value);
    pickerActions.fieldEdited({ field: "hex", text });
    if (isHexColor(text)) commitHex(hexFromFieldText(text));
  };

  const handleChannelText = (channel: HctChannel, event: ChangeEvent<HTMLInputElement>) => {
    const text = event.currentTarget.value;
    pickerActions.fieldEdited({ field: channel, text });
    const parsed = event.currentTarget.valueAsNumber;
    if (!Number.isFinite(parsed)) return;
    const channelValue = clampChannel(channel, parsed);
    commitColor({ ...color, [channel]: channelValue });
  };

  const handleSlider = (channel: HctChannel, channelValue: number) => {
    commitColor({ ...color, [channel]: channelValue });
  };

  return (
    <UnmarkedFields>
      {/* The precedence suspends the picker until the presets have their colours. */}
      <link rel="stylesheet" href={presetColorStyles} precedence="preset-colors" />
      <fieldset
        {...pickerBem({ extra: className ?? "" })}
        aria-label={hideLabel ? label : undefined}
        {...fieldsetProps}
      >
        {!hideLabel && <legend {...pickerBem({ element: "label" })}>{label}</legend>}
        <TextField
          {...pickerBem({ element: "field", modifier: "hex" })}
          label={copy.hex}
          variant={textFieldVariant}
          prefix="#"
          readPrefix={false}
          value={fieldText("hex")}
          onChange={handleHexChange}
          onBlur={pickerActions.draftCleared}
          autoComplete="off"
          spellCheck={false}
          // Leaves room to paste a hex with its `#`, which the field removes.
          maxLength={7}
          trailingIcon={
            <PresetColorPalette
              selectedHex={selectedPreset === undefined ? hex : selectedPreset}
              onSelect={handlePresetSelect}
              resetAction={resetAction}
            />
          }
          interactiveLeadingIcon
          leadingIcon={
            <ColorSwatch
              value={hex}
              onChange={(event) => {
                pickerActions.draftCleared();
                commitHex(event.currentTarget.value);
              }}
            />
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
                variant={textFieldVariant}
                suffix={channel === "hue" ? copy.degreesSuffix : undefined}
                type="number"
                inputMode="decimal"
                min={min}
                max={max}
                step="any"
                value={fieldText(channel)}
                onChange={(event) => handleChannelText(channel, event)}
                onBlur={pickerActions.draftCleared}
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
    </UnmarkedFields>
  );
}

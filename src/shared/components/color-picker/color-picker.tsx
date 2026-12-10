import { materialShape } from "@kyralabs/m3e-shapes";
import type { ChangeEvent, ComponentPropsWithRef, ReactNode } from "react";
import { useRef } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MenuSheet } from "#/shared/components/menu";
import type { MenuSheetTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { extendedColorSeed } from "#/shared/constants/colors";
import { useLocalSlice } from "#/shared/hooks/use-local-slice";
import { useNativeFormValue } from "#/shared/hooks/use-native-form-value";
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
  hexFromHct,
  isHexColor,
  normalizeHex,
} from "./hct";
import type { HctChannel, HctColor } from "./hct";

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

type FieldDraft =
  | { field: "hex"; text: string; status: "editing" | "invalid" }
  | { field: HctChannel; text: string };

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
  colourChanged(state: PickerEditingState, action: useLocalSlice.PayloadAction<PickerState>) {
    state.selection = action.payload;
  },
  valueReplaced(state: PickerEditingState, action: useLocalSlice.PayloadAction<PickerState>) {
    state.selection = action.payload;
    state.draft = null;
  },
  fieldEdited(state: PickerEditingState, action: useLocalSlice.PayloadAction<FieldDraft>) {
    state.draft = action.payload;
  },
  draftCleared(state: PickerEditingState) {
    state.draft = null;
  },
  validationFailed(state: PickerEditingState) {
    if (state.draft?.field === "hex") state.draft.status = "invalid";
  },
};

export interface ColorPickerProps extends Omit<
  ComponentPropsWithRef<"fieldset">,
  "children" | "defaultValue" | "name" | "onChange"
> {
  /** Group label, shown as a legend unless hidden. */
  label: string;
  hideLabel?: boolean;
  /** Optional reset control shown in the preset palette. */
  resetAction?: ReactNode;
  /** Highlighted preset. Omit to derive from `value`; use null for no selection. */
  selectedPreset?: string | null;
  /** Called when a preset is activated, including when its value is unchanged. */
  onPresetSelect?: (hex: string, origin: HTMLElement) => void;
  /** Any `#rgb` or `#rrggbb` color. */
  value?: string;
  defaultValue?: string;
  /** Receives a lowercase `#rrggbb` color. */
  onValueChange?: (hex: string) => void;
  /** Submits the hex color with a form. */
  name?: string;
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
      aria-label={copy.presetColors}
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
      <div {...pickerBem({ element: "preset-grid" })}>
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
              tooltipAsLabel
              selected={selected}
              shape={presetShape}
              selectedShape={selectedPresetShape}
              size="small"
              color="outlined"
              style={{
                "--preset-color": `var(--md-extended-color-${preset}-color)`,
                "--preset-on-color": `var(${onColor})`,
                "--preset-on-color-is-light": schemeLightnessValue(onColor),
                "--preset-color-container": `var(--md-extended-color-${preset}-color-container)`,
                "--preset-on-color-container": `var(${onContainer})`,
                "--preset-on-color-container-is-light": schemeLightnessValue(onContainer),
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
  hideLabel,
  resetAction,
  selectedPreset,
  onPresetSelect,
  name,
  form,
  onValueChange,
  value: valueProp,
  defaultValue = "#000000",
  ...fieldsetProps
}: ColorPickerProps) {
  const nativeRef = useRef<HTMLInputElement>(null);
  const [picker, pickerActions] = useLocalSlice({
    initialArg: valueProp ?? defaultValue,
    init: initialPickerState,
    reducers: pickerReducers,
  });
  const { value, setValue } = useNativeFormValue({
    ref: nativeRef,
    value: valueProp,
    defaultValue,
    onValueChange,
    onReset: (restored) => {
      const restoredSelection = stateFromHex(restored);
      pickerActions.valueReplaced(restoredSelection);
    },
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
    if (nextHex !== hex) setValue(nextHex);
  };

  const fieldText = (field: PickerField) => {
    if (picker.draft?.field === field) return picker.draft.text;
    if (field === "hex") return hex.toUpperCase();
    return formatChannel(color[field]);
  };

  const commitHex = (text: string) => {
    const next = stateFromHex(text);
    pickerActions.colourChanged(next);
    if (next.hex !== hex) setValue(next.hex);
  };

  const handlePresetSelect = (presetHex: string, origin: HTMLElement) => {
    commitHex(presetHex);
    onPresetSelect?.(presetHex, origin);
  };

  const handleHexChange = (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.currentTarget.value;
    pickerActions.fieldEdited({ field: "hex", text, status: "editing" });
    if (isHexColor(text)) commitHex(text);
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

  const validationError =
    picker.draft?.field === "hex" && picker.draft.status === "invalid" ? copy.invalidHex : "";

  return (
    <fieldset
      {...pickerBem({ extra: className ?? "" })}
      aria-label={hideLabel ? label : undefined}
      form={form}
      {...fieldsetProps}
    >
      {!hideLabel && <legend {...pickerBem({ element: "label" })}>{label}</legend>}
      <TextField
        {...pickerBem({ element: "field", modifier: "hex" })}
        label={copy.hex}
        form={form}
        value={fieldText("hex")}
        onChange={handleHexChange}
        onBlur={pickerActions.draftCleared}
        autoComplete="off"
        spellCheck={false}
        maxLength={7}
        required
        pattern="#?[a-fA-F0-9]{3}([a-fA-F0-9]{3})?"
        error={validationError}
        onInvalid={pickerActions.validationFailed}
        trailingIcon={
          <PresetColorPalette
            selectedHex={selectedPreset === undefined ? hex : selectedPreset}
            onSelect={handlePresetSelect}
            resetAction={resetAction}
          />
        }
        interactiveLeadingIcon
        leadingIcon={
          <span {...pickerBem({ element: "swatch" })} style={{ background: hex }}>
            <input
              {...pickerBem({ element: "native-input" })}
              type="color"
              ref={nativeRef}
              name={name}
              form={form}
              aria-label={copy.chooseColor}
              value={hex}
              onChange={(event) => {
                pickerActions.draftCleared();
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
              form={form}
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
  );
}

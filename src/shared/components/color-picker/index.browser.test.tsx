import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { SoundContext, DensityContext } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";

import { ColorPicker } from "./index";

type FormEntries = Array<[string, FormDataEntryValue]>;

test("colour pickers submit one canonical hex value through external forms and honour reset cancellation", async () => {
  const submitted = vi.fn<(entries: FormEntries) => void>();
  const changed = vi.fn<(hex: string) => void>();
  let cancelReset = true;
  await page.render(
    <>
      <form
        id="colour-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted([...data]);
        }}
        onReset={(event) => {
          if (cancelReset) event.preventDefault();
        }}
      >
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <ColorPicker
        label="Seed colour"
        name="colour"
        form="colour-form"
        defaultValue="#abc"
        onValueChange={changed}
      />
    </>,
  );
  const field = page.getByRole("textbox", { name: "Hex colour" });
  await field.fill("#123456");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenLastCalledWith([["colour", "#123456"]]);
  changed.mockClear();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).toHaveValue("#123456");
  cancelReset = false;
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).toHaveValue("#AABBCC");
  expect(changed).not.toHaveBeenCalled();
  await field.fill("#oops");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenCalledTimes(1);
  await expect.element(field).toHaveAttribute("aria-invalid", "true");
  await expect.element(field).toHaveFocus();
});

interface PickerHarnessProps {
  initialValue: string;
  onValueChange: (hex: string) => void;
  onPresetSelect?: (hex: string) => void;
}

function PickerHarness({ initialValue, onValueChange, onPresetSelect }: PickerHarnessProps) {
  const [value, setValue] = useState(initialValue);
  const handleValueChange = (hex: string) => {
    setValue(hex);
    onValueChange(hex);
  };
  return (
    <ColorPicker
      label="Seed colour"
      value={value}
      onValueChange={handleValueChange}
      onPresetSelect={onPresetSelect}
    />
  );
}

test("typing a hex color updates the HCT channels", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(<PickerHarness initialValue="#000000" onValueChange={onValueChange} />);
  await expect.element(page.getByRole("group", { name: "Seed colour" })).toBeInTheDocument();
  const hexField = page.getByRole("textbox", { name: "Hex colour" });
  await userEvent.clear(hexField);
  await userEvent.type(hexField, "#ffffff");
  expect(onValueChange).toHaveBeenLastCalledWith("#ffffff");
  await expect.element(page.getByRole("spinbutton", { name: "Tone" })).toHaveValue(100);
  await expect.element(page.getByRole("slider", { name: "Tone" })).toHaveValue("100");
});

test("choosing a native color updates the hex field and HCT controls", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(<PickerHarness initialValue="#abc" onValueChange={onValueChange} />);
  const swatch = page.getByLabelText("Choose colour");
  await expect.element(swatch).toHaveValue("#aabbcc");
  await swatch.fill("#ffffff");
  expect(onValueChange).toHaveBeenLastCalledWith("#ffffff");
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#FFFFFF");
  await expect.element(page.getByRole("slider", { name: "Tone" })).toHaveValue("100");
});

test("choosing a preset color keeps the palette open until dismissed", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.viewport(360, 800);
  await page.render(<PickerHarness initialValue="#009bcd" onValueChange={onValueChange} />);
  const trigger = page.getByRole("button", { name: "Preset colours" });

  await userEvent.click(trigger);
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  const palette = page.getByRole("group", { name: "Preset colours" });
  await expect.element(palette).toBeVisible();
  const paletteRect = palette.element().getBoundingClientRect();
  const triggerRect = trigger.element().getBoundingClientRect();
  expect(Math.abs(paletteRect.right - triggerRect.right)).toBeLessThanOrEqual(1);

  await userEvent.tab();
  const redPreset = page.getByRole("button", { name: "Red" });
  await expect.element(redPreset).toHaveFocus();
  await expect.element(page.getByRole("tooltip")).toHaveTextContent("Red");
  await userEvent.keyboard("{Enter}");

  expect(onValueChange).toHaveBeenLastCalledWith("#f44336");
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#F44336");
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  await expect.element(redPreset).toHaveAttribute("aria-pressed", "true");
  await expect.element(redPreset).toHaveFocus();

  await expect.element(page.getByRole("tooltip")).toHaveTextContent("Red");
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  await expect.element(redPreset).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await expect.element(trigger).toHaveFocus();
});

test("choosing beige emits its seed and selects the swatch", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(<PickerHarness initialValue="#009bcd" onValueChange={onValueChange} />);
  await userEvent.click(page.getByRole("button", { name: "Preset colours" }));
  const beige = page.getByRole("button", { name: "Beige" });
  await userEvent.click(beige);
  expect(onValueChange).toHaveBeenLastCalledWith("#d6c3a3");
  await expect.element(beige).toHaveAttribute("aria-pressed", "true");
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#D6C3A3");
});

test("small-density swatches keep their expanded targets separate", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(
    <DensityContext value={{ density: "small", setDensity: () => {} }}>
      <div data-density="small">
        <PickerHarness initialValue="#009bcd" onValueChange={onValueChange} />
      </div>
    </DensityContext>,
  );
  await page.getByRole("button", { name: "Preset colours" }).click();
  const redPreset = page.getByRole("button", { name: "Red" });

  // Press the lower expanded target, outside the visible 32px button.
  await redPreset.click({ position: { x: 20, y: 36 }, force: true });

  expect(onValueChange).toHaveBeenLastCalledWith("#f44336");
  await expect.element(redPreset).toHaveAttribute("aria-pressed", "true");
});

test("does not play feedback when activating the selected preset", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using startSound = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  const onPresetSelect = vi.fn<(hex: string) => void>();
  await page.render(
    <SoundContext value={{ sound: true, setSound: () => {} }}>
      <PickerHarness
        initialValue="#009bcd"
        onValueChange={() => {}}
        onPresetSelect={onPresetSelect}
      />
    </SoundContext>,
  );
  const trigger = page.getByRole("button", { name: "Preset colours" });

  await userEvent.click(trigger);
  const redPreset = page.getByRole("button", { name: "Red" });
  await userEvent.click(redPreset);
  await expect.poll(() => startSound.mock.calls.length).toBe(1);
  expect(triggerHaptic).toHaveBeenCalledExactlyOnceWith("selection");
  await expect.element(redPreset).toHaveAttribute("aria-pressed", "true");

  triggerHaptic.mockClear();
  startSound.mockClear();
  await userEvent.click(redPreset);

  expect(triggerHaptic).not.toHaveBeenCalled();
  expect(startSound).not.toHaveBeenCalled();
  expect(onPresetSelect).toHaveBeenCalledTimes(2);
  expect(onPresetSelect).toHaveBeenLastCalledWith("#f44336");
});

test("the reset action is inside the palette and does not dismiss it", async () => {
  const reset = vi.fn<() => void>();
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(
    <ColorPicker
      label="Seed colour"
      value="#009bcd"
      onValueChange={onValueChange}
      resetAction={
        <IconButton
          color="outlined"
          shape="square"
          size="small"
          aria-label="Use default palette"
          tooltip="Use default palette"
          icon={<MdSymbol>restore</MdSymbol>}
          onClick={reset}
        />
      }
    />,
  );
  const trigger = page.getByRole("button", { name: "Preset colours" });

  await userEvent.click(trigger);
  const resetButton = page.getByRole("button", { name: "Use default palette" });
  await expect.element(resetButton).toBeVisible();
  await userEvent.tab();
  for (let index = 0; index < 20; index += 1) {
    await userEvent.tab();
  }
  await expect.element(resetButton).toHaveFocus();
  await expect.element(page.getByRole("tooltip")).toHaveTextContent("Use default palette");
  await userEvent.keyboard("{Enter}");

  expect(reset).toHaveBeenCalledOnce();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
});

test("sliders change the color from the keyboard", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(<PickerHarness initialValue="#009bcd" onValueChange={onValueChange} />);
  const hueSlider = page.getByRole("slider", { name: "Hue" });
  await userEvent.click(page.getByRole("spinbutton", { name: "Hue" }));
  await userEvent.tab();
  await expect.element(hueSlider).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  expect(onValueChange).toHaveBeenCalledTimes(1);
  await expect.element(page.getByRole("spinbutton", { name: "Hue" })).toHaveValue(234);
  await expect.element(hueSlider).toHaveAttribute("aria-valuetext", "234 degrees");
  const toneSlider = page.getByRole("slider", { name: "Tone" });
  await userEvent.click(toneSlider);
  await userEvent.keyboard("{End}");
  expect(onValueChange).toHaveBeenLastCalledWith("#ffffff");
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#FFFFFF");
});

test("hue is kept while chroma passes through zero", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(<PickerHarness initialValue="#009bcd" onValueChange={onValueChange} />);
  const hueField = page.getByRole("spinbutton", { name: "Hue" });
  const chromaField = page.getByRole("spinbutton", { name: "Chroma" });
  const hueInput = hueField.element();
  if (!(hueInput instanceof HTMLInputElement)) throw new TypeError("Expected a hue input.");
  const initialHue = hueInput.valueAsNumber;
  await userEvent.clear(chromaField);
  await userEvent.type(chromaField, "0");
  const greyHex = onValueChange.mock.lastCall?.[0] ?? "";
  expect(greyHex.slice(1, 3)).toBe(greyHex.slice(3, 5));
  await expect.element(hueField).toHaveValue(initialHue);
  await userEvent.clear(chromaField);
  await userEvent.type(chromaField, "40");
  await expect.element(hueField).toHaveValue(initialHue);
});

test("an outside value change replaces the edited channels", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  const { rerender } = await page.render(
    <ColorPicker label="Seed colour" value="#009bcd" onValueChange={onValueChange} />,
  );
  await page.getByRole("textbox", { name: "Hex colour" }).fill("#oops");
  await rerender(<ColorPicker label="Seed colour" value="#000" onValueChange={onValueChange} />);
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#000000");
  await expect.element(page.getByRole("spinbutton", { name: "Tone" })).toHaveValue(0);
  expect(onValueChange).not.toHaveBeenCalled();
});

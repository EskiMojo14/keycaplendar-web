import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ColorPicker } from "./index";

interface PickerHarnessProps {
  initialValue: string;
  onValueChange: (hex: string) => void;
}

function PickerHarness({ initialValue, onValueChange }: PickerHarnessProps) {
  const [value, setValue] = useState(initialValue);
  const handleValueChange = (hex: string) => {
    setValue(hex);
    onValueChange(hex);
  };
  return <ColorPicker label="Seed color" value={value} onValueChange={handleValueChange} />;
}

test("typing a hex color updates the HCT channels", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(<PickerHarness initialValue="#000000" onValueChange={onValueChange} />);
  await expect.element(page.getByRole("group", { name: "Seed color" })).toBeInTheDocument();
  const hexField = page.getByRole("textbox", { name: "Hex color" });
  await userEvent.clear(hexField);
  await userEvent.type(hexField, "#ffffff");
  expect(onValueChange).toHaveBeenLastCalledWith("#ffffff");
  await expect.element(page.getByRole("spinbutton", { name: "Tone" })).toHaveValue(100);
  await expect.element(page.getByRole("slider", { name: "Tone" })).toHaveValue("100");
});

test("choosing a native color updates the hex field and HCT controls", async () => {
  const onValueChange = vi.fn<(hex: string) => void>();
  await page.render(<PickerHarness initialValue="#abc" onValueChange={onValueChange} />);
  const swatch = page.getByLabelText("Choose color");
  await expect.element(swatch).toHaveValue("#aabbcc");
  await swatch.fill("#ffffff");
  expect(onValueChange).toHaveBeenLastCalledWith("#ffffff");
  await expect.element(page.getByRole("textbox", { name: "Hex color" })).toHaveValue("#FFFFFF");
  await expect.element(page.getByRole("slider", { name: "Tone" })).toHaveValue("100");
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
  await expect.element(page.getByRole("textbox", { name: "Hex color" })).toHaveValue("#FFFFFF");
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
    <ColorPicker label="Seed color" value="#009bcd" onValueChange={onValueChange} />,
  );
  await rerender(<ColorPicker label="Seed color" value="#000" onValueChange={onValueChange} />);
  await expect.element(page.getByRole("textbox", { name: "Hex color" })).toHaveValue("#000000");
  await expect.element(page.getByRole("spinbutton", { name: "Tone" })).toHaveValue(0);
  expect(onValueChange).not.toHaveBeenCalled();
});

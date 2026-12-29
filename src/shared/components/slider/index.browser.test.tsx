import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { HapticsContext, SoundContext } from "#/shared/components/prefs/context";

import { RangeSlider, Slider } from ".";
import type { RangeSliderProps, SliderProps } from ".";

function ControlledSlider(props: SliderProps) {
  const [value, setValue] = useState(props.value);
  return (
    <Slider
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        props.onValueChange(next);
      }}
    />
  );
}

function ControlledRangeSlider(props: RangeSliderProps) {
  const [value, setValue] = useState(props.value);
  return (
    <RangeSlider
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        props.onValueChange(next);
      }}
    />
  );
}

test("sliders in a disabled fieldset ignore track clicks", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using changed = vi.fn<(value: number) => void>();
  await page.render(
    <fieldset disabled>
      <ControlledSlider
        label="Disabled"
        value={50}
        maxValue={100}
        step={10}
        onValueChange={changed}
      />
    </fieldset>,
  );
  const disabled = page.getByRole("group", { name: "Disabled", exact: true });
  const bounds = disabled.element().getBoundingClientRect();
  await disabled.click({ position: { x: bounds.width * 0.75, y: bounds.height * 0.75 } });
  expect(changed).not.toHaveBeenCalled();
  expect(trigger).not.toHaveBeenCalled();
  await expect
    .element(page.getByRole("slider", { name: "Disabled", exact: true }))
    .toHaveValue("50");
});

test("a discrete slider exposes its accessible value and reports numeric keyboard changes", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using now = vi.spyOn(performance, "now");
  using onValueChange = vi.fn<(value: number) => void>();
  using onValueChangeFinished = vi.fn<(value: number) => void>();
  await page.render(
    <ControlledSlider
      aria-label="Brightness"
      value={50}
      minValue={0}
      maxValue={100}
      step={10}
      onValueChange={onValueChange}
      onValueChangeFinished={onValueChangeFinished}
    />,
  );

  const slider = page.getByRole("slider", { name: "Brightness" });
  await userEvent.tab();
  await expect.element(slider).toHaveFocus();
  now.mockReturnValue(1000);
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(slider).toHaveValue("60");
  expect(onValueChange).toHaveBeenLastCalledWith(60);
  expect(onValueChangeFinished).toHaveBeenLastCalledWith(60);
  expect(trigger).toHaveBeenCalledExactlyOnceWith("selection");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveValue("70");
  expect(trigger).toHaveBeenCalledTimes(1);
  now.mockReturnValue(1060);
  await userEvent.keyboard("{End}");
  await expect.element(slider).toHaveValue("100");
  expect(trigger).toHaveBeenCalledTimes(2);
  now.mockReturnValue(1120);
  await userEvent.keyboard("{ArrowRight}");
  expect(trigger).toHaveBeenCalledTimes(2);
});

test("range thumbs keep their accessible names and cannot cross", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using onValueChange = vi.fn<(value: [number, number]) => void>();
  await page.render(
    <ControlledRangeSlider
      aria-label="Price"
      thumbLabels={["Minimum price", "Maximum price"]}
      value={[20, 80]}
      minValue={0}
      maxValue={100}
      step={10}
      onValueChange={onValueChange}
    />,
  );

  const minimum = page.getByRole("slider", { name: /Minimum price/ });
  const maximum = page.getByRole("slider", { name: /Maximum price/ });
  await userEvent.tab();
  await expect.element(minimum).toHaveFocus();
  await userEvent.keyboard("{End}");

  await expect.element(minimum).toHaveValue("80");
  await expect.element(maximum).toHaveValue("80");
  expect(onValueChange).toHaveBeenLastCalledWith([80, 80]);
  expect(trigger).toHaveBeenCalledExactlyOnceWith("selection");
});

test("a controlled slider reflects the value supplied by its caller", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const result = await page.render(
    <Slider
      aria-label="Volume"
      value={30}
      onValueChange={() => {}}
      minValue={0}
      maxValue={100}
      step={10}
    />,
  );
  const slider = page.getByRole("slider", { name: "Volume" });
  await expect.element(slider).toHaveValue("30");

  await result.rerender(
    <Slider
      aria-label="Volume"
      value={70}
      onValueChange={() => {}}
      minValue={0}
      maxValue={100}
      step={10}
    />,
  );
  await expect.element(slider).toHaveValue("70");
  expect(trigger).not.toHaveBeenCalled();
});

test("a vertical slider without a visible label responds to track clicks", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(
    <ControlledSlider
      aria-label="Bass"
      onValueChange={() => {}}
      value={0}
      minValue={0}
      maxValue={100}
      orientation="vertical"
      style={{ blockSize: 240 }}
    />,
  );

  await page.getByRole("group", { name: "Bass" }).click();

  await expect.element(page.getByRole("slider", { name: "Bass" })).toHaveValue("50");
  expect(trigger).not.toHaveBeenCalled();
});

test("discrete track selection is haptic-only and honours the haptics preference", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  using now = vi.spyOn(performance, "now");
  using changed = vi.fn<(value: number) => void>();
  const renderSlider = (haptics: boolean) => (
    <HapticsContext value={{ haptics, setHaptics: () => {} }}>
      <SoundContext value={{ sound: true, setSound: () => {} }}>
        <ControlledSlider
          label="Brightness"
          value={0}
          maxValue={100}
          step={10}
          onValueChange={changed}
        />
      </SoundContext>
    </HapticsContext>
  );
  const { rerender } = await page.render(renderSlider(true));
  now.mockReturnValue(1000);
  await page.getByRole("group", { name: "Brightness" }).click();
  await expect.element(page.getByRole("slider", { name: "Brightness" })).toHaveValue("50");
  expect(trigger).toHaveBeenCalledExactlyOnceWith("selection");
  expect(start).not.toHaveBeenCalled();
  await rerender(renderSlider(false));
  now.mockReturnValue(1060);
  await userEvent.keyboard("{End}");
  await expect.element(page.getByRole("slider", { name: "Brightness" })).toHaveValue("100");
  expect(trigger).toHaveBeenCalledTimes(1);
  expect(start).not.toHaveBeenCalled();
  expect(changed).toHaveBeenLastCalledWith(100);
});

test("native reset leaves controlled sliders at their current values", async () => {
  using changed = vi.fn<(value: number | [number, number]) => void>();
  await page.render(
    <form>
      <ControlledSlider
        label="Brightness"
        value={20}
        maxValue={100}
        step={10}
        onValueChange={changed}
      />
      <ControlledRangeSlider
        label="Price"
        value={[10, 90]}
        maxValue={100}
        step={10}
        onValueChange={changed}
      />
      <button type="reset">Reset</button>
    </form>,
  );
  const brightness = page.getByRole("slider", { name: "Brightness" });
  const start = page.getByRole("slider", { name: /Range start/ });
  const end = page.getByRole("slider", { name: /Range end/ });
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.tab();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(brightness).toHaveValue("30");
  await expect.element(start).toHaveValue("20");
  await expect.element(end).toHaveValue("80");
  const changes = changed.mock.calls.length;

  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(brightness).toHaveValue("30");
  await expect.element(start).toHaveValue("20");
  await expect.element(end).toHaveValue("80");
  expect(changed).toHaveBeenCalledTimes(changes);
});

test("sliders named by another element use its text in their thumbs' names", async () => {
  await page.render(
    <>
      <h2 id="volume-heading">Volume</h2>
      <Slider aria-labelledby="volume-heading" value={0.5} onValueChange={() => {}} />
      <h2 id="years-heading">Years</h2>
      <RangeSlider
        aria-labelledby="years-heading"
        thumbLabels={["First year", "Last year"]}
        value={[2020, 2024]}
        minValue={2015}
        maxValue={2026}
        step={1}
        onValueChange={() => {}}
      />
    </>,
  );

  await expect
    .element(page.getByRole("slider", { name: "Volume", exact: true }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "First year Years", exact: true }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "Last year Years", exact: true }))
    .toBeInTheDocument();
});

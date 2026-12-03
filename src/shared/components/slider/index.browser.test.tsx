import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { HapticsContext } from "#/shared/components/prefs/context";

import { RangeSlider, Slider } from "./index";

type FormEntries = Array<[string, FormDataEntryValue]>;

test("native forms submit range endpoints and restore both defaults without change callbacks", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const submitted = vi.fn<(entries: FormEntries) => void>();
  const changed = vi.fn<(value: number | [number, number]) => void>();
  let cancelReset = true;
  await page.render(
    <>
      <form
        id="slider-form"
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
      <Slider
        label="Brightness"
        name="brightness"
        form="slider-form"
        defaultValue={50}
        maxValue={100}
        step={10}
        onValueChange={changed}
      />
      <RangeSlider
        label="Price"
        thumbLabels={["Minimum price", "Maximum price"]}
        name="price"
        form="slider-form"
        defaultValue={[20, 80]}
        maxValue={100}
        step={10}
        onValueChange={changed}
      />
      <fieldset disabled>
        <Slider
          label="Disabled"
          name="disabled"
          form="slider-form"
          defaultValue={50}
          maxValue={100}
          step={10}
          onValueChange={changed}
        />
      </fieldset>
    </>,
  );
  const brightness = page.getByRole("slider", { name: "Brightness" });
  const minimum = page.getByRole("slider", { name: /Minimum price/ });
  const maximum = page.getByRole("slider", { name: /Maximum price/ });
  const disabled = page.getByRole("group", { name: "Disabled", exact: true });
  const bounds = disabled.element().getBoundingClientRect();
  await disabled.click({ position: { x: bounds.width * 0.75, y: bounds.height * 0.75 } });
  expect(changed).not.toHaveBeenCalled();
  expect(trigger).not.toHaveBeenCalled();
  await expect
    .element(page.getByRole("slider", { name: "Disabled", exact: true }))
    .toHaveValue("50");
  brightness.element().focus();
  await userEvent.keyboard("{End}");
  maximum.element().focus();
  await userEvent.keyboard("{Home}");
  minimum.element().focus();
  await userEvent.keyboard("{Home}");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenLastCalledWith([
    ["brightness", "100"],
    ["price", "0"],
    ["price", "20"],
  ]);
  changed.mockClear();
  trigger.mockClear();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(brightness).toHaveValue("100");
  await expect.element(minimum).toHaveValue("0");
  await expect.element(maximum).toHaveValue("20");
  cancelReset = false;
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(brightness).toHaveValue("50");
  await expect.element(minimum).toHaveValue("20");
  await expect.element(maximum).toHaveValue("80");
  expect(changed).not.toHaveBeenCalled();
  expect(trigger).not.toHaveBeenCalled();
});

test("controlled sliders retain their authoritative values on native reset", async () => {
  const changed = vi.fn<(value: number | [number, number]) => void>();
  await page.render(
    <form>
      <Slider
        label="Brightness"
        name="brightness"
        value={70}
        defaultValue={20}
        maxValue={100}
        onValueChange={changed}
      />
      <RangeSlider
        label="Price"
        value={[40, 60]}
        defaultValue={[10, 90]}
        maxValue={100}
        onValueChange={changed}
      />
      <button type="reset">Reset</button>
    </form>,
  );
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(page.getByRole("slider", { name: "Brightness" })).toHaveValue("70");
  await expect.element(page.getByRole("slider", { name: /Range start/ })).toHaveValue("40");
  await expect.element(page.getByRole("slider", { name: /Range end/ })).toHaveValue("60");
  expect(changed).not.toHaveBeenCalled();
});

test("a discrete slider exposes its accessible value and reports keyboard changes", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using now = vi.spyOn(performance, "now");
  const onValueChange = vi.fn<(value: number) => void>();
  await page.render(
    <Slider
      aria-label="Brightness"
      defaultValue={50}
      minValue={0}
      maxValue={100}
      step={10}
      onValueChange={onValueChange}
    />,
  );

  const slider = page.getByRole("slider", { name: "Brightness" });
  await userEvent.tab();
  await expect.element(slider).toHaveFocus();
  now.mockReturnValue(1000);
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(slider).toHaveValue("60");
  expect(onValueChange).toHaveBeenLastCalledWith(60);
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

test("an uncontrolled single slider defaults to its minimum and reports numeric callbacks", async () => {
  const onValueChange = vi.fn<(value: number) => void>();
  const onValueChangeFinished = vi.fn<(value: number) => void>();
  await page.render(
    <Slider
      aria-label="Brightness"
      minValue={0}
      maxValue={100}
      step={10}
      onValueChange={onValueChange}
      onValueChangeFinished={onValueChangeFinished}
    />,
  );

  const slider = page.getByRole("slider", { name: "Brightness" });
  await expect.element(slider).toHaveValue("0");
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(slider).toHaveValue("10");
  expect(onValueChange).toHaveBeenLastCalledWith(10);
  expect(onValueChangeFinished).toHaveBeenLastCalledWith(10);
});

test("range thumbs keep their accessible names and cannot cross", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const onValueChange = vi.fn<(value: [number, number]) => void>();
  await page.render(
    <RangeSlider
      aria-label="Price"
      thumbLabels={["Minimum price", "Maximum price"]}
      defaultValue={[20, 80]}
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

test("an uncontrolled range slider defaults to both endpoints", async () => {
  const onValueChange = vi.fn<(value: [number, number]) => void>();
  await page.render(
    <RangeSlider
      aria-label="Price"
      thumbLabels={["Minimum price", "Maximum price"]}
      minValue={0}
      maxValue={100}
      step={10}
      onValueChange={onValueChange}
    />,
  );

  const minimum = page.getByRole("slider", { name: /Minimum price/ });
  const maximum = page.getByRole("slider", { name: /Maximum price/ });
  await expect.element(minimum).toHaveValue("0");
  await expect.element(maximum).toHaveValue("100");
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(minimum).toHaveValue("10");
  await expect.element(maximum).toHaveValue("100");
  expect(onValueChange).toHaveBeenLastCalledWith([10, 100]);
});

test("a controlled slider reflects the value supplied by its caller", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const result = await page.render(
    <Slider aria-label="Volume" value={30} minValue={0} maxValue={100} step={10} />,
  );
  const slider = page.getByRole("slider", { name: "Volume" });
  await expect.element(slider).toHaveValue("30");

  await result.rerender(
    <Slider aria-label="Volume" value={70} minValue={0} maxValue={100} step={10} />,
  );
  await expect.element(slider).toHaveValue("70");
  expect(trigger).not.toHaveBeenCalled();
});

test("a vertical slider without a visible label responds to track clicks", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(
    <Slider
      aria-label="Bass"
      defaultValue={0}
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
  const changed = vi.fn<(value: number) => void>();
  const renderSlider = (haptics: boolean) => (
    <HapticsContext value={{ haptics, setHaptics: () => {} }}>
      <Slider
        label="Brightness"
        defaultValue={0}
        maxValue={100}
        step={10}
        onValueChange={changed}
      />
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

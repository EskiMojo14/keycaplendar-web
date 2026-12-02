import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { RangeSlider, Slider } from "./index";

test("a discrete slider exposes its accessible value and reports keyboard changes", async () => {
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
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(slider).toHaveValue("60");
  expect(onValueChange).toHaveBeenLastCalledWith(60);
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
  const result = await page.render(
    <Slider aria-label="Volume" value={30} minValue={0} maxValue={100} />,
  );
  const slider = page.getByRole("slider", { name: "Volume" });
  await expect.element(slider).toHaveValue("30");

  await result.rerender(<Slider aria-label="Volume" value={70} minValue={0} maxValue={100} />);
  await expect.element(slider).toHaveValue("70");
});

test("a vertical slider without a visible label responds to track clicks", async () => {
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
});

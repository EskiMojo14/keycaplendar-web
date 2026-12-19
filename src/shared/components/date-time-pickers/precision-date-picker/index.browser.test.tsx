import { createRef, useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { PrecisionDatePicker } from ".";
import type { DatePrecision, PrecisionDatePickerProps } from ".";

type PickerHarnessProps = Partial<PrecisionDatePickerProps>;

function PickerHarness({
  value: initialValue = null,
  precision: initialPrecision = "day",
  onValueChange,
  onPrecisionChange,
  ...props
}: PickerHarnessProps) {
  const [value, setValue] = useState(initialValue);
  const [precision, setPrecision] = useState(initialPrecision);
  return (
    <PrecisionDatePicker
      label="Estimated arrival"
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
      precision={precision}
      onPrecisionChange={(next) => {
        setPrecision(next);
        onPrecisionChange?.(next);
      }}
    />
  );
}

interface PickerFormProps extends PickerHarnessProps {
  onSubmit: () => void;
}

function PickerForm({ onSubmit, ...props }: PickerFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <PickerHarness {...props} />
      <button type="submit">Save arrival</button>
    </form>
  );
}

test("precision changes normalise the date and report both values", async () => {
  using changed = vi.fn<(value: string | null) => void>();
  using precisionChanged = vi.fn<(precision: DatePrecision) => void>();
  await page.viewport(1280, 900);
  await page.render(
    <PickerHarness
      value="2026-03-18"
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  await expect
    .element(page.getByRole("group", { name: "Estimated arrival", exact: true }))
    .toBeVisible();
  await expect.element(page.getByText("Estimated arrival", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveValue("March");
  expect(changed).toHaveBeenLastCalledWith("2026-03-01");
  expect(precisionChanged).toHaveBeenLastCalledWith("month");
  await page.getByRole("button", { name: "Quarter", exact: true }).click();
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q1");
  expect(changed).toHaveBeenLastCalledWith("2026-01-01");
  expect(precisionChanged).toHaveBeenLastCalledWith("quarter");
  await page.getByRole("button", { name: "Year", exact: true }).click();
  await expect.element(page.getByRole("combobox")).not.toBeInTheDocument();
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2026");
  expect(precisionChanged).toHaveBeenLastCalledWith("year");
  expect(changed).toHaveBeenCalledTimes(2);
});

test("finer precision preserves the normalised date and reselecting it stays silent", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using changed = vi.fn<(value: string | null) => void>();
  using precisionChanged = vi.fn<(precision: DatePrecision) => void>();
  await page.render(
    <PickerHarness
      precision="quarter"
      value="2026-03-18"
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  const quarter = page.getByRole("button", { name: "Quarter", exact: true });
  await quarter.click();
  expect(trigger).not.toHaveBeenCalled();
  expect(changed).not.toHaveBeenCalled();
  expect(precisionChanged).not.toHaveBeenCalled();
  await userEvent.keyboard("{ArrowLeft}");
  const month = page.getByRole("button", { name: "Month", exact: true });
  await expect.element(month).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(month).toBePressed();
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveValue("January");
  expect(trigger).toHaveBeenCalledExactlyOnceWith("selection");
  expect(changed).toHaveBeenCalledExactlyOnceWith("2026-01-01");
  await page.getByRole("button", { name: "Day", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "Day" })).toHaveValue("01/01/2026");
  expect(precisionChanged).toHaveBeenLastCalledWith("day");
});

test("partial dates block submission when switching precision", async () => {
  using submitted = vi.fn<() => void>();
  using changed = vi.fn<(value: string | null) => void>();
  await page.render(<PickerForm onValueChange={changed} onSubmit={submitted} />);
  const save = page.getByRole("button", { name: "Save arrival" });
  await save.click();
  expect(submitted).toHaveBeenCalledOnce();
  submitted.mockClear();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await page.getByRole("textbox", { name: "Year" }).fill("2026");
  await save.click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveFocus();
  await page.getByRole("option", { name: "March", exact: true }).click();
  expect(changed).toHaveBeenLastCalledWith("2026-03-01");
  await save.click();
  expect(submitted).toHaveBeenCalledOnce();
  await page.getByRole("textbox", { name: "Year" }).fill("20");
  await save.click();
  expect(submitted).toHaveBeenCalledOnce();
  await expect
    .element(page.getByRole("textbox", { name: "Year" }))
    .toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Year", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("");
  await save.click();
  expect(submitted).toHaveBeenCalledTimes(2);
});

test("prop updates replace the shown date and precision without change callbacks", async () => {
  using changed = vi.fn<(value: string | null) => void>();
  using precisionChanged = vi.fn<(precision: DatePrecision) => void>();
  const { rerender } = await page.render(
    <PrecisionDatePicker
      label="Estimated arrival"
      precision="quarter"
      value="2026-08-19"
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q3");
  await rerender(
    <PrecisionDatePicker
      label="Estimated arrival"
      precision="month"
      value="2028-11-21"
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveValue("November");
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2028");
  expect(changed).not.toHaveBeenCalled();
  expect(precisionChanged).not.toHaveBeenCalled();
});

test("day precision keeps its value across responsive variants and validates required dates", async () => {
  using submitted = vi.fn<() => void>();
  using changed = vi.fn<(value: string | null) => void>();
  await page.viewport(1280, 900);
  await page.render(
    <PickerForm value="2026-03-18" required onValueChange={changed} onSubmit={submitted} />,
  );
  const field = page.getByRole("textbox", { name: "Day" });
  await field.fill("19/03/2026");
  await userEvent.tab();
  await userEvent.keyboard("{Escape}");
  await page.viewport(800, 900);
  await expect.element(field).toHaveValue("19/03/2026");
  await field.fill("18/03/2026");
  await userEvent.tab();
  await page.getByRole("button", { name: "Choose date" }).click();
  await page.getByRole("button", { name: "Friday, 20 March 2026", exact: false }).click();
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenLastCalledWith("2026-03-20");
  await page.getByRole("button", { name: "Save arrival" }).click();
  expect(submitted).toHaveBeenCalledOnce();
  await page.getByRole("button", { name: "Year", exact: true }).click();
  await page.getByRole("textbox", { name: "Year" }).fill("");
  await page.getByRole("button", { name: "Day", exact: true }).click();
  submitted.mockClear();
  await page.getByRole("button", { name: "Save arrival" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveAttribute("aria-invalid", "true");
});

test("the ref follows the first visible input as precision changes", async () => {
  const ref = createRef<HTMLInputElement>();
  await page.render(<PickerHarness value="2026-03-18" ref={ref} />);
  expect(ref.current).toBe(page.getByRole("textbox", { name: "Day" }).element());

  await page.getByRole("button", { name: "Quarter", exact: true }).click();
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toBeVisible();
  expect(ref.current).toBe(page.getByRole("combobox", { name: "Quarter" }).element());

  await page.getByRole("button", { name: "Year", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "Year" })).toBeVisible();
  expect(ref.current).toBe(page.getByRole("textbox", { name: "Year" }).element());
});

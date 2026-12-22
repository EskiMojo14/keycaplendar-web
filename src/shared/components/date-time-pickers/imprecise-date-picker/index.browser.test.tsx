import { createRef, useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ImpreciseDatePicker } from ".";
import type { ImpreciseDatePickerProps } from ".";

import "./index.css";

function PickerHarness(props: ImpreciseDatePickerProps) {
  const [value, setValue] = useState(props.value);
  return (
    <ImpreciseDatePicker
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        props.onValueChange(next);
      }}
    />
  );
}

test("month selection survives incomplete years and emits a first-of-month ISO date", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  await page.render(<PickerHarness precision="month" value={null} onValueChange={onValueChange} />);
  const month = page.getByRole("combobox", { name: "Month" });
  await userEvent.click(month);
  await userEvent.keyboard("March{ArrowDown}{Enter}");
  await expect.element(month).toHaveValue("March");
  expect(onValueChange).toHaveBeenLastCalledWith(null);

  const year = page.getByRole("textbox", { name: "Year" });
  await userEvent.fill(year, "2026");
  expect(onValueChange).toHaveBeenLastCalledWith("2026-03-01");
  await userEvent.clear(year);
  await expect.element(month).toHaveValue("March");
  expect(onValueChange).toHaveBeenLastCalledWith(null);
  await userEvent.fill(year, "2027");
  expect(onValueChange).toHaveBeenLastCalledWith("2027-03-01");
});

test("a year can be entered before choosing a quarter", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  await page.render(
    <PickerHarness precision="quarter" value={null} onValueChange={onValueChange} />,
  );
  await userEvent.fill(page.getByRole("textbox", { name: "Year" }), "2024");
  await userEvent.click(page.getByRole("combobox", { name: "Quarter" }));
  await userEvent.click(page.getByRole("option", { name: "Q4" }));
  expect(onValueChange).toHaveBeenLastCalledWith("2024-10-01");
});

test("year precision uses January and rejects zero, short and non-numeric years", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  await page.render(
    <PickerHarness precision="year" value="2024-01-01" onValueChange={onValueChange} />,
  );
  await expect.element(page.getByRole("combobox")).not.toBeInTheDocument();
  const year = page.getByRole("textbox", { name: "Year" });
  for (const invalid of ["0000", "24", "abcd", "10000"]) {
    await userEvent.fill(year, invalid);
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    await expect.element(year).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(year)
      .toHaveAccessibleDescription("Enter a four-digit year from 0001 to 9999.");
  }
  await userEvent.fill(year, "0001");
  expect(onValueChange).toHaveBeenLastCalledWith("0001-01-01");
  await expect.element(year).not.toHaveAttribute("aria-invalid", "true");
});

test("external values and precision changes replace partial entries", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  const { rerender } = await page.render(
    <ImpreciseDatePicker precision="month" value="2026-03-01" onValueChange={onValueChange} />,
  );
  await userEvent.fill(page.getByRole("textbox", { name: "Year" }), "20");
  await rerender(
    <ImpreciseDatePicker precision="quarter" value="2028-08-01" onValueChange={onValueChange} />,
  );
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q3");
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2028");
});

interface PickerFormProps extends ImpreciseDatePickerProps {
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

test("optional dates allow an empty value but block submission of either incomplete field", async () => {
  using submitted = vi.fn<() => void>();
  using changed = vi.fn<(value: string | null) => void>();
  await page.render(
    <PickerForm precision="month" value={null} onValueChange={changed} onSubmit={submitted} />,
  );
  const save = page.getByRole("button", { name: "Save arrival" });
  const year = page.getByRole("textbox", { name: "Year" });
  const month = page.getByRole("combobox", { name: "Month" });
  await userEvent.click(save);
  expect(submitted).toHaveBeenCalledOnce();
  submitted.mockClear();

  await userEvent.fill(year, "2026");
  await userEvent.click(save);
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(month).toHaveFocus();
  await expect.element(month).toHaveAttribute("aria-invalid", "true");
  await userEvent.click(page.getByRole("option", { name: "March" }));
  expect(changed).toHaveBeenLastCalledWith("2026-03-01");
  await userEvent.click(save);
  expect(submitted).toHaveBeenCalledOnce();
  submitted.mockClear();

  await userEvent.clear(year);
  await userEvent.click(save);
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(year).toHaveFocus();
  await expect
    .element(year)
    .toHaveAccessibleDescription("Enter a four-digit year from 0001 to 9999.");
  expect(changed).toHaveBeenLastCalledWith(null);
});

test("required year-only dates block submission until the year is valid", async () => {
  using submitted = vi.fn<() => void>();
  using changed = vi.fn<(value: string | null) => void>();
  await page.render(
    <PickerForm
      precision="year"
      value={null}
      onValueChange={changed}
      required
      onSubmit={submitted}
    />,
  );
  const year = page.getByRole("textbox", { name: "Year" });
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(year).toHaveFocus();
  await expect.element(year).toHaveAttribute("aria-invalid", "true");
  await userEvent.fill(year, "0000");
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted).not.toHaveBeenCalled();
  await userEvent.fill(year, "2024");
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted).toHaveBeenCalledOnce();
  expect(changed).toHaveBeenLastCalledWith("2024-01-01");
});

test("the ref receives the first visible input for each precision", async () => {
  const ref = createRef<HTMLInputElement>();
  const { rerender } = await page.render(
    <ImpreciseDatePicker precision="quarter" value={null} onValueChange={() => {}} ref={ref} />,
  );
  expect(ref.current).toBe(page.getByRole("combobox", { name: "Quarter" }).element());

  await rerender(
    <ImpreciseDatePicker precision="year" value={null} onValueChange={() => {}} ref={ref} />,
  );
  expect(ref.current).toBe(page.getByRole("textbox", { name: "Year" }).element());
});

test.each(["month", "quarter", "year"] as const)(
  "a %s picker inside a scrolling region does not make the page scroll",
  async (precision) => {
    await page.render(
      <div style={{ blockSize: "50vh", overflow: "auto" }}>
        <div style={{ blockSize: "200vh" }} />
        <ImpreciseDatePicker
          label="Estimated arrival"
          precision={precision}
          value={null}
          onValueChange={() => {}}
        />
      </div>,
    );
    await expect
      .element(page.getByRole("group", { name: "Estimated arrival" }))
      .toBeInTheDocument();
    expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(innerHeight);
  },
);

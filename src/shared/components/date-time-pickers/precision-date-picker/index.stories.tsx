import { useState } from "react";
import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { PrecisionDatePicker } from ".";
import type { PrecisionDatePickerProps } from ".";

function NativeFormDemo(props: PrecisionDatePickerProps) {
  const [submitted, setSubmitted] = useState("");

  return (
    <form
      style={{ display: "grid", gap: 16 }}
      onReset={() => setSubmitted("")}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setSubmitted(JSON.stringify(Object.fromEntries(data)));
      }}
    >
      <PrecisionDatePicker {...props} name="arrival" />
      <div style={{ display: "flex", gap: 8 }}>
        <Button type="submit">Save arrival</Button>
        <Button type="reset" color="outlined">
          Reset
        </Button>
      </div>
      <output aria-label="Submitted arrival">{submitted}</output>
    </form>
  );
}

const meta = preview.meta({
  title: "Components/Date and time pickers/Precision date picker",
  component: PrecisionDatePicker,
  args: {
    defaultValue: "2026-03-18",
    label: "Estimated arrival",
    onValueChange: fn(),
    onPrecisionChange: fn(),
  },
  argTypes: {
    value: { table: { disable: true } },
    defaultValue: { table: { disable: true } },
    precision: { table: { disable: true } },
    defaultPrecision: { table: { disable: true } },
    onValueChange: { table: { disable: true } },
    onPrecisionChange: { table: { disable: true } },
    leadingIcon: { control: false },
    textFieldVariant: { control: "inline-radio", options: ["outlined", "filled"] },
  },
  parameters: {
    controls: { include: ["label", "textFieldVariant", "disabled", "required", "error"] },
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(360px, calc(100vw - 32px))" }}>
        <Story />
      </div>
    ),
  ],
});

export const Day = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Choose date" }));
    await userEvent.click(canvas.getByRole("button", { name: "Thursday, 19 March 2026" }));
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("textbox", { name: "Day" })).toHaveValue("19/03/2026");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-03-19");
    await expect(args.onPrecisionChange).not.toHaveBeenCalled();
  },
});

export const Compact = meta.story({
  render: (args) => (
    <div style={{ inlineSize: "min(220px, 100%)" }}>
      <PrecisionDatePicker {...args} />
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText(/^D$/)).toBeVisible();
    await expect(canvas.getByText(/^M$/)).toBeVisible();
    const quarter = canvas.getByRole("button", { name: "Quarter" });
    await expect(canvas.getByText(/^Q$/)).toBeVisible();
    await expect(canvas.getByText(/^Y$/)).toBeVisible();
    await userEvent.click(quarter);
    await expect(quarter).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q1");
    await expect(args.onPrecisionChange).toHaveBeenLastCalledWith("quarter");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-01-01");
  },
});

export const Month = meta.story({
  args: { defaultPrecision: "month" },
  play: async ({ args, canvas, userEvent }) => {
    const month = canvas.getByRole("combobox", { name: "Month" });
    await userEvent.click(month);
    await userEvent.keyboard("Nov{ArrowDown}{Enter}");
    await expect(month).toHaveValue("November");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-11-01");
    await expect(args.onPrecisionChange).not.toHaveBeenCalled();
  },
});
export const Filled = Month.extend({ args: { textFieldVariant: "filled" } });

export const WithLeadingIcon = Day.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Month" }));
    await expect(canvas.getByRole("combobox", { name: "Month" })).toHaveAccessibleDescription(
      "January to December",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Quarter" }));
    await expect(canvas.getByRole("combobox", { name: "Quarter" })).toHaveAccessibleDescription(
      "Q1 to Q4",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Year" }));
    await expect(canvas.getByRole("textbox", { name: "Year" })).toHaveAccessibleDescription("YYYY");
    await expect(args.onPrecisionChange).toHaveBeenLastCalledWith("year");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-01-01");
  },
});

export const Quarter = meta.story({
  args: { defaultPrecision: "quarter" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Quarter" }));
    await userEvent.click(canvas.getByRole("option", { name: "Q2" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-04-01");
    await expect(args.onPrecisionChange).not.toHaveBeenCalled();
  },
});

export const Year = meta.story({
  args: { defaultPrecision: "year" },
  play: async ({ args, canvas, userEvent }) => {
    const year = canvas.getByRole("textbox", { name: "Year" });
    await userEvent.clear(year);
    await userEvent.type(year, "2028");
    await expect(year).toHaveValue("2028");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2028-01-01");
    await expect(args.onPrecisionChange).not.toHaveBeenCalled();
  },
});

export const Empty = meta.story({ args: { defaultValue: null } });
export const Required = meta.story({
  args: { defaultValue: null, defaultPrecision: "month", required: true },
  render: (args) => <NativeFormDemo {...args} />,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save arrival" }));
    await expect(canvas.getByRole("combobox", { name: "Month" })).toHaveFocus();
    await expect(canvas.getByRole("combobox", { name: "Month" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await expect(args.onPrecisionChange).not.toHaveBeenCalled();
  },
});
export const Disabled = meta.story({
  args: { disabled: true, defaultPrecision: "year" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Day" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Month" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Quarter" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Year" })).toBeDisabled();
    await expect(canvas.getByRole("textbox", { name: "Year" })).toBeDisabled();
  },
});
export const ErrorState = meta.story({
  args: { defaultPrecision: "quarter", error: "Choose an arrival date after the order date." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Year" })).toHaveAccessibleDescription(
      "Choose an arrival date after the order date.",
    );
  },
});

export const NativeForm = meta.story({
  render: (args) => <NativeFormDemo {...args} />,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Quarter" }));
    await expect(canvas.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q1");
    await expect(args.onPrecisionChange).toHaveBeenLastCalledWith("quarter");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-01-01");
    await userEvent.click(canvas.getByRole("button", { name: "Save arrival" }));
    await expect(canvas.getByRole("status", { name: "Submitted arrival" })).toHaveTextContent(
      '{"arrival":"2026-01-01","arrival_precision":"quarter"}',
    );
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(canvas.getByRole("button", { name: "Day" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(canvas.getByRole("textbox", { name: "Day" })).toHaveValue("18/03/2026");
  },
});

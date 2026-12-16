import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { DateRangePicker } from ".";
import type { DateRangePickerProps } from ".";

function ControlledRangePicker(props: DateRangePickerProps) {
  const [open, setOpen] = useState(props.open);
  const [value, setValue] = useState(props.value);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open date range picker</Button>
      <DateRangePicker
        {...props}
        open={open}
        value={value}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          props.onOpenChange(nextOpen);
        }}
        onValueChange={(nextValue) => {
          setValue(nextValue);
          props.onValueChange(nextValue);
        }}
      />
    </>
  );
}

const meta = preview.meta({
  title: "Components/Date and time pickers/Date picker/Range",
  component: DateRangePicker,
  render: (args) => <ControlledRangePicker {...args} />,
  args: {
    open: true,
    value: { start: "2026-12-02", end: "2026-12-08" },
    onOpenChange: fn(),
    onValueChange: fn(),
  },
  argTypes: {
    open: { control: false },
    value: { control: false },
    onOpenChange: { control: false },
    onValueChange: { control: false },
    leadingIcon: { control: false },
    textFieldVariant: { control: "inline-radio", options: ["outlined", "filled"] },
  },
  parameters: {
    controls: { include: ["textFieldVariant"] },
    docs: {
      description: {
        component:
          "A date range dialog that scrolls backward and forward within the allowed dates, with a toggle to en-GB start/end date fields. The calendar matches the single-date dialog's width or fills the screen below 600px.",
      },
    },
  },
});

export const DateRange = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("dialog", { name: "Select date range" })).toBeInTheDocument();
    await userEvent.click(
      await canvas.findByRole("button", { name: /Wednesday, 2 December 2026/ }),
    );
    await userEvent.click(canvas.getByRole("button", { name: /Tuesday, 8 December 2026/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Switch to text input" }));
    await expect(await canvas.findByRole("textbox", { name: "Start date" })).toHaveValue(
      "02/12/2026",
    );
    await expect(canvas.getByRole("textbox", { name: "End date" })).toHaveValue("08/12/2026");
    await expect(canvas.getByRole("button", { name: "Switch to calendar" })).toBeInTheDocument();
  },
});

export const DateRangeFullScreen = DateRange.extend({
  name: "Date Range Full Screen (Mobile)",
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /Friday, 4 December 2026/ }));
    await userEvent.click(canvas.getByRole("button", { name: /Thursday, 10 December 2026/ }));

    await waitFor(() => expect(canvas.getByText("4 Dec – 10 Dec")).toBeVisible());
    await expect(canvas.getByRole("button", { name: "Save" })).toBeVisible();
  },
});

export const DateRangeWithLeadingIcon = DateRange.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
export const FilledInputs = DateRange.extend({ args: { textFieldVariant: "filled" } });

export const DateRangeAcrossYears = meta.story({
  args: { value: { start: "2026-12-29", end: "2027-01-05" } },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByText("29 Dec 2026 – 5 Jan 2027")).toBeVisible());
  },
});

export const HistoricalDateRange = meta.story({
  args: {
    value: { start: "2011-12-29", end: null },
    min: "2011-12-01",
    max: "2012-01-31",
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Friday, 30 December 2011" }));
    await waitFor(() => expect(canvas.getByText("29 Dec – 30 Dec")).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(args.onValueChange).toHaveBeenCalledWith({
      start: "2011-12-29",
      end: "2011-12-30",
    });
  },
});

export const DateRangeKeyboardSelection = meta.story({
  args: { value: { start: "2026-12-31", end: null } },
  play: async ({ args, canvas, userEvent }) => {
    const start = await canvas.findByRole("button", { name: /Thursday, 31 December 2026/ });
    start.focus();
    await userEvent.keyboard("{ArrowRight}");
    const end = await canvas.findByRole("button", { name: /Friday, 1 January 2027/ });
    await waitFor(() => expect(end).toHaveFocus());
    await userEvent.keyboard(" ");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith({
      start: "2026-12-31",
      end: "2027-01-01",
    });
  },
});

export const ScrollToAnEarlierRange = meta.story({
  args: { min: "2026-09-01", max: "2027-03-31" },
  play: async ({ args, canvas, userEvent }) => {
    const calendar = await canvas.findByRole("region", { name: "Calendar" });
    await canvas.findByRole("button", { name: /Wednesday, 2 December 2026/ });
    calendar.scrollTo({ top: 0, behavior: "instant" });

    await userEvent.click(await canvas.findByRole("button", { name: /Friday, 4 September 2026/ }));
    await userEvent.click(canvas.getByRole("button", { name: /Tuesday, 8 September 2026/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(args.onValueChange).toHaveBeenCalledWith({
      start: "2026-09-04",
      end: "2026-09-08",
    });
  },
});

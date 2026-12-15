import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ModalDatePicker } from ".";
import type { ModalDatePickerProps } from ".";

function ControlledModalDatePicker(props: ModalDatePickerProps) {
  const [open, setOpen] = useState(props.open);
  const [value, setValue] = useState(props.value);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open date picker</Button>
      <ModalDatePicker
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
  title: "Components/Date and time pickers/Date picker/Modal",
  component: ModalDatePicker,
  render: (args) => <ControlledModalDatePicker {...args} />,
  args: {
    open: true,
    value: "2026-12-02",
    label: "Departure date",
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
    min: { control: "text" },
    max: { control: "text" },
  },
  parameters: {
    controls: { include: ["label", "textFieldVariant", "min", "max"] },
    docs: {
      description: {
        component:
          "Material Design 3 modal date picker with calendar and text input modes. Values use YYYY-MM-DD strings; typed dates use en-GB dd/mm/yyyy format.",
      },
    },
  },
});

export const ModalCalendar = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("grid", { name: "December 2026" })).toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Switch to text input" })).toBeInTheDocument();
  },
});

export const ModalKeyboardSelection = ModalCalendar.extend({
  play: async ({ args, canvas, userEvent }) => {
    const date = await canvas.findByRole("button", { name: /Wednesday, 2 December 2026/ });
    date.focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith("2026-12-03");
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Departure date" })).not.toBeInTheDocument(),
    );
  },
});

export const HistoricalCalendarDate = ModalCalendar.extend({
  args: { value: "2011-12-30", min: "2011-12-01", max: "2012-01-31" },
  play: async ({ args, canvas, userEvent }) => {
    await waitFor(() => expect(canvas.getByText("Fri, 30 Dec 2011")).toBeVisible());
    const date = await canvas.findByRole("button", { name: /Friday, 30 December 2011/ });
    date.focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onValueChange).toHaveBeenCalledWith("2011-12-30");
  },
});

export const ModalDateInput = ModalCalendar.extend({
  play: async ({ canvas, userEvent }) => {
    const switchMode = canvas.getByRole("button", { name: "Switch to text input" });
    await waitFor(() => expect(switchMode).toBeVisible());
    switchMode.focus();
    await waitFor(() =>
      expect(canvas.getByRole("tooltip")).toHaveTextContent("Switch to text input"),
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Date" })).toBeVisible());
    await expect(canvas.getByRole("button", { name: "Switch to calendar" })).toBeInTheDocument();
  },
});

export const ModalInputWithLeadingIcon = ModalDateInput.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
export const FilledInput = ModalDateInput.extend({ args: { textFieldVariant: "filled" } });

export const ModalMonthYearSelection = ModalCalendar.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Choose month and year" }));
    await waitFor(() => expect(canvas.getByRole("group", { name: "Choose year" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "2027" }));
    await waitFor(() => expect(canvas.getByRole("group", { name: "Choose month" })).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("button", { name: "December" })).toHaveFocus());

    await userEvent.click(canvas.getByRole("button", { name: "March" }));
    await waitFor(() => expect(canvas.getByRole("grid", { name: "March 2027" })).toBeVisible());
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: /Tuesday, 2 March 2027/ })).toHaveFocus(),
    );
  },
});

export const ModalFullScreen = ModalCalendar.extend({
  name: "Modal Full Screen (Mobile)",
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("button", { name: "OK" })).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: /Friday, 4 December 2026/ }));

    await waitFor(() => expect(canvas.getByText("Fri, 4 Dec 2026")).toBeVisible());
    await expect(canvas.getByRole("button", { name: "Save" })).toBeVisible();
  },
});

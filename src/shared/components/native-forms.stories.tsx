import { useState } from "react";
import { expect, fn, mocked, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { ColorPicker } from "#/shared/components/color-picker";
import {
  DateField,
  DockedDatePicker,
  ResponsiveDatePicker,
} from "#/shared/components/date-time-pickers/date-picker";
import { TimeField } from "#/shared/components/date-time-pickers/time-picker";
import { MarkdownEditor } from "#/shared/components/markdown/editor";
import { RangeSlider, Slider } from "#/shared/components/slider";
import preview from "#storybook/preview";

interface NativeFormDemoProps {
  disabled?: boolean;
  onSubmit: (data: FormData) => void;
}

function NativeFormDemo({ disabled, onSubmit }: NativeFormDemoProps) {
  const [submitted, setSubmitted] = useState("");
  return (
    <form
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 24,
        inlineSize: "min(640px, 100%)",
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit(data);
        setSubmitted(JSON.stringify([...data], null, 2));
      }}
      onReset={() => setSubmitted("")}
    >
      <fieldset
        disabled={disabled}
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: 24,
          minInlineSize: 0,
          padding: 0,
          margin: 0,
          border: 0,
        }}
      >
        <legend>Native form fields</legend>
        <DateField label="Calendar date" name="calendar" defaultValue="2026-12-02" required />
        <DockedDatePicker label="Typed date" name="typed" defaultValue="2026-12-02" required />
        <ResponsiveDatePicker label="Responsive date" name="responsive" defaultValue="2026-12-02" />
        <TimeField label="Start time" name="time" defaultValue="14:30" required />
        <ColorPicker label="Seed colour" name="colour" defaultValue="#009bcd" />
        <MarkdownEditor
          label="Description"
          name="description"
          defaultValue="Original description"
          required
        />
        <Slider label="Brightness" name="brightness" defaultValue={50} maxValue={100} step={10} />
        <RangeSlider
          label="Price"
          name="price"
          thumbLabels={["Minimum price", "Maximum price"]}
          defaultValue={[20, 80]}
          maxValue={100}
          step={10}
        />
      </fieldset>
      <div style={{ display: "flex", gap: 16 }}>
        <Button type="submit">Save details</Button>
        <Button type="reset" color="outlined">
          Reset
        </Button>
      </div>
      <output
        aria-label="Submitted values"
        style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
      >
        {submitted}
      </output>
    </form>
  );
}

const meta = preview.meta({
  title: "Components/Forms/Native forms",
  component: NativeFormDemo,
  args: { disabled: false, onSubmit: fn() },
  argTypes: { onSubmit: { table: { disable: true } } },
  parameters: { layout: "padded", controls: { include: ["disabled"] } },
});

export const NativeSubmissionAndReset = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const date = canvas.getByRole("textbox", { name: "Typed date" });
    await userEvent.clear(date);
    await userEvent.type(date, "31/02/2026");
    await userEvent.keyboard("{Escape}");
    await expect(date).toHaveValue("31/02/2026");
    await userEvent.click(canvas.getByRole("button", { name: "Save details" }));
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await expect(date).toHaveFocus();
    await userEvent.clear(date);
    await userEvent.type(date, "06/12/2026");
    await userEvent.keyboard("{Escape}");
    const hex = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.clear(hex);
    await userEvent.type(hex, "#abcdef");
    const description = canvas.getByRole("textbox", { name: "Description" });
    await userEvent.clear(description);
    await userEvent.type(description, "## Warm colours");
    const brightness = canvas.getByRole("slider", { name: "Brightness" });
    brightness.focus();
    await userEvent.keyboard("{End}");
    const minimum = canvas.getByRole("slider", { name: /Minimum price/ });
    minimum.focus();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save details" }));
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    const data = mocked(args.onSubmit).mock.lastCall?.[0];
    await expect(data?.get("calendar")).toBe("2026-12-02");
    await expect(data?.get("typed")).toBe("2026-12-06");
    await expect(data?.get("responsive")).toBe("2026-12-02");
    await expect(data?.get("time")).toBe("14:30");
    await expect(data?.get("colour")).toBe("#abcdef");
    await expect(data?.get("description")).toBe("## Warm colours");
    await expect(data?.get("brightness")).toBe("100");
    await expect(data?.getAll("price")).toEqual(["30", "80"]);
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(date).toHaveValue("02/12/2026"));
    await expect(hex).toHaveValue("#009BCD");
    await waitFor(() => expect(description).toBeVisible());
    await expect(description).toHaveValue("Original description");
    await expect(brightness).toHaveValue("50");
    await expect(minimum).toHaveValue("20");
  },
});

export const DisabledFieldset = meta.story({
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("textbox", { name: "Calendar date" })).toBeDisabled();
    await expect(canvas.getByRole("textbox", { name: "Hex colour" })).toBeDisabled();
    await expect(canvas.getByRole("slider", { name: "Brightness" })).toBeDisabled();
    await expect(canvas.getByRole("textbox", { name: "Description" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Save details" }));
    await expect(args.onSubmit).toHaveBeenCalledOnce();
    const data = mocked(args.onSubmit).mock.lastCall?.[0];
    await expect(data && [...data]).toEqual([]);
  },
});

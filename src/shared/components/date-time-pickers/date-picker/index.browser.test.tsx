import { addMonths, addYears } from "date-fns";
import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { HapticsContext } from "#/shared/components/prefs/context";

import {
  DateCalendar,
  DateField,
  DateRangePicker,
  DockedDatePicker,
  ModalDatePicker,
  ResponsiveDatePicker,
  type DateRangeValue,
} from ".";
import type { IsoDate } from "./lib";
import { formatFullDate, formatMonthYear, toIsoDate } from "./lib";

test("an uncontrolled docked field submits ISO dates on Enter, clears optional values and resets", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const submitted = vi.fn<(dates: Array<FormDataEntryValue>) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data.getAll("departure"));
      }}
    >
      <DockedDatePicker label="Departure" name="departure" defaultValue="2026-12-02" />
      <button type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>,
  );
  const field = page.getByRole("textbox", { name: "Departure" });
  await field.fill("06/12/2026");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenLastCalledWith(["2026-12-06"]);

  await field.fill("31/02/2026");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenCalledTimes(1);
  await expect.element(field).toHaveFocus();
  await expect
    .element(field)
    .toHaveAccessibleDescription("Enter a valid date in DD/MM/YYYY format.");

  await field.fill("");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenLastCalledWith([""]);
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).toHaveValue("02/12/2026");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenLastCalledWith(["2026-12-02"]);
  expect(trigger).not.toHaveBeenCalled();
});

test("modal date fields validate, submit and reset through an external form", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const submitted = vi.fn<(dates: Array<FormDataEntryValue>) => void>();
  const changed = vi.fn<(date: IsoDate | null) => void>();
  let cancelReset = true;
  await page.render(
    <>
      <form
        id="date-booking"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted(data.getAll("departure"));
        }}
        onReset={(event) => {
          if (cancelReset) event.preventDefault();
        }}
      >
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <DateField
        label="Departure"
        name="departure"
        form="date-booking"
        required
        onValueChange={changed}
      />
      <fieldset disabled>
        <DateField name="omitted" form="date-booking" defaultValue="2026-12-01" />
      </fieldset>
    </>,
  );
  const field = page.getByRole("textbox", { name: "Departure" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveAttribute("aria-invalid", "true");
  await field.fill("  ");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(field).toHaveAccessibleDescription("A date is required.");
  await page.getByRole("button", { name: "Choose date" }).first().click();
  await page.getByRole("button", { name: /, 15 / }).click();
  await userEvent.keyboard("{Enter}");
  await expect.element(field).not.toHaveValue("");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenCalledTimes(1);
  const selected = changed.mock.lastCall?.[0];
  expect(submitted).toHaveBeenLastCalledWith([selected]);
  expect(trigger).toHaveBeenCalledExactlyOnceWith("light");
  changed.mockClear();
  trigger.mockClear();

  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).not.toHaveValue("");
  cancelReset = false;
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).toHaveValue("");
  expect(changed).not.toHaveBeenCalled();
  expect(trigger).not.toHaveBeenCalled();
});

test("modal date fields accept typed dates and validate before native submission", async () => {
  const submitted = vi.fn<(dates: Array<FormDataEntryValue>) => void>();
  const changed = vi.fn<(date: IsoDate | null) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted(new FormData(event.currentTarget).getAll("departure"));
      }}
    >
      <DateField
        label="Departure"
        name="departure"
        defaultValue="2026-12-02"
        min="2026-12-01"
        max="2026-12-31"
        isDateDisabled={(date) => date === "2026-12-10"}
        onValueChange={changed}
      />
      <button type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>,
  );
  const field = page.getByRole("textbox", { name: "Departure" });
  await field.fill("6/12/2026");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenLastCalledWith(["2026-12-06"]);
  expect(changed).toHaveBeenLastCalledWith("2026-12-06");

  await field.fill("31/02/2026");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenCalledTimes(1);
  await expect
    .element(field)
    .toHaveAccessibleDescription("Enter a valid date in DD/MM/YYYY format.");
  await field.fill("01/01/2027");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenCalledTimes(1);
  await expect
    .element(field)
    .toHaveAccessibleDescription("Enter a date between 01/12/2026 and 31/12/2026.");
  await field.fill("10/12/2026");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenCalledTimes(1);
  await expect.element(field).toHaveAccessibleDescription("This date is unavailable.");

  await field.fill("");
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveBeenLastCalledWith([""]);
  expect(changed).toHaveBeenLastCalledWith(null);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).toHaveValue("02/12/2026");
});

test("modal date fields preserve early calendar dates outside the typed input range", async () => {
  const submitted = vi.fn<(date: FormDataEntryValue | null) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted(new FormData(event.currentTarget).get("departure"));
      }}
    >
      <DateField label="Departure" name="departure" defaultValue="0099-12-31" min="0001-01-01" />
      <button type="submit">Save</button>
    </form>,
  );
  await page.getByRole("textbox", { name: "Departure" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).toHaveBeenCalledWith("0099-12-31");
});

test("responsive date fields preserve uncontrolled selections across variants and native reset", async () => {
  await page.viewport(1280, 900);
  await page.render(
    <form>
      <ResponsiveDatePicker label="Departure" defaultValue="2026-12-02" />
      <button type="reset">Reset</button>
    </form>,
  );
  const field = page.getByRole("textbox", { name: "Departure" });
  await field.fill("06/12/2026");
  await userEvent.tab();
  await userEvent.keyboard("{Escape}");
  await page.viewport(800, 900);
  await expect.element(field).toHaveValue("06/12/2026");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).toHaveValue("02/12/2026");
  await page.viewport(1280, 900);
  await expect.element(field).toHaveValue("02/12/2026");
});

function DockedDateHarness() {
  const [value, setValue] = useState<IsoDate | null>("2026-12-02");

  return <DockedDatePicker label="Departure date" value={value} onValueChange={setValue} />;
}

function ExternalDateHarness() {
  const [value, setValue] = useState<IsoDate | null>("2026-12-02");

  return (
    <>
      <button onClick={() => setValue("2028-05-04")}>Set date to May 2028</button>
      <DockedDatePicker label="Departure date" value={value} onValueChange={setValue} />
    </>
  );
}

function ChangingBoundsCalendar() {
  const [min, setMin] = useState<IsoDate>("2026-12-01");

  return (
    <>
      <button onClick={() => setMin("2027-01-01")}>Restrict to January 2027</button>
      <DateCalendar value="2026-12-02" min={min} onValueChange={() => {}} />
    </>
  );
}

function ChangingAvailabilityCalendar() {
  const [disableSelectedDate, setDisableSelectedDate] = useState(false);

  return (
    <>
      <button onClick={() => setDisableSelectedDate(true)}>Disable 2 December</button>
      <DateCalendar
        value="2026-12-02"
        isDateDisabled={(date) => disableSelectedDate && date === "2026-12-02"}
        onValueChange={() => {}}
      />
    </>
  );
}

test("docked date picker opens, selects a day, and closes", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(<DockedDateHarness />);
  const dateField = page.getByRole("textbox", { name: "Departure date" });

  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await expect.element(page.getByRole("grid", { name: "December 2026" })).toBeVisible();
  await expect
    .element(page.getByRole("gridcell", { name: /Wednesday, 2 December 2026/, selected: true }))
    .toBeVisible();
  expect(trigger).not.toHaveBeenCalled();
  await userEvent.click(
    page.getByRole("button", { name: "Thursday, 3 December 2026", exact: false }),
  );

  await expect.element(dateField).toHaveValue("03/12/2026");
  await expect.element(dateField).not.toBeExpanded();
  expect(trigger).toHaveBeenCalledExactlyOnceWith("light");
  await page.getByRole("button", { name: "Choose date" }).click();
  await page.getByRole("button", { name: "Thursday, 3 December 2026", exact: false }).click();
  expect(trigger).toHaveBeenCalledTimes(1);
});

test("the docked calendar leaves the supporting text unobscured", async () => {
  await page.render(<DockedDateHarness />);
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  const calendar = page.getByRole("dialog", { name: "Calendar" });
  await expect.element(calendar).toBeVisible();

  const supportingText = page.getByText("DD/MM/YYYY");
  await expect
    .poll(
      () =>
        calendar.element().getBoundingClientRect().top -
        supportingText.element().getBoundingClientRect().bottom,
    )
    .toBeGreaterThanOrEqual(0);
});

test("clearing a required docked date reports the required-value error on blur", async () => {
  const onValueChange = vi.fn<(value: IsoDate | null) => void>();
  await page.render(
    <DockedDatePicker
      label="Departure date"
      value="2026-12-02"
      onValueChange={onValueChange}
      required
    />,
  );
  const dateField = page.getByRole("textbox", { name: "Departure date" });
  await userEvent.clear(dateField);
  await userEvent.tab();

  await expect.element(dateField).toHaveAttribute("aria-invalid", "true");
  await expect.element(dateField).toHaveAccessibleDescription("A date is required.");
  expect(onValueChange).not.toHaveBeenCalled();
});

test("selecting a docked date returns focus to the text field before closing", async () => {
  await page.render(<DockedDateHarness />);
  const dateField = page.getByRole("textbox", { name: "Departure date" });
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  const date = page.getByRole("button", { name: "Thursday, 3 December 2026", exact: false });
  date.element().focus();
  await userEvent.keyboard("{Enter}");

  await expect.element(page.getByRole("dialog", { name: "Calendar" })).not.toBeInTheDocument();
  await expect.element(dateField).toHaveFocus();
});

test("Escape from the docked text field is consumed only while the calendar is open", async () => {
  let escapeDefaultPrevented: boolean | undefined;
  await page.render(
    <dialog
      open
      aria-label="Outer dialog"
      onKeyDown={(event) => {
        if (event.key === "Escape") escapeDefaultPrevented = event.defaultPrevented;
      }}
    >
      <DockedDateHarness />
    </dialog>,
  );
  const dateField = page.getByRole("textbox", { name: "Departure date" });
  const calendar = page.getByRole("dialog", { name: "Calendar" });

  await userEvent.click(dateField);
  await userEvent.keyboard("{Escape}");
  await expect.element(calendar).not.toBeInTheDocument();
  expect(escapeDefaultPrevented).toBe(true);

  escapeDefaultPrevented = undefined;
  await userEvent.keyboard("{Escape}");
  expect(escapeDefaultPrevented).toBe(false);
});

test("the docked calendar button toggles the calendar", async () => {
  await page.render(<DockedDateHarness />);
  const button = page.getByRole("button", { name: "Choose date" });
  const calendar = page.getByRole("dialog", { name: "Calendar" });

  await userEvent.click(button);
  await expect.element(calendar).toBeVisible();
  await userEvent.click(button);
  await expect.element(calendar).not.toBeInTheDocument();
  await expect.element(button).not.toBeExpanded();
  await userEvent.click(button);
  await expect.element(calendar).toBeVisible();

  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(calendar).not.toBeInTheDocument();
});

test("reclicking the docked date field keeps the calendar open without replaying its reveal", async () => {
  await page.render(
    <>
      <button>Outside</button>
      <DockedDateHarness />
    </>,
  );
  const dateField = page.getByRole("textbox", { name: "Departure date" });
  const calendar = page.getByRole("dialog", { name: "Calendar" });

  await userEvent.click(dateField);
  await expect.element(calendar).toBeVisible();
  using animate = vi.spyOn(calendar.element(), "animate");
  await userEvent.click(dateField);

  await expect.element(calendar).toBeVisible();
  expect(animate).not.toHaveBeenCalled();

  await userEvent.click(page.getByRole("button", { name: "Outside" }));
  await expect.element(calendar).not.toBeInTheDocument();
});

test("clicking the docked date field opens the calendar only after release", async () => {
  await page.render(<DockedDateHarness />);
  const dateField = page.getByRole("textbox", { name: "Departure date" });
  const calendar = page.getByRole("dialog", { name: "Calendar" });

  await userEvent.pointer({ target: dateField.element(), keys: "[MouseLeft>]" });
  await expect.element(dateField).toHaveFocus();
  await expect.element(calendar).not.toBeInTheDocument();

  await userEvent.pointer("[/MouseLeft]");
  await expect.element(calendar).toBeVisible();
  await expect.element(dateField).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  await expect.element(calendar).not.toBeInTheDocument();
  await expect.element(dateField).toHaveFocus();

  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Choose date" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(calendar).toBeVisible();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Previous month (Page Up)" }))
    .toHaveFocus();
});

test("docked calendar follows a new controlled value without resetting while browsing", async () => {
  await page.render(<ExternalDateHarness />);
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await expect.element(page.getByRole("grid", { name: "December 2026" })).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Set date to May 2028" }));
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));

  await expect.element(page.getByRole("grid", { name: "May 2028" })).toBeVisible();
});

test("Escape dismisses the docked navigation hint before closing the calendar", async () => {
  await page.render(<DockedDateHarness />);
  const dateField = page.getByRole("textbox", { name: "Departure date" });
  const previousMonth = page.getByRole("button", { name: "Previous month (Page Up)" });
  const hint = page.getByRole("tooltip");

  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await userEvent.tab();
  await expect.element(previousMonth).toHaveFocus();
  await expect.element(hint).toHaveTextContent("Previous month (Page Up)");

  await userEvent.keyboard("{Escape}");
  await expect.element(hint).not.toBeInTheDocument();
  await expect.element(previousMonth).toHaveFocus();
  await expect.element(dateField).toBeExpanded();

  await userEvent.keyboard("{Escape}");

  await expect.element(dateField).not.toBeExpanded();
  await expect.element(dateField).toHaveFocus();
});

test("modal date input rejects invalid dates and commits en-GB dates", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  const onOpenChange = vi.fn<(open: boolean) => void>();
  await page.viewport(1280, 800);

  await page.render(
    <ModalDatePicker
      open
      label="Departure date"
      value="2026-12-02"
      onOpenChange={onOpenChange}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  const dateField = page.getByRole("textbox", { name: "Date" });

  await userEvent.clear(dateField);
  await userEvent.type(dateField, "31/02/2026");
  await userEvent.click(page.getByRole("button", { name: "OK" }));
  await expect.element(page.getByText("Enter a valid date in DD/MM/YYYY format.")).toBeVisible();
  expect(onValueChange).not.toHaveBeenCalled();
  expect(trigger).not.toHaveBeenCalled();

  await userEvent.clear(dateField);
  await userEvent.type(dateField, "15/12/2026");
  expect(trigger).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("button", { name: "OK" }));
  expect(onValueChange).toHaveBeenLastCalledWith("2026-12-15");
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
  expect(trigger).toHaveBeenCalledExactlyOnceWith("light");
});

function ResponsiveDateHarness() {
  const [value, setValue] = useState<IsoDate | null>("2026-12-02");

  return <ResponsiveDatePicker label="Departure date" value={value} onValueChange={setValue} />;
}

test("responsive date picker docks on laptops and switches to a modal on smaller screens", async () => {
  await page.viewport(1240, 800);
  await page.render(<ResponsiveDateHarness />);
  const dateField = page.getByRole("textbox", { name: "Departure date" });

  await expect.element(dateField).not.toHaveAttribute("readonly");
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await expect.element(page.getByRole("dialog", { name: "Calendar" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dateField).toHaveFocus();

  // The focused field keeps its variant, so a resize can't discard the draft.
  await page.viewport(1239, 800);
  await dateField.fill("03/12/2026");
  await expect.element(dateField).toHaveFocus();
  await userEvent.tab();
  await expect.element(dateField).toHaveValue("03/12/2026");
  await expect.element(dateField).not.toHaveFocus();
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await expect.element(page.getByRole("button", { name: "OK" })).toBeVisible();
});

test("year selection scrolls the selected year into view", async () => {
  await page.render(<DockedDateHarness />);

  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  const yearButton = page.getByRole("button", { name: "Choose year" });

  await userEvent.click(yearButton);
  const yearsGroup = page.getByRole("group", { name: "Choose year" });
  await expect.element(yearsGroup).toBeVisible();
  const years = yearsGroup.element();
  const scrollContainer = years.parentElement;
  if (!scrollContainer) throw new Error("The year list has no scrollable calendar section.");
  const selectedYear = page.getByRole("button", { name: "2026" }).element();
  const contentRect = scrollContainer.getBoundingClientRect();
  const selectedRect = selectedYear.getBoundingClientRect();
  const toolbarRect = yearButton.element().getBoundingClientRect();

  expect(selectedRect.top).toBeGreaterThanOrEqual(contentRect.top);
  expect(selectedRect.bottom).toBeLessThanOrEqual(contentRect.bottom);
  expect(toolbarRect.bottom).toBeLessThanOrEqual(contentRect.top);
});

test("modal year selection scrolls the selected year inside its own list", async () => {
  await page.render(
    <ModalDatePicker open value="2026-12-02" onOpenChange={() => {}} onValueChange={() => {}} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Choose month and year" }));
  const yearsGroup = page.getByRole("group", { name: "Choose year" });
  await expect.element(yearsGroup).toBeVisible();
  const years = yearsGroup.element();
  const selectedYear = page.getByRole("button", { name: "2026" }).element();
  const yearsRect = years.getBoundingClientRect();
  const selectedRect = selectedYear.getBoundingClientRect();

  expect(years.scrollTop).toBeGreaterThan(0);
  expect(selectedRect.top).toBeGreaterThanOrEqual(yearsRect.top);
  expect(selectedRect.bottom).toBeLessThanOrEqual(yearsRect.bottom);
});

test("calendar keeps the roving tab stop on an enabled date", async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minDate = addMonths(today, 0);
  minDate.setDate(today.getDate() + 8);
  const min = toIsoDate(minDate);

  await page.render(<DateCalendar value={null} min={min} onValueChange={() => {}} />);

  await expect
    .element(page.getByRole("button", { name: formatFullDate(minDate), exact: false }))
    .toHaveAttribute("tabindex", "0");
});

test("calendar finds an enabled tab stop beyond a fully unavailable month", async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minDate = new Date(today.getFullYear(), today.getMonth(), 1);
  const nextMonth = addMonths(minDate, 1);
  const disabledMonth = toIsoDate(minDate).slice(0, 7);

  await page.render(
    <DateCalendar
      value={null}
      min={toIsoDate(minDate)}
      isDateDisabled={(date) => date.startsWith(disabledMonth)}
      onValueChange={() => {}}
    />,
  );

  await expect
    .element(page.getByRole("button", { name: formatFullDate(nextMonth), exact: false }))
    .toHaveAttribute("tabindex", "0");
});

test("calendar relocates its active date when a new bound makes it unavailable", async () => {
  await page.render(<ChangingBoundsCalendar />);
  await userEvent.click(page.getByRole("button", { name: "Restrict to January 2027" }));

  await expect.element(page.getByRole("grid", { name: "January 2027" })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: /Friday, 1 January 2027/ }))
    .toHaveAttribute("tabindex", "0");
});

test("calendar relocates its active date when its disabled-date predicate changes", async () => {
  await page.render(<ChangingAvailabilityCalendar />);
  await userEvent.click(page.getByRole("button", { name: "Disable 2 December" }));

  await expect
    .element(page.getByRole("button", { name: /Tuesday, 1 December 2026/ }))
    .toHaveAttribute("tabindex", "0");
});

test("calendar arrow navigation skips unavailable dates", async () => {
  await page.render(
    <DateCalendar
      value="2026-12-04"
      isDateDisabled={(date) => {
        const weekday = new Date(`${date}T00:00:00`).getDay();
        return weekday === 0 || weekday === 6;
      }}
      onValueChange={() => {}}
    />,
  );
  const friday = page.getByRole("button", { name: /Friday, 4 December 2026/ });
  friday.element().focus();
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(page.getByRole("button", { name: /Monday, 7 December 2026/ })).toHaveFocus();
});

test("clicking an adjacent-month date selects it without changing the displayed month first", async () => {
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  await page.render(<DateCalendar value="2026-12-02" onValueChange={onValueChange} />);
  const adjacentDate = page.getByRole("button", { name: /Friday, 1 January 2027/ });
  await expect.element(page.getByRole("grid", { name: "December 2026" })).toBeVisible();
  await expect.element(adjacentDate).toBeEnabled();
  await userEvent.click(adjacentDate);

  await vi.waitFor(() => {
    expect(onValueChange).toHaveBeenLastCalledWith("2027-01-01");
  });
});

test("Home and End move to the first and last allowed date in the month", async () => {
  await page.render(<DateCalendar value="2026-12-04" max="2026-12-20" onValueChange={() => {}} />);
  const friday = page.getByRole("button", { name: /Friday, 4 December 2026/ });
  friday.element().focus();
  await userEvent.keyboard("{End}");

  await expect
    .element(page.getByRole("button", { name: /Sunday, 20 December 2026/ }))
    .toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect
    .element(page.getByRole("button", { name: /Tuesday, 1 December 2026/ }))
    .toHaveFocus();
});

test.each([
  {
    button: "Next month (Page Down)",
    value: "2026-12-31",
    disabledStart: "2027-01-01",
    disabledEnd: "2027-03-31",
    month: "April 2027",
    day: "Thursday, 1 April 2027",
  },
  {
    button: "Previous month (Page Up)",
    value: "2027-04-01",
    disabledStart: "2027-01-01",
    disabledEnd: "2027-03-31",
    month: "December 2026",
    day: "Thursday, 31 December 2026",
  },
  {
    button: "Next year (Shift+Page Down)",
    value: "2025-12-31",
    disabledStart: "2026-01-01",
    disabledEnd: "2028-12-31",
    month: "January 2029",
    day: "Monday, 1 January 2029",
  },
  {
    button: "Previous year (Shift+Page Up)",
    value: "2029-01-01",
    disabledStart: "2026-01-01",
    disabledEnd: "2028-12-31",
    month: "December 2025",
    day: "Wednesday, 31 December 2025",
  },
  {
    button: "Next month (Page Down)",
    value: "2026-12-31",
    disabledStart: "2027-01-29",
    disabledEnd: "2027-01-31",
    month: "January 2027",
    day: "Thursday, 28 January 2027",
  },
])(
  "$button from $value reaches an enabled date in $month",
  async ({ button, value, disabledStart, disabledEnd, month, day }) => {
    await page.render(
      <DateCalendar
        variant="docked"
        value={value}
        isDateDisabled={(date) => date >= disabledStart && date <= disabledEnd}
        onValueChange={() => {}}
      />,
    );
    await userEvent.click(page.getByRole("button", { name: button }));

    const calendar = page.getByRole("grid", { name: month });
    await expect.element(calendar).toBeVisible();
    await expect
      .element(calendar.getByRole("button", { name: day }))
      .toHaveAttribute("tabindex", "0");
  },
);

test.each([
  ["Previous year (Shift+Page Up)", "2027-01-01", "June 2026"],
  ["Next year (Shift+Page Down)", "2026-12-31", "June 2027"],
])("%s reaches a partially available boundary year", async (button, value, month) => {
  await page.render(
    <DateCalendar
      variant="docked"
      value={value}
      min="2026-06-01"
      max="2027-06-30"
      onValueChange={() => {}}
    />,
  );

  await userEvent.click(page.getByRole("button", { name: button }));
  await expect.element(page.getByRole("grid", { name: month })).toBeVisible();
});

test("modal confirmation rejects an unavailable calendar date", async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentDate = toIsoDate(today);
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  await page.viewport(1280, 800);

  await page.render(
    <ModalDatePicker
      open
      value={null}
      isDateDisabled={(date) => date === currentDate}
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  await expect.element(page.getByRole("alert")).toHaveTextContent("This date is unavailable.");
  expect(onValueChange).not.toHaveBeenCalled();
});

test("date dialog keeps confirmation actions reachable on short viewports", async () => {
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  await page.viewport(600, 400);
  await page.render(
    <ModalDatePicker
      open
      value="2026-12-02"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  const okButton = page.getByRole("button", { name: "OK" }).element();

  await expect
    .poll(() => {
      okButton.scrollIntoView({ block: "end" });
      return okButton.getBoundingClientRect().bottom;
    })
    .toBeLessThanOrEqual(window.innerHeight);
  await userEvent.click(page.getByRole("button", { name: "OK" }));
  expect(onValueChange).toHaveBeenLastCalledWith("2026-12-02");
});

test("range calendar opens at the latest allowed month when all dates are in the past", async () => {
  await page.viewport(1280, 800);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minDate = addYears(today, -2);
  minDate.setDate(1);
  const maxDate = addMonths(minDate, 11);
  maxDate.setDate(new Date(maxDate.getFullYear(), maxDate.getMonth() + 1, 0).getDate());
  const value: DateRangeValue = { start: null, end: null };

  await page.render(
    <DateRangePicker
      open
      value={value}
      min={toIsoDate(minDate)}
      max={toIsoDate(maxDate)}
      onOpenChange={() => {}}
      onValueChange={() => {}}
    />,
  );

  await expect.element(page.getByRole("heading", { name: formatMonthYear(maxDate) })).toBeVisible();
});

test("range calendar starts within bounds when the interval is more than a year ahead", async () => {
  await page.viewport(1280, 800);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minDate = addYears(today, 2);
  minDate.setDate(1);
  const maxDate = addMonths(minDate, 11);
  maxDate.setDate(new Date(maxDate.getFullYear(), maxDate.getMonth() + 1, 0).getDate());
  const value: DateRangeValue = { start: null, end: null };

  await page.render(
    <DateRangePicker
      open
      value={value}
      min={toIsoDate(minDate)}
      max={toIsoDate(maxDate)}
      onOpenChange={() => {}}
      onValueChange={() => {}}
    />,
  );

  await expect.element(page.getByRole("heading", { name: formatMonthYear(minDate) })).toBeVisible();
});

test("range calendar scrolls to past and future bounds without jumping on selection", async () => {
  await page.viewport(1280, 800);
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();
  await page.render(
    <DateRangePicker
      open
      value={{ start: "2026-12-02", end: "2026-12-08" }}
      min="2024-01-03"
      max="2028-04-04"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  const calendar = page.getByRole("region", { name: "Calendar" });
  const selected = page.getByRole("button", { name: /Wednesday, 2 December 2026/ });
  await expect.element(selected).toBeVisible();
  await expect
    .poll(() => selected.element().getBoundingClientRect().top)
    .toBeGreaterThanOrEqual(calendar.element().getBoundingClientRect().top);

  page.getByRole("button", { name: "Switch to text input" }).element().focus();
  await userEvent.tab();
  await expect.element(calendar).toHaveFocus();

  // Keyboard activation lets us compare the scroll position without the pointer driver moving it.
  calendar.element().scrollBy({ top: 48, behavior: "instant" });
  const visibleDay = page.getByRole("button", { name: /Friday, 4 December 2026/ });
  visibleDay.element().focus({ preventScroll: true });
  await expect.element(visibleDay).toHaveFocus();
  const beforeSelection = calendar.element().scrollTop;
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("gridcell", { name: /Friday, 4 December 2026/, selected: true }))
    .toBeVisible();
  expect(calendar.element().scrollTop).toBe(beforeSelection);

  calendar.element().focus();
  await userEvent.keyboard("{Home}");
  const firstDay = page.getByRole("button", { name: /Wednesday, 3 January 2024/ });
  await expect.element(firstDay).toBeVisible();
  await expect.poll(() => calendar.element().scrollTop).toBe(0);
  await expect
    .element(page.getByRole("button", { name: "Tuesday, 2 January 2024" }))
    .toBeDisabled();
  await userEvent.click(firstDay);
  await expect.element(firstDay).toHaveFocus();
  await expect
    .element(page.getByRole("gridcell", { name: /Wednesday, 3 January 2024/, selected: true }))
    .toBeVisible();

  calendar.element().focus();
  await userEvent.keyboard("{End}");
  const lastDay = page.getByRole("button", { name: /Tuesday, 4 April 2028/ });
  await expect.element(lastDay).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: /Wednesday, 5 April 2028/ }))
    .toBeDisabled();
  await userEvent.click(lastDay);
  await expect.element(page.getByText("3 Jan 2024 – 4 Apr 2028")).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Save" }));
  expect(onValueChange).toHaveBeenCalledWith({ start: "2024-01-03", end: "2028-04-04" });
});

test("calendar cannot navigate past the last supported month", async () => {
  await page.render(
    <DateCalendar value="9999-12-15" min="9999-11-01" max="9999-12-31" onValueChange={() => {}} />,
  );
  await expect.element(page.getByRole("button", { name: "Next month (Page Down)" })).toBeDisabled();
});

test("calendar finds an available day at the first supported year", async () => {
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  await page.render(
    <DateCalendar
      value="0001-01-01"
      min="0001-01-01"
      max="0001-01-02"
      isDateDisabled={(date) => date === "0001-01-01"}
      onValueChange={onValueChange}
    />,
  );
  await page.getByRole("button", { name: /Tuesday, 2 January 1/ }).click();
  expect(onValueChange).toHaveBeenCalledWith("0001-01-02");
});

test("calendar dates retain their displayed and selected day across a timezone transition", async () => {
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  await page.render(
    <ModalDatePicker
      open
      value="2011-12-30"
      min="2011-12-01"
      max="2012-01-31"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await expect.element(page.getByText("Fri, 30 Dec 2011")).toBeVisible();
  const selected = page.getByRole("button", { name: /Friday, 30 December 2011/ });
  await expect.element(selected).toBeVisible();
  selected.element().focus();
  await userEvent.keyboard("{Enter}");
  expect(onValueChange).toHaveBeenCalledWith("2011-12-30");
});

test("calendar keyboard navigation reaches a skipped day across a timezone transition", async () => {
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  await page.render(
    <ModalDatePicker
      open
      value="2011-12-29"
      min="2011-12-01"
      max="2012-01-31"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  page
    .getByRole("button", { name: /Thursday, 29 December 2011/ })
    .element()
    .focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: /Friday, 30 December 2011/ }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(onValueChange).toHaveBeenCalledWith("2011-12-30");
});

test("calendar preserves a year-end date across a timezone transition", async () => {
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  await page.render(
    <ModalDatePicker
      open
      value="1994-12-31"
      min="1994-12-01"
      max="1995-01-31"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await expect.element(page.getByText("Sat, 31 Dec 1994")).toBeVisible();
  const selected = page.getByRole("button", { name: /Saturday, 31 December 1994/ });
  await expect.element(selected).toBeVisible();
  selected.element().focus();
  await userEvent.keyboard("{Enter}");
  expect(onValueChange).toHaveBeenCalledWith("1994-12-31");
});

test("range selection preserves consecutive calendar days across a timezone transition", async () => {
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();
  await page.render(
    <DateRangePicker
      open
      value={{ start: "2011-12-29", end: null }}
      min="2011-12-01"
      max="2012-01-31"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await page.getByRole("button", { name: "Friday, 30 December 2011" }).click();
  await expect.element(page.getByText("29 Dec – 30 Dec")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  expect(onValueChange).toHaveBeenCalledWith({ start: "2011-12-29", end: "2011-12-30" });
});

test("range selection restarts when choosing an earlier day across a timezone transition", async () => {
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();
  await page.render(
    <DateRangePicker
      open
      value={{ start: "2011-12-31", end: null }}
      min="2011-12-01"
      max="2012-01-31"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await page.getByRole("button", { name: "Friday, 30 December 2011" }).click();
  await expect.element(page.getByText("30 Dec")).toBeVisible();
  await page.getByRole("button", { name: "Saturday, 31 December 2011" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  expect(onValueChange).toHaveBeenCalledWith({ start: "2011-12-30", end: "2011-12-31" });
});

test("range calendar keeps a year-end bound across a timezone transition", async () => {
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();
  await page.render(
    <DateRangePicker
      open
      value={{ start: "1994-12-31", end: null }}
      min="1994-12-31"
      max="1995-01-02"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await expect.element(page.getByText("31 Dec")).toBeVisible();
  await page.getByRole("button", { name: /Sunday, 1 January 1995/ }).click();
  await expect.element(page.getByText("31 Dec 1994 – 1 Jan 1995")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  expect(onValueChange).toHaveBeenCalledWith({ start: "1994-12-31", end: "1995-01-01" });
});

test("range input rejects reversed dates across a timezone transition", async () => {
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();
  await page.render(
    <DateRangePicker
      open
      value={{ start: "2011-12-30", end: "2011-12-31" }}
      min="2011-12-01"
      max="2012-01-31"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await page.getByRole("button", { name: "Switch to text input" }).click();
  await page.getByRole("textbox", { name: "Start date" }).fill("31/12/2011");
  await page.getByRole("textbox", { name: "End date" }).fill("30/12/2011");
  await page.getByRole("button", { name: "Switch to calendar" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("End date must be on or after start date.");
  await page.getByRole("button", { name: "OK" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("End date must be on or after start date.");
  expect(onValueChange).not.toHaveBeenCalled();
  await page.getByRole("textbox", { name: "Start date" }).fill("30/12/2011");
  await page.getByRole("textbox", { name: "End date" }).fill("31/12/2011");
  await page.getByRole("button", { name: "OK" }).click();
  expect(onValueChange).toHaveBeenCalledWith({ start: "2011-12-30", end: "2011-12-31" });
});

test("range save preserves validation errors for populated invalid dates", async () => {
  await page.viewport(1280, 800);
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();

  await page.render(
    <DateRangePicker
      open
      value={{ start: "2026-12-02", end: "2026-12-03" }}
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  const startDate = page.getByRole("textbox", { name: "Start date" });
  await userEvent.clear(startDate);
  await userEvent.type(startDate, "31/02/2026");
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  await expect.element(page.getByText("Enter a valid date in DD/MM/YYYY format.")).toBeVisible();
  await expect.element(startDate).toHaveAttribute("aria-invalid", "true");
  await expect
    .element(startDate)
    .toHaveAccessibleDescription("Enter a valid date in DD/MM/YYYY format.");
  const endDate = page.getByRole("textbox", { name: "End date" });
  await expect.element(endDate).not.toHaveAttribute("aria-invalid", "true");
  await expect.element(endDate).toHaveAccessibleDescription("DD/MM/YYYY");
  expect(onValueChange).not.toHaveBeenCalled();

  await userEvent.click(page.getByRole("button", { name: "Switch to calendar" }));
  await expect.element(startDate).toBeVisible();
});

test("range-order errors are reported separately from either date field", async () => {
  await page.viewport(1280, 800);
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();
  await page.render(
    <DateRangePicker
      open
      value={{ start: "2026-12-02", end: "2026-12-03" }}
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  const startDate = page.getByRole("textbox", { name: "Start date" });
  const endDate = page.getByRole("textbox", { name: "End date" });
  await userEvent.clear(startDate);
  await userEvent.type(startDate, "10/12/2026");
  await userEvent.clear(endDate);
  await userEvent.type(endDate, "09/12/2026");
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("End date must be on or after start date.");
  await expect.element(startDate).not.toHaveAttribute("aria-invalid", "true");
  await expect.element(endDate).not.toHaveAttribute("aria-invalid", "true");
  expect(onValueChange).not.toHaveBeenCalled();
});

test("returning from range text input shows the edited month without mounting distant months", async () => {
  await page.viewport(1280, 800);
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();

  await page.render(
    <DateRangePicker
      open
      value={{ start: "2026-12-02", end: "2026-12-03" }}
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  const startDate = page.getByRole("textbox", { name: "Start date" });
  await userEvent.clear(startDate);
  await userEvent.type(startDate, "09/02/2023");
  const endDate = page.getByRole("textbox", { name: "End date" });
  await userEvent.clear(endDate);
  await userEvent.type(endDate, "10/02/2023");

  const dialog = page.getByRole("dialog", { name: "Select date range" }).element();
  let peakMonths = 0;
  const observer = new MutationObserver(() => {
    peakMonths = Math.max(peakMonths, dialog.getElementsByTagName("table").length);
  });
  observer.observe(dialog, { childList: true, subtree: true });

  try {
    await userEvent.click(page.getByRole("button", { name: "Switch to calendar" }));
    const selected = page.getByRole("gridcell", {
      name: /Thursday, 9 February 2023/,
      selected: true,
    });
    await expect.element(selected).toBeVisible();
    await expect
      .element(page.getByRole("gridcell", { name: /Friday, 10 February 2023/, selected: true }))
      .toBeVisible();
    await expect
      .poll(() => {
        const calendar = page.getByRole("region", { name: "Calendar" }).element();
        const viewport = calendar.getBoundingClientRect();
        const day = selected.element().getBoundingClientRect();

        return day.top >= viewport.top && day.bottom <= viewport.bottom;
      })
      .toBe(true);
    await userEvent.click(page.getByRole("button", { name: "Save" }));
  } finally {
    observer.disconnect();
  }

  expect(peakMonths).toBeLessThanOrEqual(8);
  expect(onValueChange).toHaveBeenCalledWith({ start: "2023-02-09", end: "2023-02-10" });
});

test("range calendar save reports an incomplete range", async () => {
  await page.viewport(1280, 800);
  const onValueChange = vi.fn<(value: DateRangeValue) => void>();

  await page.render(
    <DateRangePicker
      open
      value={{ start: "2026-12-02", end: null }}
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "Save" }));

  await expect.element(page.getByRole("alert")).toHaveTextContent("Choose a start and end date.");
  expect(onValueChange).not.toHaveBeenCalled();
});

test("range start is exposed as selected before an end date is chosen", async () => {
  await page.viewport(1280, 800);
  await page.render(
    <DateRangePicker
      open
      value={{ start: "2026-12-02", end: null }}
      onOpenChange={() => {}}
      onValueChange={() => {}}
    />,
  );

  await expect
    .element(page.getByRole("gridcell", { name: /Wednesday, 2 December 2026/, selected: true }))
    .toBeVisible();
});

test.each([true, false])(
  "full-screen date picker saves on phones (haptics: %s)",
  async (haptics) => {
    using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
    await page.viewport(390, 844);
    const onDateChange = vi.fn<(value: IsoDate) => void>();

    await page.render(
      <HapticsContext value={{ haptics, setHaptics: () => {} }}>
        <ModalDatePicker
          open
          value="2026-12-02"
          onOpenChange={() => {}}
          onValueChange={onDateChange}
        />
      </HapticsContext>,
    );
    await expect.element(page.getByRole("button", { name: "OK" })).not.toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: /Friday, 4 December 2026/ }));
    expect(trigger).not.toHaveBeenCalled();
    await userEvent.click(page.getByRole("button", { name: "Save" }));
    expect(onDateChange).toHaveBeenCalledWith("2026-12-04");
    expect(trigger).toHaveBeenCalledTimes(haptics ? 1 : 0);
  },
);

test("full-screen range picker saves from the toolbar on phones", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.viewport(390, 844);
  const onRangeChange = vi.fn<(value: DateRangeValue) => void>();

  await page.render(
    <DateRangePicker
      open
      value={{ start: "2026-12-02", end: "2026-12-08" }}
      onOpenChange={() => {}}
      onValueChange={onRangeChange}
    />,
  );
  await page.getByRole("button", { name: "Save" }).click();
  expect(trigger).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("button", { name: /Friday, 4 December 2026/ }));
  await userEvent.click(page.getByRole("button", { name: /Thursday, 10 December 2026/ }));
  expect(trigger).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("button", { name: "Save" }));
  expect(onRangeChange).toHaveBeenCalledWith({ start: "2026-12-04", end: "2026-12-10" });
  expect(trigger).toHaveBeenCalledExactlyOnceWith("light");
});

test("unchanged confirmation, cancelled drafts and controlled date updates stay silent", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  await page.viewport(1280, 900);
  const changed = vi.fn<(value: IsoDate) => void>();
  const renderPicker = (value: IsoDate) => (
    <ModalDatePicker open value={value} onOpenChange={() => {}} onValueChange={changed} />
  );
  const { rerender } = await page.render(renderPicker("2026-12-02"));
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await page.getByRole("button", { name: "Thursday, 3 December 2026", exact: false }).click();
  await page.getByRole("button", { name: "Next month (Page Down)" }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).last().click();
  await rerender(renderPicker("2027-01-02"));
  expect(trigger).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();
  expect(changed).toHaveBeenCalledExactlyOnceWith("2026-12-02");
});

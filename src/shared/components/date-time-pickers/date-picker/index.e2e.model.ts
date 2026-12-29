import type { Locator } from "@playwright/test";

import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";
import { formatFullDate, parseIsoDate } from "./lib";
import type { IsoDate } from "./lib";

/** A date field with a docked calendar, which wide windows show. */
export class DockedDatePickerModel extends ComponentObjectModel {
  readonly input: Locator;
  /**
   * Matches only the docked field's button. The server renders the modal field,
   * whose button has no expanded state, until this part of the page hydrates.
   */
  readonly calendarButton: Locator;
  /** Only the open field's calendar is exposed, so this needs no scoping to the field. */
  readonly calendar = this.page.getByRole("dialog", { name: copy.calendar, exact: true });

  constructor(input: Locator) {
    super(input.page());
    this.input = input;
    // The button renders beside the input, so the closest ancestor with a button is this field.
    this.calendarButton = input
      .locator("xpath=ancestor::*[descendant::button][1]")
      .getByRole("button", { name: copy.dateField })
      .and(input.page().locator("[aria-expanded]"));
  }

  /** A day in the open calendar's month. */
  getDay(isoDate: IsoDate) {
    const date = parseIsoDate(isoDate);
    if (!date) throw new Error(`Invalid date: ${isoDate}`);
    return this.calendar.getByRole("button", { name: formatFullDate(date) });
  }
}

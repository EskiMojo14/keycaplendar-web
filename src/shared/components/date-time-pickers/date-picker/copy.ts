export const enGbLocale = "en-GB";
export const title = "Select date";
export const inputTitle = "Enter date";
export const rangeTitle = "Select date range";
export const rangeInputTitle = "Enter date range";
export const save = "Save";
export const cancel = "Cancel";
export const ok = "OK";
export const calendar = "Calendar";
export const switchToCalendar = "Switch to calendar";
export const switchToTextInput = "Switch to text input";
const previousMonth = "Previous month";
const nextMonth = "Next month";
const previousYear = "Previous year";
const nextYear = "Next year";

export const navigation = {
  previousMonth,
  nextMonth,
  previousYear,
  nextYear,
  previousMonthHint: `${previousMonth} (Page Up)`,
  nextMonthHint: `${nextMonth} (Page Down)`,
  previousYearHint: `${previousYear} (Shift+Page Up)`,
  nextYearHint: `${nextYear} (Shift+Page Down)`,
  chooseYear: "Choose year",
  chooseMonth: "Choose month",
  chooseMonthAndYear: "Choose month and year",
  monthShortcut: "Shift+M",
  yearShortcut: "Shift+Y",
  monthAndYearShortcuts: "Shift+M Shift+Y",
  shortcutHint: (label: string, shortcut: string) => `${label} (${shortcut})`,
} as const;

export const input = {
  monthPlaceholder: "mm",
  dayPlaceholder: "dd",
  yearPlaceholder: "yyyy",
  format: "DD/MM/YYYY",
} as const;

export const range = {
  startDate: "Start date",
  endDate: "End date",
  start: (formattedDate: string) => `Start date ${formattedDate}`,
  end: (formattedDate: string) => `End date ${formattedDate}`,
  to: "to",
} as const;

export const date = "Date";
export const dateRange = "Date range";
export const validation = {
  invalidDate: (format: string) => `Enter a valid date in ${format} format.`,
  dateOutOfRange: (min: string, max: string) => `Enter a date between ${min} and ${max}.`,
  dateNotAllowed: "This date is unavailable.",
  required: "A date is required.",
  rangeRequired: "Choose a start and end date.",
  rangeOrder: "End date must be on or after start date.",
} as const;
export const dateField = "Choose date";
export const loadingCalendar = "Calendar";

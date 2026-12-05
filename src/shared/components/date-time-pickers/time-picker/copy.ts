export const enGbLocale = "en-GB";
export const time = "Time";
export const hour = {
  label: "Hour",
  edit: (hourLabel: string) => `Edit hours (${hourLabel})`,
  invalid: "Enter a valid hour.",
  select: (hourLabel: string) => `Select hour ${hourLabel}`,
} as const;
export const minute = {
  label: "Minute",
  edit: (minuteLabel: string) => `Edit minutes (${minuteLabel})`,
  invalid: "Enter a valid minute.",
  select: (minuteLabel: string) => `Select minute ${minuteLabel}`,
} as const;
export const am = "am";
export const pm = "pm";
export const amOrPm = "AM or PM";
export const cancel = "Cancel";
export const ok = "OK";
export const clockFace = "Clock face";
export const switchToTextInput = "Switch to text input";
export const switchToClock = "Switch to clock";
export const timeField = "Choose time";

export type TimeValue = string;

export interface ParsedTime {
  hour: number;
  minute: number;
}

const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTime(value: TimeValue | null | undefined): ParsedTime | null {
  if (!value) return null;
  const match = timePattern.exec(value);
  if (!match) return null;

  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export function formatTime({ hour, minute }: ParsedTime) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

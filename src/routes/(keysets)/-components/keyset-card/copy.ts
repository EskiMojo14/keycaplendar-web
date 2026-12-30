export function groupBuyPeriod(start: string | null, end: string | null) {
  if (start && end) return `${start} until ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Until ${end}`;
  return null;
}

export function interestCheckPosted(date: string) {
  return `IC posted ${date}`;
}

export const added = (date: string) => `Added ${date}`;
export const updated = (date: string) => `Updated ${date}`;

export function quarterPeriod(quarter: number, year: number) {
  return `Q${quarter} ${year}`;
}

export function thumbnailAlt(name: string) {
  return `${name} keycaps`;
}

export function unavailableThumbnail(name: string) {
  return `${name}: image unavailable`;
}

export const openPage = "Open page";
export const openPageLabel = (name: string) => `Open page for ${name}`;

export const edit = "Edit";
export const editLabel = (name: string) => `Edit ${name}`;

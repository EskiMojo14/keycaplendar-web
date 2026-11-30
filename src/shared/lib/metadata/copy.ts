export const applicationName = "Keycaplendar";

export function pageTitle(title?: string) {
  return title ? `${title} | ${applicationName}` : applicationName;
}

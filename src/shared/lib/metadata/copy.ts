export const applicationName = "KeycapLendar";
export const logoAlt = `${applicationName} logo`;

export function pageTitle(title?: string) {
  return title ? `${title} | ${applicationName}` : applicationName;
}

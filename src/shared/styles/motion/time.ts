export function durationInMilliseconds(style: CSSStyleDeclaration, property: string) {
  const value = style.getPropertyValue(property).trim();
  const duration = Number.parseFloat(value);

  if (!Number.isFinite(duration) || !value.endsWith("s")) {
    throw new Error(`Expected a CSS time for ${property}, received "${value}"`);
  }

  return duration * (value.endsWith("ms") ? 1 : 1000);
}

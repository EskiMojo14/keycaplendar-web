export function copyHex(hex: string) {
  return `Copy ${hex}`;
}

export function hexCopied(hex: string) {
  return `${hex} copied to clipboard.`;
}

export function copyHexError(hex: string) {
  return `Could not copy ${hex}. Please try again.`;
}

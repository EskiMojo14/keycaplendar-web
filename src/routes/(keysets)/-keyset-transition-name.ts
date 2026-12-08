export function keysetTransitionName(id: string) {
  const encoded = id
    .split("")
    .map((character) => character.charCodeAt(0).toString(16))
    .join("-");
  return `keyset-${encoded}`;
}

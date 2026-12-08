const designerNameFormatter = new Intl.ListFormat("en-GB", {
  type: "conjunction",
  style: "short",
});

export function formatKeysetDesigners(designers: ReadonlyArray<string>) {
  return designers.length ? designerNameFormatter.format(designers) : null;
}

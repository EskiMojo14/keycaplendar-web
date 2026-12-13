const designerNameFormatter = new Intl.ListFormat("en-US", {
  type: "conjunction",
  style: "long",
});

export function formatKeysetDesigners(designers: ReadonlyArray<string>) {
  return designers.length ? designerNameFormatter.format(designers) : null;
}

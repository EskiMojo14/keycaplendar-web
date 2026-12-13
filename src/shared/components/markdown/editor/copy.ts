export const edit = "Edit";
export const preview = "Preview";
export const hint = "Markdown supported: **bold**, *italic*, lists, links, and tables.";
export const emptyPreview = {
  title: "Nothing to preview yet",
  supporting: "Add a little something in Edit.",
} as const;
export const tabListLabel = (label: string) => `${label} editor`;
export const formatting = {
  label: "Markdown formatting",
  limit: "That formatting would exceed the character limit.",
  textStyles: {
    label: "Text styles",
    bold: "Bold",
    italic: "Italic",
    strikethrough: "Strikethrough",
    inlineCode: "Inline code",
  },
  blocks: {
    label: "Text blocks",
    heading: "Heading",
    headingLevel: (level: number) => `Heading ${level}`,
    quote: "Quote",
    codeBlock: "Code block",
  },
  lists: {
    label: "Lists",
    bullet: "Bulleted list",
    numbered: "Numbered list",
    task: "Task list",
  },
  insert: {
    label: "Insert",
    link: "Insert link",
  },
} as const;
export const placeholder = {
  text: "Your text",
  code: "Your code",
  link: "Link text",
  url: "https://",
} as const;

import { expect, test } from "vite-plus/test";

import { formatMarkdown } from "#/shared/components/markdown/editor/formatting";

test("mixed bullet lists keep existing prefixes and format unmarked lines", () => {
  const value = "- Peach\nCream";
  const result = formatMarkdown("bulletList", { value, start: 0, end: value.length });

  expect(result.value).toBe("- Peach\n- Cream");
});

test("mixed quotes keep existing prefixes and format unquoted lines", () => {
  const value = "> Peach\nCream";
  const result = formatMarkdown("quote", { value, start: 0, end: value.length });

  expect(result.value).toBe("> Peach\n> Cream");
});

test("mixed numbered lists restart numbering and strip existing numbers", () => {
  const value = "8. Peach\nCream";
  const result = formatMarkdown("numberedList", { value, start: 0, end: value.length });

  expect(result.value).toBe("1. Peach\n2. Cream");
});

test("mixed task lists preserve checked items and add unchecked items", () => {
  const value = "- [x] Peach\nCream";
  const result = formatMarkdown("taskList", { value, start: 0, end: value.length });

  expect(result.value).toBe("- [x] Peach\n- [ ] Cream");
});

test("quote formatting preserves an existing numbered-list prefix", () => {
  const value = "8. Peach";
  const result = formatMarkdown("quote", { value, start: 0, end: value.length });

  expect(result.value).toBe("> 8. Peach");
});

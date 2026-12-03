import { createRef, useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MarkdownEditor } from "./index";
import type { MarkdownEditorProps } from "./index";

function ControlledEditor(props: Partial<MarkdownEditorProps>) {
  const [value, setValue] = useState(props.value ?? "");
  return <MarkdownEditor label="Description" {...props} value={value} onValueChange={setValue} />;
}

test("keyboard tab selection previews controlled updates and retains the native form field", async () => {
  const ref = createRef<HTMLTextAreaElement>();
  const onValueChange = vi.fn<(value: string) => void>();
  const { rerender } = await page.render(
    <form>
      <MarkdownEditor
        label="Description"
        name="description"
        value="Original"
        onValueChange={onValueChange}
        ref={ref}
      />
    </form>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("tab", { name: "Edit", exact: true })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}{Enter}");
  await expect.element(page.getByRole("tabpanel", { name: "Preview" })).toBeVisible();
  await rerender(
    <form>
      <MarkdownEditor
        label="Description"
        name="description"
        value="## Updated colours"
        onValueChange={onValueChange}
        ref={ref}
      />
    </form>,
  );
  await expect.element(page.getByRole("heading", { name: "Updated colours" })).toBeVisible();
  const form = ref.current!.form!;
  expect(new FormData(form).get("description")).toBe("## Updated colours");
  await page.getByRole("tab", { name: "Edit", exact: true }).click();
  const field = page.getByRole("textbox", { name: "Description" });
  await expect.element(field).toHaveValue("## Updated colours");
  await field.fill("A new description");
  expect(onValueChange).toHaveBeenLastCalledWith("A new description");
});

test("formatting wraps selected text, returns focus and can remove its markers", async () => {
  await page.render(<ControlledEditor value="Peach" />);
  const field = page.getByRole("textbox", { name: "Description" });
  await field.click();
  await userEvent.keyboard("{Home}{Shift>}{End}{/Shift}");
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await expect.element(field).toHaveValue("**Peach**");
  await expect.element(field).toHaveFocus();
  await page.getByRole("button", { name: "Italic", exact: true }).click();
  await expect.element(field).toHaveValue("***Peach***");
  await page.getByRole("button", { name: "Italic", exact: true }).click();
  await expect.element(field).toHaveValue("**Peach**");
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await expect.element(field).toHaveValue("Peach");
});

test("numbered lists format complete selected lines without consuming the next line", async () => {
  const ref = createRef<HTMLTextAreaElement>();
  await page.render(<ControlledEditor value={"Peach\nCream\nLeave this"} ref={ref} />);
  ref.current!.focus();
  ref.current!.setSelectionRange(2, 12);
  await page.getByRole("button", { name: "Numbered list" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Description" }))
    .toHaveValue("1. Peach\n2. Cream\nLeave this");
});

test("links insert an editable URL and fenced code keeps embedded backticks intact", async () => {
  await page.render(<ControlledEditor />);
  const field = page.getByRole("textbox", { name: "Description" });
  await page.getByRole("button", { name: "Insert link", exact: true }).click();
  await userEvent.keyboard("https://example.com");
  await expect.element(field).toHaveValue("[Link text](https://example.com)");
  await field.fill("```css\ncolor: peachpuff;");
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}");
  await page.getByRole("button", { name: "Code block", exact: true }).click();
  await expect.element(field).toHaveValue("````\n```css\ncolor: peachpuff;\n````");
});

test("the toolbar is one Tab stop and arrow navigation crosses groups in both directions", async () => {
  await page.render(<ControlledEditor />);
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Bold", exact: true })).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(page.getByRole("button", { name: "Insert image" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("button", { name: "Bold", exact: true })).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("button", { name: "Insert image" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("textbox", { name: "Description" })).toHaveFocus();
});

test("the heading menu sets, switches and removes heading levels", async () => {
  await page.render(<ControlledEditor value="# Peach" />);
  const field = page.getByRole("textbox", { name: "Description" });
  const heading = page.getByRole("button", { name: "Heading", exact: true });
  heading.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Heading 1" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  await expect.element(field).toHaveValue("### Peach");
  await expect.element(field).toHaveFocus();
  await heading.click();
  await page.getByRole("menuitem", { name: "Heading 3" }).click();
  await expect.element(field).toHaveValue("Peach");
});

test("unavailable actions and character limits do not change the document", async () => {
  const { rerender } = await page.render(<ControlledEditor value="Peach" readOnly />);
  const bold = page.getByRole("button", { name: "Bold", exact: true });
  const field = page.getByRole("textbox", { name: "Description" });
  bold.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(field).toHaveValue("Peach");
  await rerender(<ControlledEditor value="Peach" maxLength={5} />);
  await bold.click();
  await expect.element(field).toHaveValue("Peach");
  await expect
    .element(page.getByText("That formatting would exceed the character limit."))
    .toBeVisible();
});

test("preview renders GFM without enabling embedded HTML or unsafe links", async () => {
  await page.render(
    <MarkdownEditor
      label="Description"
      value={`## Safe preview

| Kit | Colour |
| --- | --- |
| Base | Peach |

- [x] Chosen

[Unsafe](javascript:alert%281%29)

<button>Injected control</button>
<img src="x" onerror="alert(1)" />
<script>alert(1)</script>`}
      onValueChange={vi.fn<(value: string) => void>()}
    />,
  );
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  await expect.element(page.getByRole("heading", { name: "Safe preview" })).toBeVisible();
  await expect.element(page.getByRole("cell", { name: "Peach" })).toBeVisible();
  await expect.element(page.getByRole("checkbox")).toBeChecked();
  await expect.element(page.getByRole("checkbox")).toBeDisabled();
  await expect
    .element(page.getByRole("link", { name: "Unsafe" }))
    .not.toHaveAttribute("href", /^javascript:/i);
  await expect
    .element(page.getByRole("button", { name: "Injected control" }))
    .not.toBeInTheDocument();
  await expect.element(page.getByRole("img")).not.toBeInTheDocument();
});

test("TextField messages stay with Edit and retain caller description context", async () => {
  await page.render(
    <>
      <p id="context">Visible to everyone.</p>
      <MarkdownEditor
        label="Description"
        value=""
        onValueChange={vi.fn<(value: string) => void>()}
        aria-describedby="context"
        error="Add a description."
      />
    </>,
  );
  const field = page.getByRole("textbox", { name: "Description" });
  await expect
    .element(field)
    .toHaveAccessibleDescription("Visible to everyone. Add a description.");
  await expect.element(field).toBeInvalid();
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  const error = page.getByText("Add a description.", { exact: true });
  await expect.element(error).not.toBeVisible();
  await page.getByRole("tab", { name: "Edit", exact: true }).click();
  await expect.element(error).toBeVisible();
});

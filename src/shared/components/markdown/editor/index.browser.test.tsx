import { createRef, useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MarkdownEditor } from ".";
import type { MarkdownEditorProps } from ".";

function ControlledEditor(props: Partial<MarkdownEditorProps>) {
  const [value, setValue] = useState(props.value ?? "");
  return <MarkdownEditor label="Description" {...props} value={value} onValueChange={setValue} />;
}

test("uncontrolled Markdown submits from Preview, respects cancelled resets and validates in Edit", async () => {
  const submitted = vi.fn<(values: Array<FormDataEntryValue>) => void>();
  const changed = vi.fn<(value: string) => void>();
  let cancelReset = true;
  await page.render(
    <>
      <form
        id="description-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted(data.getAll("description"));
        }}
        onReset={(event) => {
          if (cancelReset) event.preventDefault();
        }}
      >
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <MarkdownEditor
        label="Description"
        name="description"
        form="description-form"
        defaultValue="Original"
        onValueChange={changed}
        required
      />
    </>,
  );
  const field = page.getByRole("textbox", { name: "Description" });
  await field.fill("## New colours");
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenLastCalledWith(["## New colours"]);
  changed.mockClear();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(page.getByRole("heading", { name: "New colours" })).toBeVisible();
  cancelReset = false;
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(field).toBeVisible();
  await expect.element(field).toHaveValue("Original");
  expect(changed).not.toHaveBeenCalled();
  await field.fill("");
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenCalledTimes(1);
  await expect.element(field).toBeVisible();
  await expect.element(field).toHaveFocus();
});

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

test("inline formatting keeps boundary whitespace outside markers", async () => {
  const ref = createRef<HTMLTextAreaElement>();
  await page.render(<ControlledEditor value="Peach " ref={ref} />);
  const field = page.getByRole("textbox", { name: "Description" });

  ref.current!.setSelectionRange(0, 6);
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await expect.element(field).toHaveValue("**Peach** ");
  expect(ref.current!.selectionStart).toBe(2);
  expect(ref.current!.selectionEnd).toBe(7);

  await field.fill("Peach ");
  ref.current!.setSelectionRange(0, 6);
  await page.getByRole("button", { name: "Italic", exact: true }).click();
  await expect.element(field).toHaveValue("*Peach* ");

  await field.fill("Peach ");
  ref.current!.setSelectionRange(0, 6);
  await page.getByRole("button", { name: "Strikethrough", exact: true }).click();
  await expect.element(field).toHaveValue("~~Peach~~ ");

  await field.fill("   ");
  ref.current!.setSelectionRange(0, 3);
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await expect.element(field).toHaveValue("   ");
});

test("inline code preserves leading and trailing spaces", async () => {
  const ref = createRef<HTMLTextAreaElement>();
  await page.render(<ControlledEditor value=" Peach " ref={ref} />);
  const field = page.getByRole("textbox", { name: "Description" });
  ref.current!.setSelectionRange(0, 7);
  await page.getByRole("button", { name: "Inline code", exact: true }).click();
  await expect.element(field).toHaveValue("`  Peach  `");

  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  expect(page.getByText("Peach", { exact: true }).element().textContent).toBe(" Peach ");
});

test("numbered formatting selects complete lines without consuming the next line", async () => {
  const ref = createRef<HTMLTextAreaElement>();
  const formattedLines = "1. Peach\n2. Cream";
  await page.render(<ControlledEditor value={"Peach\nCream\nLeave this"} ref={ref} />);
  const field = page.getByRole("textbox", { name: "Description" });
  ref.current!.focus();
  ref.current!.setSelectionRange(2, 12);
  await page.getByRole("button", { name: "Numbered list" }).click();
  await expect.element(field).toHaveValue(`${formattedLines}\nLeave this`);
  expect(ref.current!.selectionStart).toBe(0);
  expect(ref.current!.selectionEnd).toBe(formattedLines.length);

  await userEvent.type(field, "Fruit");
  await expect.element(field).toHaveValue("Fruit\nLeave this");
});

test("block formatting leaves only its placeholder selected", async () => {
  const ref = createRef<HTMLTextAreaElement>();
  await page.render(<ControlledEditor ref={ref} />);
  const field = page.getByRole("textbox", { name: "Description" });

  await page.getByRole("button", { name: "Heading", exact: true }).click();
  await page.getByRole("menuitem", { name: "Heading 2" }).click();
  await userEvent.type(field, "Peach");
  await expect.element(field).toHaveValue("## Peach");

  await field.fill("");
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await userEvent.type(field, "Peach");
  await expect.element(field).toHaveValue("> Peach");

  await field.fill("");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await userEvent.type(field, "Peach");
  await expect.element(field).toHaveValue("- Peach");

  await field.fill("");
  await page.getByRole("button", { name: "Numbered list" }).click();
  await userEvent.type(field, "Peach");
  await expect.element(field).toHaveValue("1. Peach");

  await field.fill("");
  await page.getByRole("button", { name: "Task list" }).click();
  await userEvent.type(field, "Peach");
  await expect.element(field).toHaveValue("- [ ] Peach");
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
  await expect.element(page.getByRole("button", { name: "Insert image" })).not.toBeInTheDocument();
  await userEvent.keyboard("{End}");
  await expect.element(page.getByRole("button", { name: "Insert link" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("button", { name: "Bold", exact: true })).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("button", { name: "Insert link" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("textbox", { name: "Description" })).toHaveFocus();
});

test("manually entered Markdown images remain visible in preview", async () => {
  await page.render(<ControlledEditor value="![Keycap](/empty.svg)" />);
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  await expect.element(page.getByRole("img", { name: "Keycap" })).toBeVisible();
  await expect
    .element(page.getByRole("img", { name: "Keycap" }))
    .toHaveAttribute("src", "/empty.svg");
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

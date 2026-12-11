import { createRef } from "react";
import { expectTypeOf, test } from "vite-plus/test";

import { AutocompleteField, TextField } from ".";

test("multiline fields accept textarea events and reject input-only props", () => {
  <TextField
    label="Description"
    multiline
    ref={createRef<HTMLTextAreaElement>()}
    onChange={(event) => {
      expectTypeOf(event.currentTarget).toEqualTypeOf<EventTarget & HTMLTextAreaElement>();
    }}
  />;
  // @ts-expect-error Multiline fields do not have an input type.
  <TextField label="Invalid" multiline type="email" />;
  // @ts-expect-error Multiline refs must target a textarea.
  <TextField label="Invalid" multiline ref={createRef<HTMLInputElement>()} />;
  // @ts-expect-error AutocompleteField must keep a single-line input.
  <AutocompleteField label="Invalid" options={[]} multiline />;
});

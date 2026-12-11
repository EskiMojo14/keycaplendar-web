import { expectTypeOf, test } from "vite-plus/test";

import { AutocompleteField, type AutocompleteFieldOption } from ".";

const options = [
  { value: "cherry", label: "Cherry" },
  { value: "gmk", label: "GMK" },
] as const satisfies ReadonlyArray<AutocompleteFieldOption>;
type ProfileValue = (typeof options)[number]["value"];

test("option literals determine single and multiple selection types", () => {
  <AutocompleteField
    label="Profile"
    options={options}
    defaultValue="cherry"
    onValueChange={(value) => {
      expectTypeOf(value).toEqualTypeOf<ProfileValue | "">();
    }}
  />;
  <AutocompleteField
    label="Profiles"
    options={options}
    multiple
    defaultValue={["cherry"]}
    formatSelection={(selected) => {
      expectTypeOf(selected).toEqualTypeOf<ReadonlyArray<{ value: ProfileValue; label: string }>>();
      return "";
    }}
    onValueChange={(values) => {
      expectTypeOf(values).toEqualTypeOf<ReadonlyArray<ProfileValue>>();
    }}
  />;
  // @ts-expect-error Values cannot widen the option union.
  <AutocompleteField label="Invalid" options={options} value="other" />;
  // @ts-expect-error Defaults cannot widen the option union.
  <AutocompleteField label="Invalid" options={options} defaultValue="other" />;
  // @ts-expect-error Multiple values must belong to the option union.
  <AutocompleteField label="Invalid" options={options} multiple value={["other"]} />;
  // @ts-expect-error Callbacks cannot widen the option union.
  <AutocompleteField label="Invalid" options={options} onValueChange={(_value: "other") => {}} />;
});

test("freeform selections use string values", () => {
  <AutocompleteField
    label="Profile"
    options={options}
    allowUnknown
    onValueChange={(value) => {
      expectTypeOf(value).toEqualTypeOf<string>();
    }}
  />;
  <AutocompleteField
    label="Profiles"
    options={options}
    allowUnknown
    multiple
    formatSelection={(selected) => {
      expectTypeOf(selected).toEqualTypeOf<ReadonlyArray<{ value: string; label: string }>>();
      return "";
    }}
    onValueChange={(values) => {
      expectTypeOf(values).toEqualTypeOf<ReadonlyArray<string>>();
    }}
  />;
});

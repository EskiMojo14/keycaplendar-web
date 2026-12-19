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
    value="cherry"
    onValueChange={(value) => {
      expectTypeOf(value).toEqualTypeOf<ProfileValue | "">();
    }}
  />;
  <AutocompleteField
    label="Profiles"
    options={options}
    multiple
    value={["cherry"]}
    formatSelection={(selected) => {
      expectTypeOf(selected).toEqualTypeOf<ReadonlyArray<{ value: ProfileValue; label: string }>>();
      return "";
    }}
    onValueChange={(values) => {
      expectTypeOf(values).toEqualTypeOf<ReadonlyArray<ProfileValue>>();
    }}
  />;
  // @ts-expect-error Values cannot widen the option union.
  <AutocompleteField label="Invalid" options={options} value="other" onValueChange={() => {}} />;
  // @ts-expect-error Multiple values must belong to the option union.
  <AutocompleteField
    label="Invalid"
    options={options}
    multiple
    value={["other"]}
    onValueChange={() => {}}
  />;
  <AutocompleteField
    label="Invalid"
    options={options}
    value=""
    // @ts-expect-error Callbacks cannot widen the option union.
    onValueChange={(_value: "other") => {}}
  />;
});

test("selections are controlled", () => {
  // @ts-expect-error A value is required.
  <AutocompleteField label="Profile" options={options} onValueChange={() => {}} />;
  // @ts-expect-error A change callback is required.
  <AutocompleteField label="Profile" options={options} value="" />;
});

test("freeform selections use string values", () => {
  <AutocompleteField
    label="Profile"
    options={options}
    allowUnknown
    value="custom"
    onValueChange={(value) => {
      expectTypeOf(value).toEqualTypeOf<string>();
    }}
  />;
  <AutocompleteField
    label="Profiles"
    options={options}
    allowUnknown
    multiple
    value={["custom"]}
    formatSelection={(selected) => {
      expectTypeOf(selected).toEqualTypeOf<ReadonlyArray<{ value: string; label: string }>>();
      return "";
    }}
    onValueChange={(values) => {
      expectTypeOf(values).toEqualTypeOf<ReadonlyArray<string>>();
    }}
  />;
});

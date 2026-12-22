import type { PayloadAction } from "@reduxjs/toolkit";
import { useState } from "react";
import { expect, fn, waitFor, within } from "storybook/test";
import { useLocalSlice } from "use-local-slice";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { FilterChip } from "#/shared/components/chip";
import { MenuSheet } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { AutocompleteField } from ".";
import type { AutocompleteFieldOption, AutocompleteFieldProps } from ".";

const options = [
  { value: "cherry", label: "Cherry" },
  { value: "oem", label: "OEM" },
  { value: "sa", label: "SA" },
  { value: "dsa", label: "DSA" },
  { value: "kat", label: "KAT", disabled: true },
] as const satisfies ReadonlyArray<AutocompleteFieldOption>;

type ProfileValue = (typeof options)[number]["value"];

function StatefulAutocomplete(props: AutocompleteFieldProps) {
  const [singleValue, setSingleValue] = useState(props.multiple ? "" : props.value);
  const [multipleValues, setMultipleValues] = useState(props.multiple ? props.value : []);
  if (props.multiple) {
    const { onValueChange } = props;
    return (
      <AutocompleteField
        {...props}
        multiple
        value={multipleValues}
        onValueChange={(next) => {
          setMultipleValues(next);
          onValueChange(next);
        }}
      />
    );
  }
  const { onValueChange } = props;
  return (
    <AutocompleteField
      {...props}
      multiple={false}
      value={singleValue}
      onValueChange={(next) => {
        setSingleValue(next);
        onValueChange(next);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Components/Text field/Autocomplete field",
  component: AutocompleteField,
  render: (args) => <StatefulAutocomplete {...args} />,
  args: {
    label: "Profile",
    color: "standard" as const,
    options,
    supportingText: "Choose a profile.",
    value: "",
    onValueChange: fn(),
  },
  argTypes: {
    color: { control: "select", options: ["standard", "vibrant"] },
    variant: { control: "inline-radio", options: ["outlined", "filled"] },
    label: { control: "text" },
    options: { control: "object" },
    supportingText: { control: "text" },
    error: { control: "text" },
    disabled: { control: "boolean" },
    allowUnknown: { table: { disable: true } },
    required: { control: "boolean" },
    placeholder: { control: "text" },
    emptyText: { control: "text" },
    leadingIcon: { control: false },
    multiple: { table: { disable: true } },
    formatSelection: { control: false },
    value: { table: { disable: true } },
    onValueChange: { table: { disable: true } },
  },
  parameters: {
    controls: {
      include: [
        "color",
        "variant",
        "label",
        "options",
        "supportingText",
        "error",
        "disabled",
        "required",
        "placeholder",
        "emptyText",
        "leadingIcon",
      ],
    },
    docs: {
      description: {
        component:
          "Outlined or filled text field with a suggestion list, supporting single or multiple selection and standard or vibrant vertical-menu colours. Typing filters labels without changing selection; choose a suggestion or finish an exact label to commit a typed value. Opt into allowUnknown for freeform autocomplete. Required fields take part in native constraint validation.",
      },
    },
  },
});

export const Default = meta.story({});
export const Outlined = meta.story({
  args: { variant: "outlined" },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Profile" });
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Cherry" }));
    await expect(field).toHaveValue("Cherry");
    await expect(args.onValueChange).toHaveBeenCalledWith("cherry");
  },
});
export const SupportingText = meta.story({
  args: {
    supportingText:
      "Choose the profile that matches your keycaps. Unavailable profiles cannot be selected.",
  },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Profile" });
    await userEvent.click(field);
    await waitFor(() => expect(canvas.getByRole("listbox", { name: "Profile" })).toBeVisible());
    await expect(field).toHaveAccessibleDescription(args.supportingText ?? "");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});
export const WithoutSupportingText = SupportingText.extend({
  args: { supportingText: undefined },
});
export const LongOptions = meta.story({
  args: {
    options: Array.from({ length: 20 }, (_, index) => ({
      value: `profile-${index}`,
      label: `Profile ${index + 1}`,
    })),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Toggle Profile options" }));
    await waitFor(() => expect(canvas.getByRole("listbox", { name: "Profile" })).toBeVisible());
    await expect(canvas.getByRole("combobox", { name: "Profile" })).toHaveValue("");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});
/** Large lists render only the options near the visible part of the menu. */
export const ManyOptions = meta.story({
  argTypes: { options: { control: false } },
  args: {
    label: "Designer",
    options: Array.from({ length: 1000 }, (_, index) => ({
      value: `designer-${index}`,
      label: `Designer ${index + 1}`,
    })),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Designer" }));
    await waitFor(() => expect(canvas.getByRole("listbox", { name: "Designer" })).toBeVisible());
    await expect(canvas.getAllByRole("option").length).toBeLessThan(40);
    await userEvent.keyboard("{PageDown}{PageDown}{PageDown}{Enter}");
    await expect(args.onValueChange).toHaveBeenCalledOnce();
  },
});

export const ManyGroupedOptions = meta.story({
  argTypes: { options: { control: false } },
  args: {
    label: "Colours",
    multiple: true,
    value: [],
    options: ["GMK", "Pantone", "RAL"].flatMap((group) =>
      Array.from({ length: 300 }, (_, index) => ({
        value: `${group}-${index}`,
        label: `${group} ${index + 1}`,
        group,
      })),
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Colours" }));
    await waitFor(() => expect(canvas.getByRole("group", { name: "GMK" })).toBeVisible());
    await userEvent.keyboard("{PageDown}".repeat(40));
    await waitFor(() => expect(canvas.getByRole("group", { name: "Pantone" })).toBeVisible());
  },
});

export const Selected = meta.story({ args: { value: "cherry" } });
export const ClearSelection = meta.story({
  args: { value: "cherry" },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Profile" });
    await userEvent.clear(field);
    await userEvent.tab();
    await expect(field).toHaveValue("");
    await expect(args.onValueChange).toHaveBeenCalledWith("");
  },
});
export const Filtering = meta.story({
  argTypes: { options: { control: false } },
  args: {
    label: "Phone type",
    value: "mobile",
    supportingText: "Type to filter, then choose an option or finish an exact label.",
    options: [
      { value: "business", label: "Business", icon: <MdSymbol>business_center</MdSymbol> },
      { value: "mobile", label: "Mobile", icon: <MdSymbol>smartphone</MdSymbol> },
      { value: "home", label: "Home", icon: <MdSymbol>home</MdSymbol> },
    ],
  },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Phone type" });
    await userEvent.click(field);
    await userEvent.keyboard("bus");
    await waitFor(() => expect(canvas.getByRole("option", { name: "Business" })).toBeVisible());
    await expect(canvas.queryByRole("option", { name: "Mobile" })).not.toBeInTheDocument();
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(field).toHaveValue("Business");
    await expect(field).toHaveFocus();
    await expect(field).toHaveAttribute("aria-expanded", "false");
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith("business");
  },
});
export const Autocomplete = meta.story({
  args: {
    allowUnknown: true,
    value: "Custom",
    supportingText:
      "Choose a suggestion or type your own profile. Enter or leave the field to save.",
    emptyText: "No suggestions. Your text is allowed.",
  },
});
export const Multiple = meta.story({
  args: { label: "Profiles", multiple: true, value: ["cherry", "sa"] },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Profiles" });
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "OEM" }));
    await expect(field).toHaveValue("Cherry, SA, OEM");
    await expect(field).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByRole("option", { name: "OEM" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(args.onValueChange).toHaveBeenLastCalledWith(["cherry", "sa", "oem"]);
    await userEvent.keyboard("{Escape}");
    await expect(field).toHaveFocus();
    await expect(field).toHaveAttribute("aria-expanded", "false");
  },
});
export const GroupedOptions = meta.story({
  args: {
    label: "Colours",
    multiple: true,
    value: [],
    options: [
      {
        value: "generic-blue",
        label: "Blue",
        group: "Generic",
        icon: (
          <span
            style={{ backgroundColor: "#4169e1", width: 20, height: 20, borderRadius: "50%" }}
          />
        ),
      },
      {
        value: "ral-purple",
        label: "Purple",
        group: "RAL",
        icon: (
          <span
            style={{ backgroundColor: "#663399", width: 20, height: 20, borderRadius: "50%" }}
          />
        ),
      },
      { value: "generic-purple", label: "Purple", group: "Generic", icon: <span /> },
    ],
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Colours" }));
    await waitFor(() => expect(canvas.getByRole("group", { name: "Generic" })).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("group", { name: "RAL" })).toBeVisible());
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(["generic-purple"]);
    const ral = canvas.getByRole("group", { name: "RAL" });
    await userEvent.click(within(ral).getByRole("option", { name: "Purple" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith(["generic-purple", "ral-purple"]);
  },
});
export const FormattedSelection = meta.story({
  args: {
    label: "Profiles",
    multiple: true,
    value: ["cherry", "sa"],
    formatSelection: (selected) => `${selected.length} profiles selected`,
  },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Profiles" });
    await expect(field).toHaveValue("2 profiles selected");
    await userEvent.click(field);
    await userEvent.keyboard("OEM");
    await waitFor(() => expect(canvas.getByRole("option", { name: "OEM" })).toBeVisible());
    await userEvent.click(canvas.getByRole("option", { name: "OEM" }));
    await expect(field).toHaveValue("3 profiles selected");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(["cherry", "sa", "oem"]);
  },
});

function ProfileFilterDemo() {
  const availableProfiles = options.filter((option) => !("disabled" in option && option.disabled));
  const [values, setValues] = useState<ReadonlyArray<ProfileValue>>(
    availableProfiles.map((option) => option.value),
  );
  const summary =
    values.length === availableProfiles.length
      ? "All"
      : values.length === 0
        ? "None"
        : `${values.length} selected`;

  return (
    <MenuSheet
      // The named filter group is not a form fieldset.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label="Profile filters"
      style={{ inlineSize: "min(280px, calc(100vw - 16px))", padding: 12 }}
      // MenuSheet calls this render prop; it is not a nested React component.
      // oxlint-disable-next-line react/no-unstable-nested-components
      trigger={(props) => <FilterChip {...props}>Profile: {summary}</FilterChip>}
    >
      <AutocompleteField
        label="Profiles"
        options={options}
        multiple
        value={values}
        onValueChange={setValues}
        formatSelection={(selected) => {
          if (selected.length === 0) return "None selected";
          const labels = selected.slice(0, 2).map((option) => option.label);
          const remaining = selected.length - labels.length;
          return `${labels.join(", ")}${remaining > 0 ? `, +${remaining} more` : ""}`;
        }}
      />
      <ButtonGroup
        variant="connected"
        size="small"
        aria-label="Profile selection actions"
        style={{ marginBlockStart: 12 }}
      >
        <Button
          color="tonal"
          type="button"
          aria-label="Select all profiles"
          onClick={() => setValues(availableProfiles.map((option) => option.value))}
        >
          All
        </Button>
        <Button
          color="tonal"
          type="button"
          aria-label="Select no profiles"
          onClick={() => setValues([])}
        >
          None
        </Button>
        <Button
          color="tonal"
          type="button"
          aria-label="Invert profile selection"
          onClick={() =>
            setValues((current) =>
              availableProfiles
                .filter((option) => !current.includes(option.value))
                .map((option) => option.value),
            )
          }
        >
          Invert
        </Button>
      </ButtonGroup>
    </MenuSheet>
  );
}

export const FilterChipMenu = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <ProfileFilterDemo />,
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Profile: All" });
    await userEvent.click(trigger);
    const field = canvas.getByRole("combobox", { name: "Profiles" });
    await waitFor(() => expect(field).toBeVisible());
    await expect(field).toHaveValue("Cherry, OEM, +2 more");
    await userEvent.click(field);
    await userEvent.keyboard("OEM");
    const option = canvas.getByRole("option", { name: "OEM" });
    await waitFor(() => expect(option).toBeVisible());
    await expect(option).toHaveAttribute("aria-selected", "true");
    await userEvent.click(option);
    await expect(field).toHaveValue("Cherry, SA, +1 more");
    await expect(option).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("{Escape}");
    await expect(field).toHaveAttribute("aria-expanded", "false");
    await expect(field).toBeVisible();
    await userEvent.keyboard("{Escape}");
    const updatedTrigger = canvas.getByRole("button", { name: "Profile: 3 selected" });
    await waitFor(() => expect(updatedTrigger).toHaveAttribute("aria-expanded", "false"));
    await expect(updatedTrigger).toHaveFocus();
    await userEvent.click(updatedTrigger);
    await waitFor(() => expect(field).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Select no profiles" }));
    await expect(field).toHaveValue("None selected");
    await expect(canvas.getByRole("button", { name: "Profile: None" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Invert profile selection" }));
    await expect(field).toHaveValue("Cherry, OEM, +2 more");
    await userEvent.click(field);
    await userEvent.keyboard("OEM");
    await userEvent.click(canvas.getByRole("option", { name: "OEM" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(canvas.getByRole("button", { name: "Invert profile selection" }));
    await expect(field).toHaveValue("OEM");
    await expect(canvas.getByRole("button", { name: "Profile: 1 selected" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Select all profiles" }));
    await expect(field).toHaveValue("Cherry, OEM, +2 more");
    await expect(canvas.getByRole("button", { name: "Profile: All" })).toBeVisible();
  },
});

export const AutocompleteMultiple = Autocomplete.extend({
  args: { label: "Profiles", multiple: true, value: ["cherry", "custom"] },
});
export const Vibrant = Selected.extend({ args: { color: "vibrant" } });
export const VibrantMultiple = Multiple.extend({ args: { color: "vibrant" } });
export const WithIcons = meta.story({
  argTypes: { options: { control: false } },
  args: {
    leadingIcon: <MdSymbol>keyboard</MdSymbol>,
    options: [
      { value: "cherry", label: "Cherry", icon: <MdSymbol>keyboard</MdSymbol> },
      { value: "oem", label: "OEM", icon: <MdSymbol>keyboard</MdSymbol> },
      { value: "sa", label: "SA" },
      { value: "kat", label: "KAT", disabled: true },
    ],
  },
});
export const MultipleWithIcons = WithIcons.extend({
  args: { label: "Profiles", multiple: true, value: ["cherry"] },
});
export const Disabled = Selected.extend({ args: { disabled: true } });
export const Error = meta.story({
  args: { error: "Choose a profile available for this keyset.", required: true },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Profile" });
    await userEvent.click(field);
    await waitFor(() => expect(canvas.getByRole("listbox", { name: "Profile" })).toBeVisible());
    await expect(field).toHaveAccessibleDescription(args.error);
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});
export const Required = meta.story({
  argTypes: { style: { table: { disable: true } } },
  args: { required: true },
  render: (args) => (
    <form
      style={{ display: "flex", flexWrap: "wrap", gap: 16, inlineSize: "min(360px, 100%)" }}
      onSubmit={(event) => event.preventDefault()}
    >
      <StatefulAutocomplete {...args} style={{ inlineSize: "100%" }} />
      <Button type="submit">Continue</Button>
    </form>
  ),
});
export const Responsive = Multiple.extend({
  play: undefined,
  argTypes: { style: { table: { disable: true } } },
  args: {
    supportingText: "The full selected labels remain available to assistive technology.",
    options: [
      ...options,
      { value: "long", label: "A longer profile name that wraps instead of overflowing" },
    ],
    value: ["cherry", "sa", "long"],
  },
  render: (args) => (
    <div style={{ inlineSize: "min(240px, 100%)" }}>
      <StatefulAutocomplete {...args} style={{ inlineSize: "100%" }} />
    </div>
  ),
});

const longOptions: ReadonlyArray<AutocompleteFieldOption> = Array.from(
  { length: 30 },
  (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index + 1}`,
  }),
);
export const Scrollable = meta.story({ args: { options: longOptions } });

interface ControlledSelection {
  values: Array<ProfileValue>;
}

function ControlledExample() {
  const initialState: ControlledSelection = { values: ["cherry"] };
  const [selection, actions] = useLocalSlice({
    initialState,
    reducers: {
      selected(draft, action: PayloadAction<ReadonlyArray<ProfileValue>>) {
        draft.values = [...action.payload];
      },
    },
  });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <AutocompleteField
        label="Profiles"
        options={options}
        multiple
        value={selection.values}
        onValueChange={actions.selected}
        supportingText="The parent owns selection; keyboard navigation stays inside the picker."
      />
      <Button color="text" onClick={() => actions.selected([])}>
        Clear selection
      </Button>
      <pre>{JSON.stringify(selection.values)}</pre>
    </div>
  );
}

export const Controlled = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <ControlledExample />,
});

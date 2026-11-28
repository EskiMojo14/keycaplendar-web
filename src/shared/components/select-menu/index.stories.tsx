import { fn } from "storybook/test";

import { Button } from "#/shared/components/button";
import { MdSymbol } from "#/shared/components/symbol";
import { useLocalSlice } from "#/shared/hooks/use-local-slice";
import preview from "#storybook/preview";

import { SelectMenu } from "./index";
import type { SelectMenuOption } from "./index";

const options = [
  { value: "cherry", label: "Cherry" },
  { value: "oem", label: "OEM" },
  { value: "sa", label: "SA" },
  { value: "dsa", label: "DSA" },
  { value: "kat", label: "KAT", disabled: true },
] as const satisfies ReadonlyArray<SelectMenuOption>;

type ProfileValue = (typeof options)[number]["value"];

const meta = preview.meta({
  title: "Components/Select menu",
  component: SelectMenu,
  args: {
    label: "Profile",
    options,
    supportingText: "Choose a profile.",
    onValueChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    options: { control: "object" },
    supportingText: { control: "text" },
    error: { control: "text" },
    disabled: { control: "boolean" },
    required: { control: "boolean" },
    placeholder: { control: "text" },
    emptyText: { control: "text" },
    leadingIcon: { control: false },
    multiple: { table: { disable: true } },
    value: { table: { disable: true } },
    defaultValue: { table: { disable: true } },
  },
  parameters: {
    controls: {
      include: [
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
          "MD3 outlined single/multiple select with comma-separated selected labels, leading checkmarks and letter-jump navigation. Reuses the 56px outlined TextField and menu rows; selected options use secondary-container/on-secondary-container. Native forms validate and submit selected values.",
      },
    },
  },
});

export const Default = meta.story({});
export const Selected = meta.story({ args: { defaultValue: "cherry" } });
export const Multiple = meta.story({
  args: { label: "Profiles", multiple: true, defaultValue: ["cherry", "sa"] },
});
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
export const Disabled = Selected.extend({ args: { disabled: true } });
export const Error = meta.story({
  args: { error: "Choose a profile available for this keyset.", required: true },
});
export const Required = meta.story({
  argTypes: { style: { table: { disable: true } } },
  args: { name: "profile", required: true },
  render: (args) => (
    <form
      style={{ display: "flex", flexWrap: "wrap", gap: 16, inlineSize: "min(360px, 100%)" }}
      onSubmit={(event) => event.preventDefault()}
    >
      <SelectMenu {...args} style={{ inlineSize: "100%" }} />
      <Button type="submit">Continue</Button>
      <Button type="reset" color="text">
        Reset
      </Button>
    </form>
  ),
});
export const Responsive = Multiple.extend({
  argTypes: { style: { table: { disable: true } } },
  args: {
    supportingText: "The full selected labels remain available to assistive technology.",
    options: [
      ...options,
      { value: "long", label: "A longer profile name that wraps instead of overflowing" },
    ],
    defaultValue: ["cherry", "sa", "long"],
  },
  render: (args) => (
    <div style={{ inlineSize: "min(240px, 100%)" }}>
      <SelectMenu {...args} style={{ inlineSize: "100%" }} />
    </div>
  ),
});

const longOptions: ReadonlyArray<SelectMenuOption> = Array.from({ length: 30 }, (_, index) => ({
  value: `profile-${index}`,
  label: `Profile ${index + 1}`,
}));
export const Scrollable = meta.story({ args: { options: longOptions } });

interface ControlledSelection {
  values: Array<ProfileValue>;
}

function ControlledExample() {
  const initialState: ControlledSelection = { values: ["cherry"] };
  const [selection, actions] = useLocalSlice({
    initialState,
    reducers: {
      selected(draft, action: useLocalSlice.PayloadAction<ReadonlyArray<ProfileValue>>) {
        draft.values = [...action.payload];
      },
    },
  });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <SelectMenu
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

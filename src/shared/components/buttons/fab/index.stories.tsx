import { materialShape } from "@kyralabs/m3e-shapes";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ExternalLinkFab, Fab, InternalLinkFab } from ".";

const colors = [
  "primary-container",
  "secondary-container",
  "tertiary-container",
  "primary",
  "secondary",
  "tertiary",
  "primary-fixed",
  "secondary-fixed",
  "tertiary-fixed",
  "primary-fixed-dim",
  "secondary-fixed-dim",
  "tertiary-fixed-dim",
] as const;
const sizes = ["baseline", "medium", "large"] as const;
const flower = materialShape("Flower");
const verySunny = materialShape("VerySunny");

const meta = preview.meta({
  id: "components-fab",
  title: "Components/Buttons/FABs",
  component: Fab,
  args: { tooltip: "Create", icon: <MdSymbol>add</MdSymbol> },
  argTypes: {
    color: { control: "select", options: colors },
    loading: { control: "boolean" },
    loadingShape: {
      control: "inline-radio",
      options: ["flat", "wavy"],
      if: { arg: "loading", truthy: true },
    },
    size: { control: "select", options: sizes },
    icon: { control: false },
    shape: { control: false },
    pressedShape: { control: false },
  },
  parameters: { layout: "centered" },
});

export const Default = meta.story({});

export const Links = meta.story({
  parameters: { controls: { include: ["color", "size", "disabled", "loading"] } },
  render: ({ color, size, disabled, loading }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
      <InternalLinkFab
        to="/manage/keysets/create"
        tooltip="Add keyset"
        icon={<MdSymbol>add</MdSymbol>}
        color={color}
        size={size}
        disabled={disabled}
        loading={loading}
      />
      <ExternalLinkFab
        href="https://m3.material.io/"
        tooltip="Material Design"
        icon={<MdSymbol>open_in_new</MdSymbol>}
        color={color}
        size={size}
        disabled={disabled}
        loading={loading}
      />
    </div>
  ),
});

export const Flower = Default.extend({ args: { shape: flower, pressedShape: verySunny } });

export const Sizes = Default.extend({
  render: (args) => (
    <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
      {sizes.map((size) => (
        <Fab {...args} key={size} size={size} tooltip={`${size} create`} />
      ))}
    </div>
  ),
});

export const Colours = Default.extend({
  render: (args) => (
    <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
      {colors.map((color) => (
        <Fab {...args} key={color} color={color} tooltip={`${color} create`} />
      ))}
    </div>
  ),
});

export const Disabled = Default.extend({ args: { disabled: true } });
export const Loading = Default.extend({ args: { loading: true } });
export const WavyLoading = Loading.extend({ args: { loadingShape: "wavy", size: "large" } });
export const WithTooltip = Default.extend({ args: { tooltip: "Create a set" } });

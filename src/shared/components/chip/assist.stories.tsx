import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { AssistChip, ExternalLinkAssistChip, InternalLinkAssistChip } from "./index";

import "./stories.css";

const meta = preview.meta({
  title: "Components/Chip/Assist",
  component: AssistChip,
  args: { children: "Add to calendar" },
  argTypes: {
    disabled: { control: "boolean" },
    elevated: { control: "boolean" },
    icon: { control: false },
  },
  parameters: {
    layout: "centered",
    controls: { include: ["children", "disabled", "elevated", "icon"] },
    docs: {
      description: {
        component:
          "MD3 assist chips trigger contextual actions. Use ExternalLinkAssistChip or InternalLinkAssistChip for navigation. Containers are 32px high by default, with 8px corners, label-large typography and tracking, 18px icons, and invisible 48x48px targets. Elevation is optional; selection and removal belong to filter/input chips.",
      },
    },
  },
});

export const Playground = meta.story({});

export const WithIcon = meta.story({
  args: { icon: <MdSymbol>event</MdSymbol> },
});

export const Elevated = meta.story({
  args: { elevated: true, icon: <MdSymbol>directions</MdSymbol>, children: "Directions" },
});

export const Links = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => (
    <div className="chip-story-set">
      <ExternalLinkAssistChip
        href="https://m3.material.io/components/chips/overview"
        target="_blank"
        rel="noreferrer"
        disabled={disabled}
        icon={<MdSymbol>open_in_new</MdSymbol>}
        tooltip="Material Design chip guidelines (opens in a new tab)"
      >
        Material Design
      </ExternalLinkAssistChip>
      <InternalLinkAssistChip to="/{-$tab}" disabled={disabled}>
        Home
      </InternalLinkAssistChip>
    </div>
  ),
});

export const Disabled = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div className="chip-story-set">
      <AssistChip disabled>Unavailable action</AssistChip>
      <AssistChip elevated disabled>
        Unavailable elevated
      </AssistChip>
    </div>
  ),
});

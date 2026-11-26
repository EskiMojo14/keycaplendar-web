import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ExternalLinkSuggestionChip, InternalLinkSuggestionChip, SuggestionChip } from "./index";

import "./stories.css";

const meta = preview.meta({
  title: "Components/Chip/Suggestion",
  component: SuggestionChip,
  args: { children: "Sounds good" },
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
          "MD3 suggestion chips present a suggested response or next step. They support a leading icon and optional elevation, without selection, avatars, menu indicators or removal. Use the external/internal link versions when the suggestion navigates.",
      },
    },
  },
});

export const Playground = meta.story({});

export const WithIcon = meta.story({
  args: { children: "Show nearby places", icon: <MdSymbol>near_me</MdSymbol> },
});

export const Elevated = meta.story({
  args: { children: "Try another route", elevated: true },
});

export const Links = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => (
    <div className="chip-story-set">
      <ExternalLinkSuggestionChip href="https://example.com" disabled={disabled}>
        Related guide
      </ExternalLinkSuggestionChip>
      <InternalLinkSuggestionChip to="/{-$tab}" hash="suggested" disabled={disabled}>
        Explore suggestions
      </InternalLinkSuggestionChip>
    </div>
  ),
});

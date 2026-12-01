import { materialShape } from "@kyralabs/m3e-shapes";
import { fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { EmptyState } from "./index";

const meta = preview.meta({
  title: "Components/Empty state",
  component: EmptyState,
  args: {
    supporting: "Get ready for the holidays by adding items to your wishlist",
    action: (
      <Button color="outlined" onClick={fn()}>
        Get started
      </Button>
    ),
    headingLevel: 2,
  },
  argTypes: {
    icon: { control: false },
    backdrop: { control: false },
    backdropColor: {
      control: "select",
      if: { arg: "backdrop", truthy: true },
      options: [
        "primary",
        "secondary",
        "tertiary",
        "error",
        "primary-container",
        "secondary-container",
        "tertiary-container",
        "error-container",
        "primary-fixed",
        "secondary-fixed",
        "tertiary-fixed",
        "primary-fixed-dim",
        "secondary-fixed-dim",
        "tertiary-fixed-dim",
      ],
    },
    title: { control: "text" },
    supporting: { control: "text" },
    action: { control: false },
    headingLevel: { control: "select", options: [1, 2, 3, 4, 5, 6] },
  },
  parameters: {
    docs: {
      description: {
        component:
          "A centered, surface-independent empty state with required icon and title slots, plus optional supporting and action slots. Uses a 48px decorative icon, title-large/body-medium typography with matching tracking, 32px between the heading group and details, and 16px before the action. The title is an h2 by default; set headingLevel to match the surrounding document. Pass inline content to title, non-interactive artwork to icon, and existing buttons or links to action. No automatic focus movement, live announcements, or entrance animation.",
      },
    },
  },
});

export const Wishlist = meta.story({
  args: {
    icon: <MdSymbol>redeem</MdSymbol>,
    title: "Wishlist is empty",
  },
});

export const WithBackdrop = Wishlist.extend({
  args: { backdrop: materialShape("Puffy"), backdropColor: "secondary-fixed" },
});

export const NoKeysetsFound = meta.story({
  args: {
    icon: <img src="/empty.svg" alt="" />,
    title: "No keysets found",
    supporting: "Try a different search or adjust your filters.",
    action: undefined,
    style: { "--empty-state-icon-size": 176 },
  },
  argTypes: {
    style: { table: { disable: true } },
  },
});

export const Offline = meta.story({
  args: {
    icon: <MdSymbol>cloud_off</MdSymbol>,
    title: "Offline",
    supporting: "Your emails, chats, and drafts aren't available",
    action: (
      <Button color="outlined" onClick={fn()}>
        Go to inbox
      </Button>
    ),
  },
});

export const IconAndTitle = Wishlist.extend({
  args: { supporting: undefined, action: undefined },
});

export const WithoutAction = Wishlist.extend({
  args: { action: undefined },
});

export const WithoutSupporting = Wishlist.extend({
  args: { supporting: undefined },
});

export const LongContent = meta.story({
  args: {
    icon: <MdSymbol>search_off</MdSymbol>,
    title: "We couldn't find any keycap sets matching your filters",
    supporting:
      "Try a different search or remove some filters to discover more sets. Your saved preferences will still be here when you return.",
    action: (
      <Button color="outlined" onClick={fn()}>
        Clear filters
      </Button>
    ),
  },
});

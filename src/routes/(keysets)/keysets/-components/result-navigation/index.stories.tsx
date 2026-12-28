import type { KeysetGridEntry } from "#/routes/(keysets)/-components/keyset-group";
import type { Keyset } from "#/shared/lib/keysets";
import preview from "#storybook/preview";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";

import { ResultNavigation } from ".";
import type { ResultDirection, ResultLink } from "./link-options";

import "./index.css";

function link(direction: ResultDirection, keyset: Keyset): ResultLink {
  const entry: KeysetGridEntry = { keyset, group: undefined, groupCount: 3 };
  return {
    direction,
    entry,
    resultsKey: [
      "explore",
      null,
      { sort: { sortBy: "name", sortDir: "asc" }, groupBy: "none" },
      24,
    ],
    locationKey: undefined,
  };
}

const meta = preview.meta({
  title: "Features/Keyset/Result Navigation",
  component: ResultNavigation,
  args: { previous: link("previous", katLich), next: link("next", wsMizu) },
  argTypes: { previous: { control: false }, next: { control: false } },
  parameters: { a11y: { test: "error" }, layout: "padded" },
});

export const Default = meta.story({});

export const FirstResult = meta.story({ args: { previous: undefined } });

export const LastResult = meta.story({ args: { next: undefined } });

export const LongNames = meta.story({
  args: {
    previous: link("previous", { ...katLich, colorway: "Extraordinarily Long Colourway Name" }),
    next: link("next", {
      ...wsMizu,
      colorway: "Another Remarkably Long Colourway",
      revision: "R2",
    }),
  },
  globals: { viewport: { value: "mobile1" } },
});

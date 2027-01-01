import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { keysetDetailTransitionSourceChanged } from "#/shared/store/ui";
import preview from "#storybook/preview";
import { testAccount } from "#test/common/fixtures/account";
import katLichSquare from "#test/common/fixtures/kat-lich-square.png?url";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuSquare from "#test/common/fixtures/ws-mizu-square.jpg?url";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetGrid } from ".";

import "#/routes/(keysets)/-components/keyset-results/index.css";

const lichResult = { ...katLich, thumbnail: katLichThumbnail, square_thumbnail: katLichSquare };
const mizuResult = { ...wsMizu, thumbnail: wsMizuThumbnail, square_thumbnail: wsMizuSquare };
const keysets = [lichResult, mizuResult];

const meta = preview.meta({
  title: "Features/Keyset/Grid",
  component: KeysetGrid,
  args: { keysets, suspendPalette: true },
  parameters: {
    controls: { include: ["groupBy", "designerOrder"] },
    tanstack: { router: { context: { account: null } } },
  },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      const [queryClient] = useState(makeQueryClient);
      return (
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <div style={{ inlineSize: "min(960px, calc(100vw - 32px))" }}>
              <Story />
            </div>
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
});

export const Ungrouped = meta.story({});

export const GroupedByProfile = meta.story({
  args: { groupBy: "profile" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT (1)", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS (1)", level: 2 })).toBeVisible();
    await waitFor(() =>
      expect(canvas.getByRole("heading", { name: "KAT Lich", level: 3 })).toBeVisible(),
    );
  },
});

export const GroupedByMonth = meta.story({
  args: { groupBy: "gb_launch" },
});

export const InterleavedGroups = meta.story({
  args: {
    groupBy: "gb_launch",
    keysets: [
      { ...lichResult, colorway: "Alpha", gb_launch: "2024-07-01" },
      { ...mizuResult, colorway: "Beta", gb_launch: "2020-01-01" },
      { ...lichResult, id: "gamma", colorway: "Gamma", gb_launch: "2024-07-18" },
      { ...mizuResult, id: "delta", colorway: "Delta", gb_launch: null },
    ],
  },
  play: async ({ canvas }) => {
    const headings = canvas.getAllByRole("heading");
    await expect(headings.map((heading) => heading.textContent)).toEqual([
      "July 2024 (2)",
      "KAT Alpha",
      "KAT Gamma",
      "January 2020 (1)",
      "WS Beta",
      "No date (1)",
      "WS Delta",
    ]);
  },
});

export const GroupedByDesigner = meta.story({
  args: {
    groupBy: "designer",
    keysets: [
      { ...lichResult, designers: ["Example designer", "Collaborator"] },
      { ...mizuResult, designers: ["Collaborator"] },
    ],
    renderSummary: (count) => <output>{count} matching sets</output>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("2 matching sets");
    const headings = canvas.getAllByRole("heading");
    await expect(headings.map((heading) => heading.textContent)).toEqual([
      "Example designer (1)",
      "KAT Lich",
      "Collaborator (2)",
      "KAT Lich",
      "WS Mizu",
    ]);
  },
});

export const SortedByDesigner = meta.story({
  args: {
    groupBy: "designer",
    designerOrder: "desc",
    keysets: [
      { ...mizuResult, designers: ["Zoe", "Alice"] },
      { ...lichResult, designers: ["Zoe"] },
    ],
  },
  play: async ({ canvas }) => {
    const headings = canvas.getAllByRole("heading");
    await expect(headings.map((heading) => heading.textContent)).toEqual([
      "Zoe (2)",
      "KAT Lich",
      "WS Mizu",
      "Alice (1)",
      "WS Mizu",
    ]);
  },
});

export const GroupedByVendor = meta.story({
  args: {
    groupBy: "vendor",
    keysets: [
      { ...lichResult, vendors: ["North Keys", "South Keys", "North Keys"] },
      { ...mizuResult, vendors: ["North Keys"] },
      { ...mizuResult, id: "unlisted", colorway: "Unlisted", vendors: [] },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "North Keys (2)",
      "KAT Lich",
      "WS Mizu",
      "South Keys (1)",
      "KAT Lich",
      "No vendor (1)",
      "WS Unlisted",
    ]);
  },
});

export const SelectedDesignerOccurrence = meta.story({
  args: {
    groupBy: "designer",
    keysets: [{ ...lichResult, designers: ["Example designer", "Collaborator"] }],
  },
  decorators: [
    (Story) => {
      const [store] = useState(() => {
        const selectedStore = makeStore();
        selectedStore.dispatch(
          keysetDetailTransitionSourceChanged({
            occurrence: JSON.stringify(["Collaborator", katLich.id]),
            locationKey: "storybook",
          }),
        );
        return selectedStore;
      });
      return (
        <Provider store={store}>
          <Story />
        </Provider>
      );
    },
  ],
});

export const ServerOrderedGroup = meta.story({
  args: {
    groupBy: "designer",
    keysets: [{ ...lichResult, designers: ["Alice", "Zoe"] }],
    orderedEntries: [
      { keyset: { ...lichResult, designers: ["Alice", "Zoe"] }, group: "Alice", groupCount: 1200 },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Alice (1,200)" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: /^Zoe \(/ })).not.toBeInTheDocument();
    await expect(canvas.getAllByRole("link", { name: "KAT Lich" })).toHaveLength(1);
    await waitFor(() => expect(canvas.getByText("Alice and Zoe")).toBeVisible());
  },
});

export const Editor = meta.story({
  parameters: {
    tanstack: {
      router: {
        context: {
          account: testAccount({
            id: "storybook-account",
            name: "Example editor",
            metadata: { avatar_color: "blue" },
            roles: ["editor"],
          }),
        },
      },
    },
  },
});

export const CompactEditor = Editor.extend({
  render: (args) => (
    <div style={{ inlineSize: "min(360px, 100%)" }}>
      <KeysetGrid {...args} />
    </div>
  ),
});

export const Compact = Ungrouped.extend({
  render: (args) => (
    <div style={{ inlineSize: "min(360px, 100%)" }}>
      <KeysetGrid {...args} />
    </div>
  ),
});

function ReorderingGrid() {
  const [reordered, setReordered] = useState(false);
  const longName = {
    ...mizuResult,
    colorway: "Mizu with a beautifully long colourway name",
    designers: ["Rensuya", "A designer with a longer name"],
  };
  const other = { ...lichResult, id: "other", colorway: "Other" };
  const last = { ...mizuResult, id: "last", colorway: "Last" };
  const results = reordered
    ? [lichResult, other, last, longName]
    : [lichResult, longName, other, last];

  return (
    <div style={{ inlineSize: "min(500px, 100%)" }}>
      <Button onClick={() => setReordered((value) => !value)}>Reorder keysets</Button>
      <KeysetGrid keysets={results} suspendPalette />
    </div>
  );
}

export const ReorderedWithDifferentHeights = meta.story({
  render: () => <ReorderingGrid />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Reorder keysets" }));
    await waitFor(async () => {
      await expect(
        canvas.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
      ).toEqual([
        "KAT Lich",
        "KAT Other",
        "WS Last",
        "WS Mizu with a beautifully long colourway name",
      ]);
    });
  },
});

const moreKeysets = ["Alpha", "Beta", "Gamma", "Delta"].map((colorway, index) => ({
  ...(index % 2 ? lichResult : mizuResult),
  id: colorway,
  colorway,
}));

function ChangingGrid() {
  const [count, setCount] = useState(2);
  const [swapped, setSwapped] = useState(false);
  const shown = moreKeysets.slice(0, count);
  const results = swapped ? [lichResult, ...shown.slice(1)] : shown;

  return (
    <>
      <Button onClick={() => setCount((value) => (value === 2 ? 4 : 2))}>
        {count === 2 ? "Show more" : "Show fewer"}
      </Button>
      <Button onClick={() => setSwapped((value) => !value)}>Swap first keyset</Button>
      <KeysetGrid keysets={results} suspendPalette />
    </>
  );
}

export const AddedAndRemoved = meta.story({
  render: () => <ChangingGrid />,
});

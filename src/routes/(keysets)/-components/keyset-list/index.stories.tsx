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
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetList } from ".";

import "#/routes/(keysets)/-components/keyset-results/index.css";

const lichResult = { ...katLich, thumbnail: katLichThumbnail, designers: ["Alice", "Zoe"] };
const keysets = [lichResult, { ...wsMizu, thumbnail: wsMizuThumbnail, designers: ["Zoe"] }];

const meta = preview.meta({
  title: "Features/Keyset/List",
  component: KeysetList,
  args: { keysets, suspendPalette: true },
  parameters: {
    layout: "fullscreen",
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
            <Story />
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
});

export const Ungrouped = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "WS Mizu" })).toBeVisible();
  },
});

export const WideList = meta.story({
  args: {
    keysets: Array.from({ length: 6 }, (_, index) => ({
      ...lichResult,
      id: `example-${index}`,
      colorway: `Colourway ${index + 1}`,
    })),
  },
});

export const WideListWithOddCount = meta.story({
  args: {
    keysets: Array.from({ length: 5 }, (_, index) => ({
      ...lichResult,
      id: `example-${index}`,
      colorway: `Colourway ${index + 1}`,
    })),
  },
});

const paginatedKeysets = Array.from({ length: 7 }, (_, index) => ({
  ...lichResult,
  id: `paginated-${index}`,
  colorway: `Colourway ${index + 1}`,
  designers: ["Alice"],
}));

function PaginatedList() {
  const [count, setCount] = useState(5);
  const loadedKeysets = paginatedKeysets.slice(0, count);
  const orderedEntries = loadedKeysets.map((keyset) => ({
    keyset,
    group: "Alice",
    groupCount: paginatedKeysets.length,
  }));
  return (
    <>
      <KeysetList
        keysets={loadedKeysets}
        orderedEntries={orderedEntries}
        groupBy="designer"
        suspendPalette
      />
      <Button onClick={() => setCount(count + 1)} disabled={count === paginatedKeysets.length}>
        Load more
      </Button>
    </>
  );
}

export const PaginatedGroup = meta.story({
  render: () => <PaginatedList />,
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole("link", { name: "KAT Colourway 1" });
    await expect(canvas.getByRole("list", { name: "Alice (7)" })).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(5);
    await userEvent.click(canvas.getByRole("button", { name: "Load more" }));
    await expect(canvas.getByRole("link", { name: "KAT Colourway 6" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Load more" }));
    await expect(canvas.getByRole("link", { name: "KAT Colourway 7" })).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Alice (7)" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "KAT Colourway 1" })).toBe(first);
    await expect(canvas.getByRole("button", { name: "Load more" })).toBeDisabled();
  },
});

export const GroupedByDesigner = meta.story({
  args: {
    groupBy: "designer",
    renderSummary: (count) => <output>{count} matching sets</output>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("2 matching sets");
    await expect(canvas.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "Alice (1)",
      "Zoe (2)",
    ]);
    await expect(canvas.getAllByRole("link", { name: "KAT Lich" })).toHaveLength(2);
    await expect(canvas.getByRole("list", { name: "Alice (1)" })).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Zoe (2)" })).toBeVisible();
    await expect(canvas.getAllByRole("list")).toHaveLength(2);
  },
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
    await expect(canvas.getByRole("list", { name: "Alice (1,200)" })).toBeVisible();
    await expect(canvas.queryByRole("list", { name: /^Zoe \(/ })).not.toBeInTheDocument();
    await expect(canvas.getAllByRole("link", { name: "KAT Lich" })).toHaveLength(1);
    await expect(canvas.getByText("Alice and Zoe")).toBeVisible();
  },
});

export const ServerOrderedVendor = meta.story({
  args: {
    groupBy: "vendor",
    keysets: [{ ...lichResult, vendors: ["North Keys", "South Keys"] }],
    orderedEntries: [
      {
        keyset: { ...lichResult, vendors: ["North Keys", "South Keys"] },
        group: "North Keys",
        groupCount: 20,
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "North Keys (20)" })).toBeVisible();
    await expect(canvas.queryByRole("list", { name: /^South Keys \(/ })).not.toBeInTheDocument();
    await expect(canvas.getAllByRole("link", { name: "KAT Lich" })).toHaveLength(1);
    await expect(canvas.getByText("Alice and Zoe")).toBeVisible();
  },
});

export const SelectedDesignerOccurrence = meta.story({
  args: { groupBy: "designer", keysets: [lichResult] },
  decorators: [
    (Story) => {
      const [store] = useState(() => {
        const selectedStore = makeStore();
        selectedStore.dispatch(
          keysetDetailTransitionSourceChanged({
            occurrence: JSON.stringify(["Zoe", katLich.id]),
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
  play: async ({ canvas }) => {
    const links = canvas.getAllByRole("link", { name: "KAT Lich" });
    const firstItem = links[0]?.closest("li");
    const selectedItem = links[1]?.closest("li");
    await expect(firstItem?.querySelector(".keyset-list-item__thumbnail")).toHaveStyle({
      "--keyset-detail-transition": "none",
    });
    await expect(selectedItem?.querySelector(".keyset-list-item__thumbnail")).not.toHaveStyle({
      "--keyset-detail-transition": "none",
    });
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
  play: async ({ canvas }) => {
    for (const [name, keyset] of [
      ["KAT Lich", katLich],
      ["WS Mizu", wsMizu],
    ] as const) {
      await expect(canvas.getByRole("link", { name: `Edit ${name}` })).toBeVisible();
      await expect(canvas.getByRole("link", { name: `Open page for ${name}` })).toHaveAttribute(
        "href",
        keyset.details,
      );
    }
  },
});

function ReorderedList() {
  const [reversed, setReversed] = useState(false);
  return (
    <>
      <Button onClick={() => setReversed(!reversed)}>Reverse order</Button>
      <KeysetList keysets={reversed ? keysets.toReversed() : keysets} suspendPalette />
    </>
  );
}

function FilteredList() {
  const [filtered, setFiltered] = useState(false);
  return (
    <>
      <Button onClick={() => setFiltered(!filtered)}>Toggle filter</Button>
      <KeysetList keysets={filtered ? [lichResult] : keysets} suspendPalette />
    </>
  );
}

export const Reordered = meta.story({
  render: () => <ReorderedList />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Reverse order" }));
    await waitFor(() =>
      expect(
        canvas
          .getAllByRole("link", { name: /^(KAT Lich|WS Mizu)$/ })
          .map((link) => link.textContent),
      ).toEqual(["WS Mizu", "KAT Lich"]),
    );
  },
});

export const Filtered = meta.story({
  render: () => <FilteredList />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Toggle filter" }));
    await waitFor(() =>
      expect(canvas.queryByRole("link", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Toggle filter" }));
    await expect(canvas.findByRole("link", { name: "WS Mizu" })).resolves.toBeVisible();
  },
});

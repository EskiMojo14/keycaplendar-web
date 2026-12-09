import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { makeStore } from "#/shared/store";
import { keysetDetailTransitionSourceChanged } from "#/shared/store/ui";
import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetList } from ".";

import "#/routes/(keysets)/search/-components/results/index.css";

const lichResult = { ...katLich, thumbnail: katLichThumbnail, designers: ["Alice", "Zoe"] };
const keysets = [lichResult, { ...wsMizu, thumbnail: wsMizuThumbnail, designers: ["Zoe"] }];

const meta = preview.meta({
  title: "Features/Keyset/List",
  component: KeysetList,
  args: { keysets },
  parameters: { controls: { include: ["groupBy", "designerOrder"] } },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <Story />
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
  parameters: { layout: "fullscreen" },
});

export const WideListWithOddCount = meta.story({
  args: {
    keysets: Array.from({ length: 5 }, (_, index) => ({
      ...lichResult,
      id: `example-${index}`,
      colorway: `Colourway ${index + 1}`,
    })),
  },
  parameters: { layout: "fullscreen" },
});

export const GroupedByDesigner = meta.story({
  args: {
    groupBy: "designer",
    renderSummary: (count) => <output>{count} matching sets</output>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("2 matching sets");
    await expect(canvas.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "Alice",
      "Zoe",
    ]);
    await expect(canvas.getAllByRole("link", { name: "KAT Lich" })).toHaveLength(2);
    await expect(canvas.getByRole("list", { name: "Alice" })).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Zoe" })).toBeVisible();
    await expect(canvas.getAllByRole("list")).toHaveLength(2);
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

const onAction = fn();

export const WithActions = meta.story({
  args: {
    renderActions: (keyset) => (
      <Button onClick={() => onAction(keyset.id)}>Favourite {keyset.colorway}</Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Favourite Lich" }));
    await expect(onAction).toHaveBeenCalledWith(katLich.id);
  },
});

function ReorderedList() {
  const [reversed, setReversed] = useState(false);
  return (
    <>
      <Button onClick={() => setReversed(!reversed)}>Reverse order</Button>
      <KeysetList keysets={reversed ? keysets.toReversed() : keysets} />
    </>
  );
}

function FilteredList() {
  const [filtered, setFiltered] = useState(false);
  return (
    <>
      <Button onClick={() => setFiltered(!filtered)}>Toggle filter</Button>
      <KeysetList keysets={filtered ? [lichResult] : keysets} />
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

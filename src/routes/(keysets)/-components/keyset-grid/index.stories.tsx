import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { makeStore } from "#/shared/store";
import { keysetDetailTransitionSourceChanged } from "#/shared/store/ui";
import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetGrid } from ".";

import "#/routes/(keysets)/search/-components/results/index.css";

const lichResult = { ...katLich, thumbnail: katLichThumbnail };
const mizuResult = { ...wsMizu, thumbnail: wsMizuThumbnail };
const keysets = [lichResult, mizuResult];

const meta = preview.meta({
  title: "Features/Keyset/Grid",
  component: KeysetGrid,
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
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS Mizu", level: 2 })).toBeVisible();
  },
});

export const GroupedByProfile = meta.story({
  args: { groupBy: "profile" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 3 })).toBeVisible();
  },
});

export const GroupedByMonth = meta.story({
  args: { groupBy: "gb_launch" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "January 2020", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "July 2024", level: 2 })).toBeVisible();
  },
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
      "July 2024",
      "KAT Alpha",
      "KAT Gamma",
      "January 2020",
      "WS Beta",
      "No date",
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
      "Example designer",
      "KAT Lich",
      "Collaborator",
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
      "Zoe",
      "KAT Lich",
      "WS Mizu",
      "Alice",
      "WS Mizu",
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

const addToFavourites = fn();

export const WithActions = meta.story({
  args: {
    renderActions: (keyset) => (
      <Button onClick={() => addToFavourites(keyset.id)}>
        Add {keyset.profile} {keyset.colorway} to favourites
      </Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add KAT Lich to favourites" }));
    await expect(addToFavourites).toHaveBeenCalledWith(katLich.id);
  },
});

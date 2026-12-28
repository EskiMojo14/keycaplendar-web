import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { CollectionsDialog } from ".";

import "#/routes/(keysets)/-components/collection-form/index.css";
import "./index.css";

const origin = "https://collections-dialog.storybook.test";
const collectionsEndpoint = `${origin}/rest/v1/collections`;
const itemsEndpoint = `${origin}/rest/v1/collection_keysets`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const keysetId = "example-keyset";
const collections = [
  {
    id: "desk",
    name: "Desk rotation",
    icon: "keyboard",
    share_token: null,
    collection_keysets: [{ keyset_id: keysetId }],
  },
  {
    id: "wish",
    name: "Wish list",
    icon: "redeem",
    share_token: "example-token",
    collection_keysets: [],
  },
];

const meta = preview.meta({
  title: "Features/Keyset/Collections dialog",
  component: CollectionsDialog,
  args: {
    open: true,
    onClose: fn(),
    supabase,
    accountId: "example-account",
    creator: { name: "Alex Morgan" },
    keysetId,
  },
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => {
      const [queryClient] = useState(makeQueryClient);
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <Story />
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
  beforeEach({ msw }) {
    msw.use(http.get(collectionsEndpoint, () => HttpResponse.json(collections)));
  },
});

export const Populated = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.findByRole("option", { name: /^Desk rotation/ })).resolves.toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(canvas.getByRole("option", { name: /^Wish list/ })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  },
});

export const NewCollection = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "New collection" }));
    await expect(canvas.findByRole("textbox", { name: "Name" })).resolves.toBeInTheDocument();
    // The form replaces the list rather than opening over it.
    await expect(document.querySelectorAll("dialog:modal")).toHaveLength(1);
    await expect(args.onClose).not.toHaveBeenCalled();
  },
});

export const NoCollections = meta.story({
  beforeEach({ msw }) {
    msw.use(http.get(collectionsEndpoint, () => HttpResponse.json([])));
  },
});

export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.get(collectionsEndpoint, async () => {
        await delay("infinite");
        return HttpResponse.json([]);
      }),
    );
  },
});

export const SaveError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(itemsEndpoint, () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 400 }),
      ),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const wishList = await canvas.findByRole("option", { name: /^Wish list/ });
    await userEvent.click(wishList);
    await waitFor(() =>
      expect(canvas.getByRole("alert")).toHaveTextContent("Could not add this set to Wish list"),
    );
    await waitFor(() => expect(wishList).toHaveAttribute("aria-selected", "false"));
  },
});

export const LoadError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.get(collectionsEndpoint, () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 400 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    const retry = await canvas.findByRole("button", { name: "Retry" }, { timeout: 10_000 });
    msw.use(http.get(collectionsEndpoint, () => HttpResponse.json(collections)));
    await userEvent.click(retry);
    await expect(canvas.findByRole("option", { name: /^Wish list/ })).resolves.toBeInTheDocument();
  },
});

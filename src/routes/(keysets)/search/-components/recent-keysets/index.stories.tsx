import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import * as copy from "#/routes/(keysets)/search/-copy";
import { SnackbarHost } from "#/shared/components/snackbar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import katLichSquare from "#test/common/fixtures/kat-lich-square.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuSquare from "#test/common/fixtures/ws-mizu-square.jpg?url";
import type { Database } from "#types/supabase";

import { RecentKeysets } from ".";

import "./index.css";

const endpoint = "https://recent.storybook.test/rest/v1/rpc/keyset_results";
const supabase = createClient<Database>("https://recent.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const lich = {
  ...katLich,
  square_thumbnail: katLichSquare,
  created_at: "2026-12-30T12:00:00Z",
  updated_at: "2026-12-30T12:00:00Z",
};
const mizu = {
  ...wsMizu,
  square_thumbnail: wsMizuSquare,
  created_at: "2026-12-28T12:00:00Z",
  updated_at: "2026-12-29T12:00:00Z",
};
const added = [
  lich,
  mizu,
  { ...lich, id: "long-name", colorway: "Lich with a beautifully long colourway name" },
  { ...mizu, id: "no-colour", colorway: "Without a seed colour", seed_color: null },
  { ...mizu, id: "green", colorway: "Moss", seed_color: "#4c662b" },
  { ...lich, id: "red", colorway: "Ember", seed_color: "#b3261e" },
];
const updated = [
  lich,
  { ...mizu, id: "updated-mizu", colorway: "Tide" },
  { ...lich, id: "updated-lich", colorway: "Crypt", seed_color: "#7d5700" },
];

const recentHandler = http.post(endpoint, async ({ request }) => {
  const body = await request.json();
  const byAdded =
    typeof body === "object" &&
    body !== null &&
    "p_sort_by" in body &&
    body.p_sort_by === "created_at";
  return HttpResponse.json(byAdded ? added : updated);
});

const meta = preview.meta({
  title: "Features/Search/Recent keysets",
  component: RecentKeysets,
  args: { supabase, accountId: null },
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => {
      const [queryClient] = useState(makeQueryClient);
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <Story />
            <SnackbarHost />
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
});

export const Default = meta.story({
  beforeEach({ msw }) {
    msw.use(recentHandler);
  },
});

const missingSquare = {
  ...lich,
  id: "missing-square",
  colorway: "Missing square",
  square_thumbnail: "/missing-square.png",
};
const missingImages = {
  ...mizu,
  id: "missing-images",
  colorway: "Missing images",
  square_thumbnail: "/missing-square.png",
  thumbnail: "/missing-image.png",
};

export const ImagesUnavailable = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json([missingSquare, missingImages])));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("img", {
        name: cardCopy.unavailableThumbnail(keysetNameCopy.name(missingImages)),
      }),
    ).resolves.toBeVisible();
    // The other set shows its 16:9 thumbnail instead.
    await waitFor(async () => {
      const image = canvas.getByRole<HTMLImageElement>("presentation");
      await expect(image.src).toBe(new URL(missingSquare.thumbnail, document.baseURI).href);
      await expect(image.naturalWidth).toBeGreaterThan(0);
    });
  },
});

export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => delay("infinite")));
  },
});

export const NoKeysets = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json([])));
  },
});

export const RetryAfterFailure = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json({ message: "Failed" }, { status: 400 })));
  },
  play: async ({ canvas, msw, userEvent }) => {
    const retry = await canvas.findByRole("button", { name: copy.recent.retry }, { timeout: 5000 });
    await expect(canvas.getByText(copy.emptyState.supporting)).toBeVisible();

    msw.use(recentHandler);
    await userEvent.click(retry);

    await expect(
      canvas.findByRole("heading", { name: copy.recent.titles.created_at }),
    ).resolves.toBeVisible();
    await expect(canvas.queryByText(copy.recent.error)).not.toBeInTheDocument();
  },
});

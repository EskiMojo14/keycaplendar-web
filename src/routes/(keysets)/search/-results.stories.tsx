import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState, type ComponentProps } from "react";
import { expect } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { makeQueryClient } from "#/shared/lib/query";
import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import type { Database } from "#types/supabase";

import { keysetSearchOptions, searchResultLimit } from "./-queries";
import { SearchResults } from "./-results";

import "./-results.css";

const endpoint = "https://search.storybook.test/rest/v1/rpc/search_keysets";
const supabase = createClient<Database>("https://search.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const lichResult = { ...katLich, thumbnail: katLichThumbnail, seed_color: "#6750a4" };
const mizuResult = { ...wsMizu, thumbnail: wsMizuThumbnail, seed_color: "#006a6a" };
const keysets = [lichResult, mizuResult];

type RefreshableResultsProps = ComponentProps<typeof SearchResults>;

function RefreshableResults(props: RefreshableResultsProps) {
  const queryClient = useQueryClient();
  const options = keysetSearchOptions(props.supabase, props.query, searchResultLimit);
  return (
    <>
      <Button onClick={() => void queryClient.invalidateQueries({ queryKey: options.queryKey })}>
        Refresh results
      </Button>
      <SearchResults {...props} />
    </>
  );
}

const meta = preview.meta({
  title: "Features/Search/Results",
  component: SearchResults,
  args: { query: "i", supabase },
  parameters: { layout: "fullscreen", controls: { include: ["query"] } },
  decorators: [
    (Story) => {
      const [queryClient] = useState(makeQueryClient);
      return (
        <QueryClientProvider client={queryClient}>
          <Story />
        </QueryClientProvider>
      );
    },
  ],
});

export const Default = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole("heading", { name: "KAT Lich" });
    await expect(heading).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS Mizu" })).toBeVisible();
    await expect(canvas.getByText("Top 2 matches")).toBeVisible();
  },
});

export const VariedContent = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () =>
        HttpResponse.json([
          lichResult,
          {
            ...mizuResult,
            colorway: "Mizu with a beautifully long colourway name",
            designers: ["Rensuya", "A designer with a longer name"],
          },
          {
            ...lichResult,
            id: "without-designer",
            designers: [],
          },
          {
            ...mizuResult,
            id: "without-period",
            gb_launch: null,
            gb_end: null,
          },
        ]),
      ),
    );
  },
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole("heading", {
      name: "WS Mizu with a beautifully long colourway name",
    });
    await expect(heading).toBeVisible();
    await expect(canvas.getByText("Top 4 matches")).toBeVisible();
  },
});

export const NoResults = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json([])));
  },
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole("heading", { name: "No keysets found" });
    await expect(heading).toBeVisible();
  },
});

export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async () => {
        await delay("infinite");
        return HttpResponse.json(keysets);
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar", { name: "Loading keysets…" })).toBeVisible();
    await expect(
      canvas.queryByRole("heading", { name: "No keysets found" }),
    ).not.toBeInTheDocument();
  },
});

export const ErrorState = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 503 })),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    const heading = await canvas.findByRole(
      "heading",
      { name: "Search results could not be loaded" },
      { timeout: 5000 },
    );
    await expect(heading).toBeVisible();
    await expect(
      canvas.queryByRole("heading", { name: "No keysets found" }),
    ).not.toBeInTheDocument();
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
    await userEvent.click(canvas.getByRole("button", { name: "Retry search" }));
    const result = await canvas.findByRole("heading", { name: "KAT Lich" });
    await expect(result).toBeVisible();
  },
});

export const Refreshing = meta.story({
  render: (args) => <RefreshableResults {...args} />,
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  play: async ({ canvas, userEvent, msw }) => {
    await canvas.findByRole("heading", { name: "KAT Lich" });
    msw.use(
      http.post(endpoint, async () => {
        await delay("infinite");
        return HttpResponse.json(keysets);
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Refresh results" }));
    const indicator = await canvas.findByRole("progressbar", { name: "Updating keysets…" });
    await expect(indicator).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
  },
});

export const RefreshError = meta.story({
  render: (args) => <RefreshableResults {...args} />,
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  play: async ({ canvas, userEvent, msw }) => {
    await canvas.findByRole("heading", { name: "KAT Lich" });
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 503 })),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Refresh results" }));
    const alert = await canvas.findByRole("alert", {}, { timeout: 5000 });
    await expect(alert).toHaveTextContent(
      "Search results could not be updated. Showing the last loaded results.",
    );
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS Mizu" })).toBeVisible();
  },
});

import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState, type ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import { keysetSearchOptions } from "#/routes/(keysets)/search/-queries";
import { Button } from "#/shared/components/buttons/button";
import { ViewContext } from "#/shared/components/prefs/context";
import { SnackbarHost } from "#/shared/components/snackbar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import type { Database } from "#types/supabase";

import { SearchResults } from ".";

import "#/routes/(keysets)/-components/keyset-results/index.css";

const endpoint = "https://search.storybook.test/rest/v1/rpc/keyset_results";
const supabase = createClient<Database>("https://search.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const lichResult = { ...katLich, thumbnail: katLichThumbnail, group_count: 1 };
const mizuResult = { ...wsMizu, thumbnail: wsMizuThumbnail, group_count: 1 };
const keysets = [lichResult, mizuResult];
const signedInParameters = {
  tanstack: {
    router: {
      context: {
        account: {
          id: "example-account",
          name: "Example user",
          metadata: { avatar_color: null },
          roles: new Set(),
        },
      },
    },
  },
};
const variedKeysets = [
  lichResult,
  {
    ...mizuResult,
    colorway: "Mizu with a beautifully long colourway name",
    designers: ["Rensuya", "A designer with a longer name"],
  },
  { ...lichResult, id: "another-designer", designers: ["Collaborator"] },
  { ...mizuResult, id: "without-period", gb_launch: null, gb_end: null },
];

type RefreshableResultsProps = ComponentProps<typeof SearchResults>;

function RefreshableResults(props: RefreshableResultsProps) {
  const queryClient = useQueryClient();
  const options = keysetSearchOptions({
    supabase: props.supabase,
    accountId: props.accountId,
    searchTerm: props.query,
    sort: props.sort,
    groupBy: props.groupBy,
  });
  return (
    <>
      <Button onClick={() => void queryClient.invalidateQueries({ queryKey: options.queryKey })}>
        Refresh results
      </Button>
      <SearchResults {...props} />
    </>
  );
}

function SearchJourneyResults(props: RefreshableResultsProps) {
  const [query, setQuery] = useState("");
  return (
    <>
      <Button onClick={() => setQuery("hi")}>Show results</Button>
      <Button onClick={() => setQuery("hid")}>Change query</Button>
      <Button onClick={() => setQuery("")}>Clear search</Button>
      <SearchResults {...props} query={query} />
    </>
  );
}

const meta = preview.meta({
  title: "Features/Search/Results",
  component: SearchResults,
  args: {
    query: "i",
    supabase,
    accountId: null,
    sort: { sortBy: "relevance", sortDir: "asc" },
    groupBy: "none",
  },
  parameters: {
    layout: "fullscreen",
    controls: { include: ["query"] },
    tanstack: { router: { context: { account: null } } },
  },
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
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole("heading", { name: "KAT Lich" });
    await expect(heading).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS Mizu" })).toBeVisible();
    await expect(canvas.getByText("Top 2 matches")).toBeVisible();
  },
});

export const SearchJourney = meta.story({
  render: (args) => <SearchJourneyResults {...args} />,
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async ({ request }) => {
        const body = await request.json();
        const narrowed =
          typeof body === "object" && body !== null && "p_query" in body && body.p_query === "hid";
        return HttpResponse.json(narrowed ? [mizuResult] : keysets);
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole("heading", { name: "Looking for a particular keyset?" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Show results" }));
    await expect(canvas.findByText("Top 2 matches")).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Change query" }));
    await expect(canvas.findByText("Top 1 match")).resolves.toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Clear search" }));
    await expect(
      canvas.getByRole("heading", { name: "Looking for a particular keyset?" }),
    ).toBeVisible();
  },
});

const paginatedKeysets = Array.from({ length: 25 }, (_, index) => ({
  ...lichResult,
  id: `search-page-${index}`,
  colorway: `Colourway ${index + 1}`,
  group_count: 25,
}));

export const Paginated = meta.story({
  args: { groupBy: "profile" },
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
        return HttpResponse.json(paginatedKeysets.slice(offset, offset + 25));
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const first = await canvas.findByRole("link", { name: "KAT Colourway 1" });
    await expect(canvas.getByRole("heading", { name: "KAT (25)" })).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "KAT Colourway 25" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Load more sets" }));
    await expect(canvas.findByRole("link", { name: "KAT Colourway 25" })).resolves.toBeVisible();
    await expect(canvas.getByRole("link", { name: "KAT Colourway 1" })).toBe(first);
    await expect(canvas.getByRole("heading", { name: "KAT (25)" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Load more sets" })).not.toBeInTheDocument();
  },
});

export const ListPreference = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  decorators: [
    (Story) => {
      const [view, setView] = useState<"card" | "list">("card");
      return (
        <ViewContext value={{ view, setView }}>
          <Button onClick={() => setView("list")}>Use list view</Button>
          <Story />
        </ViewContext>
      );
    },
  ],
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Use list view" }));
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument();
  },
});

export const GroupedByProfile = meta.story({
  args: { sort: { sortBy: "name", sortDir: "asc" }, groupBy: "profile" },
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "KAT (1)", level: 2 }),
    ).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS (1)", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 3 })).toBeVisible();
  },
});

export const SortedByDesigner = meta.story({
  args: { sort: { sortBy: "designer", sortDir: "desc" }, groupBy: "designer" },
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () =>
        HttpResponse.json([
          { ...mizuResult, designers: ["Zoe", "Alice"], group_value: "Zoe", group_count: 2 },
          { ...lichResult, designers: ["Zoe"], group_value: "Zoe", group_count: 2 },
          { ...mizuResult, designers: ["Zoe", "Alice"], group_value: "Alice" },
        ]),
      ),
    );
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("heading", { name: "Zoe (2)", level: 2 });
    const headings = canvas.getAllByRole("heading", { level: 2 });
    await expect(headings.map((heading) => heading.textContent)).toEqual(["Zoe (2)", "Alice (1)"]);
    await expect(canvas.getByText(/Sorted by Designer, Z-A/)).toBeInTheDocument();
  },
});

export const MonthGroupingWithNameSort = meta.story({
  args: { sort: { sortBy: "name", sortDir: "asc" }, groupBy: "gb_launch" },
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "January 2020 (1)", level: 2 }),
    ).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name: "July 2024 (1)", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 3 })).toBeVisible();
  },
});

export const VariedContent = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(variedKeysets)));
  },
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole("heading", {
      name: "WS Mizu with a beautifully long colourway name",
    });
    await expect(heading).toBeVisible();
    await expect(canvas.getByText("Top 4 matches")).toBeVisible();
  },
});

export const SignedInVariedContent = meta.story({
  parameters: signedInParameters,
  args: { accountId: "example-account" },
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(variedKeysets)));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("link", { name: "WS Mizu with a beautifully long colourway name" }),
    ).resolves.toBeVisible();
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
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
  },
});

export const Reordered = meta.story({
  render: (args) => <RefreshableResults {...args} />,
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json(keysets)));
  },
  play: async ({ canvas, userEvent, msw }) => {
    const lich = await canvas.findByRole("link", { name: "KAT Lich" });
    msw.use(http.post(endpoint, () => HttpResponse.json([mizuResult, lichResult])));
    await userEvent.click(canvas.getByRole("button", { name: "Refresh results" }));
    await waitFor(async () => {
      const headings = canvas.getAllByRole("heading", { level: 2 });
      await expect(headings.map((heading) => heading.textContent)).toEqual(["WS Mizu", "KAT Lich"]);
    });
    // Reordering moves the existing result rather than replacing it.
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toBe(lich);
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
    await waitFor(
      () =>
        expect(
          canvas.getByText("Search results could not be updated. Showing the last loaded results."),
        ).toBeVisible(),
      { timeout: 5000 },
    );
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS Mizu" })).toBeVisible();
  },
});

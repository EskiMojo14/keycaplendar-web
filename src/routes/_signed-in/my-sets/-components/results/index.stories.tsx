import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState, useTransition, type ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import { savedSetsOptions } from "#/routes/_signed-in/my-sets/-queries";
import { Button } from "#/shared/components/buttons/button";
import { ViewContext } from "#/shared/components/prefs/context";
import { SnackbarHost } from "#/shared/components/snackbar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import { createDisposablePromise } from "#test/common/disposable-promise";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import type { Database } from "#types/supabase";

import { MySetsResults } from ".";

import "#/routes/(keysets)/-components/keyset-results/index.css";

const endpoint = "https://my-sets.storybook.test/rest/v1/rpc/keyset_results";
interface SortRequest {
  p_sort_dir: string;
}
const supabase = createClient<Database>("https://my-sets.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const keysets = [
  { ...katLich, thumbnail: katLichThumbnail, group_count: 1 },
  { ...wsMizu, thumbnail: wsMizuThumbnail, group_count: 1 },
];
type ResultRow = (typeof keysets)[number] & { group_value?: string };
function resultsResponse(rows: Array<ResultRow>) {
  return HttpResponse.json(rows);
}

function RefreshableResults(props: ComponentProps<typeof MySetsResults>) {
  const queryClient = useQueryClient();
  const options = savedSetsOptions({
    supabase: props.supabase,
    accountId: props.accountId,
    category: props.tab,
    sort: props.sort,
    groupBy: props.groupBy,
  });
  return (
    <>
      <Button onClick={() => void queryClient.invalidateQueries({ queryKey: options.queryKey })}>
        Refresh results
      </Button>
      <MySetsResults {...props} />
    </>
  );
}

function SortableResults(props: ComponentProps<typeof MySetsResults>) {
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [, startTransition] = useTransition();
  return (
    <>
      <Button onClick={() => startTransition(() => setSortDir(sortDir === "asc" ? "desc" : "asc"))}>
        Reverse order
      </Button>
      <MySetsResults {...props} sort={{ sortBy: "name", sortDir }} />
    </>
  );
}

const meta = preview.meta({
  title: "Features/My Sets/Results",
  component: MySetsResults,
  args: {
    tab: "favorites",
    accountId: "example-account",
    supabase,
    sort: { sortBy: "name", sortDir: "asc" },
    groupBy: "profile",
  },
  parameters: {
    layout: "fullscreen",
    controls: { include: ["tab"] },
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
  },
  beforeEach({ msw }) {
    msw.use(
      http.get("https://my-sets.storybook.test/rest/v1/user_keysets", () => HttpResponse.json([])),
    );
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

export const Populated = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => resultsResponse(keysets)));
  },
  play: async ({ canvas }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS Mizu" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT (1)", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS (1)", level: 2 })).toBeVisible();
  },
});

export const ListPreference = meta.story({
  decorators: [
    (Story) => (
      <ViewContext value={{ view: "list", setView: () => {} }}>
        <Story />
      </ViewContext>
    ),
  ],
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () => resultsResponse(keysets)),
      http.get("https://my-sets.storybook.test/rest/v1/user_keysets", () =>
        HttpResponse.json([{ keyset_id: katLich.id }]),
      ),
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.findByRole("link", { name: "KAT Lich" })).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT (1)", level: 2 })).toBeVisible();
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Favourite KAT Lich" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    await expect(canvas.getByRole("button", { name: "Favourite WS Mizu" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  },
});

const paginatedKeysets = Array.from({ length: 49 }, (_, index) => ({
  ...keysets[0],
  id: `saved-page-${index}`,
  colorway: `Colourway ${index + 1}`,
  group_count: 49,
}));

export const PaginatedList = meta.story({
  decorators: [
    (Story) => (
      <ViewContext value={{ view: "list", setView: () => {} }}>
        <Story />
      </ViewContext>
    ),
  ],
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
        return HttpResponse.json(paginatedKeysets.slice(offset, offset + 49));
      }),
      http.get("https://my-sets.storybook.test/rest/v1/user_keysets", () =>
        HttpResponse.json([{ keyset_id: "saved-page-0" }]),
      ),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    const first = await canvas.findByRole("link", { name: "KAT Colourway 1" });
    await expect(canvas.getByRole("heading", { name: "KAT (49)" })).toBeVisible();
    const firstFavourite = canvas.getByRole("button", { name: "Favourite KAT Colourway 1" });
    await waitFor(() => expect(firstFavourite).toHaveAttribute("aria-disabled", "false"));
    using gate = createDisposablePromise();
    const requestedIds: Array<string | null> = [];
    msw.use(
      http.get("https://my-sets.storybook.test/rest/v1/user_keysets", async ({ request }) => {
        requestedIds.push(new URL(request.url).searchParams.get("keyset_id"));
        await gate.promise;
        return HttpResponse.json({ message: "Unavailable" }, { status: 400 });
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Load more sets" }));
    await expect(canvas.findByRole("link", { name: "KAT Colourway 49" })).resolves.toBeVisible();
    await expect(canvas.getByRole("link", { name: "KAT Colourway 1" })).toBe(first);
    await expect(firstFavourite).toHaveAttribute("aria-disabled", "false");
    const nextFavourite = canvas.getByRole("button", { name: "Favourite KAT Colourway 49" });
    await expect(nextFavourite).toHaveAttribute("aria-disabled", "true");
    gate.resolve();
    await waitFor(() => expect(canvas.getByText("Favourites could not be loaded.")).toBeVisible(), {
      timeout: 5000,
    });
    await expect(firstFavourite).toHaveAttribute("aria-pressed", "true");
    await expect(firstFavourite).toHaveAttribute("aria-disabled", "false");
    await expect(canvas.getByRole("link", { name: "KAT Colourway 1" })).toBe(first);
    await expect(requestedIds).toEqual(["in.(saved-page-48)", "in.(saved-page-48)"]);
    msw.use(
      http.get("https://my-sets.storybook.test/rest/v1/user_keysets", () =>
        HttpResponse.json([{ keyset_id: "saved-page-48" }]),
      ),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Retry favourites" }));
    await waitFor(() => expect(nextFavourite).toHaveAttribute("aria-pressed", "true"));
    await expect(firstFavourite).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(canvas.queryByText("Favourites could not be loaded.")).not.toBeInTheDocument(),
    );
  },
});

export const ListFavouritesUnavailable = meta.story({
  decorators: [
    (Story) => (
      <ViewContext value={{ view: "list", setView: () => {} }}>
        <Story />
      </ViewContext>
    ),
  ],
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () => resultsResponse(keysets)),
      http.get("https://my-sets.storybook.test/rest/v1/user_keysets", () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 500 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    await expect(canvas.findByRole("link", { name: "KAT Lich" })).resolves.toBeVisible();
    await waitFor(() => expect(canvas.getByText("Favourites could not be loaded.")).toBeVisible(), {
      timeout: 5000,
    });
    const favourite = canvas.getByRole("button", { name: "Favourite KAT Lich" });
    await expect(favourite).toHaveAttribute("aria-disabled", "true");
    msw.use(
      http.get("https://my-sets.storybook.test/rest/v1/user_keysets", () =>
        HttpResponse.json([{ keyset_id: katLich.id }]),
      ),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Retry favourites" }));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Favourite KAT Lich" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
  },
});

export const GroupedByMonth = meta.story({
  args: { sort: { sortBy: "gb_launch", sortDir: "asc" }, groupBy: "gb_launch" },
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => resultsResponse(keysets)));
  },
  play: async ({ canvas }) => {
    await expect(canvas.findByRole("heading", { name: "January 2020 (1)" })).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name: "July 2024 (1)" })).toBeVisible();
  },
});

export const SortedByDesigner = meta.story({
  args: { sort: { sortBy: "designer", sortDir: "asc" }, groupBy: "designer" },
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () =>
        resultsResponse([
          {
            ...katLich,
            thumbnail: katLichThumbnail,
            designers: ["Zoe", "Alice"],
            group_value: "Alice",
            group_count: 1,
          },
          {
            ...katLich,
            thumbnail: katLichThumbnail,
            designers: ["Zoe", "Alice"],
            group_value: "Zoe",
            group_count: 2,
          },
          {
            ...wsMizu,
            thumbnail: wsMizuThumbnail,
            designers: ["Zoe"],
            group_value: "Zoe",
            group_count: 2,
          },
        ]),
      ),
    );
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("heading", { name: "Alice (1)", level: 2 });
    const headings = canvas.getAllByRole("heading", { level: 2 });
    await expect(headings.map((heading) => heading.textContent)).toEqual(["Alice (1)", "Zoe (2)"]);
    await expect(canvas.getByText(/Designer, A-Z/)).toBeInTheDocument();
  },
});

export const MonthGroupingWithNameSort = GroupedByMonth.extend({
  args: { sort: { sortBy: "name", sortDir: "asc" }, groupBy: "gb_launch" },
});

export const Empty = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => resultsResponse([])));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "No favourite sets yet" }),
    ).resolves.toBeVisible();
  },
});

export const Reordered = meta.story({
  render: (args) => <SortableResults {...args} />,
  beforeEach({ msw }) {
    msw.use(
      http.post<never, SortRequest>(endpoint, async ({ request }) => {
        const { p_sort_dir } = await request.json();
        return resultsResponse(p_sort_dir === "desc" ? keysets.toReversed() : keysets);
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("heading", { name: "KAT Lich" });
    const reverse = canvas.getByRole("button", { name: "Reverse order" });
    await userEvent.click(reverse);
    await waitFor(async () => {
      const headings = canvas.getAllByRole("heading", { level: 3 });
      await expect(headings.map((heading) => heading.textContent)).toEqual(["WS Mizu", "KAT Lich"]);
    });
    await expect(reverse).toHaveFocus();
  },
});

export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async () => {
        await delay("infinite");
        return resultsResponse(keysets);
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar", { name: "Loading saved sets…" })).toBeVisible();
  },
});

export const ErrorState = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 400 })),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    await expect(
      canvas.findByRole("heading", { name: "Saved sets could not be loaded" }, { timeout: 5000 }),
    ).resolves.toBeVisible();
    msw.use(http.post(endpoint, () => resultsResponse(keysets)));
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
  },
});

export const EmptyRefreshError = meta.story({
  render: (args) => <RefreshableResults {...args} />,
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => resultsResponse([])));
  },
  play: async ({ canvas, userEvent, msw }) => {
    await expect(
      canvas.findByRole("heading", { name: "No favourite sets yet" }),
    ).resolves.toBeVisible();
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 400 })),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Refresh results" }));
    await waitFor(
      () =>
        expect(
          canvas.getByText("Saved sets could not be updated. Showing the last loaded sets."),
        ).toBeVisible(),
      { timeout: 5000 },
    );
    await expect(canvas.getByRole("heading", { name: "No favourite sets yet" })).toBeVisible();
    msw.use(http.post(endpoint, () => resultsResponse(keysets)));
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
  },
});

export const Refreshing = meta.story({
  render: (args) => <RefreshableResults {...args} />,
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => resultsResponse(keysets)));
  },
  play: async ({ canvas, userEvent, msw }) => {
    await canvas.findByRole("heading", { name: "KAT Lich" });
    msw.use(
      http.post(endpoint, async () => {
        await delay("infinite");
        return resultsResponse(keysets);
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Refresh results" }));
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(
      canvas.queryByRole("progressbar", { name: "Loading saved sets…" }),
    ).not.toBeInTheDocument();
  },
});

export const RefreshError = meta.story({
  render: (args) => <RefreshableResults {...args} />,
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => resultsResponse(keysets)));
  },
  play: async ({ canvas, userEvent, msw }) => {
    await canvas.findByRole("heading", { name: "KAT Lich" });
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 400 })),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Refresh results" }));
    await waitFor(
      () =>
        expect(
          canvas.getByText("Saved sets could not be updated. Showing the last loaded sets."),
        ).toBeVisible(),
      { timeout: 5000 },
    );
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    msw.use(http.post(endpoint, () => resultsResponse(keysets.slice(1))));
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument(),
    );
  },
});

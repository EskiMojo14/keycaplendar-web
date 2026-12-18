import { http, HttpResponse } from "msw";
import { network } from "virtual:msw";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { getRouter } from "#/router";
import { useFavourites } from "#/routes/(keysets)/-components/favourite-action/use-favourites";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import type { KeysetResultPage } from "#/routes/(keysets)/-result-queries";
import { addUserKeyset, removeUserKeyset } from "#/shared/lib/user-keysets";
import { mockServerFn } from "#test/browser/msw";
import { createRouteContextWrapper } from "#test/browser/route-context";
import { testAccount } from "#test/common/fixtures/account";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import type { AppSupabaseClient } from "#types/supabase";

import { KeysetGrid } from ".";

import "#/routes/(keysets)/-components/keyset-results/index.css";

const keysets = [
  { ...katLich, thumbnail: katLichThumbnail },
  { ...wsMizu, thumbnail: wsMizuThumbnail },
];
const pages: Array<KeysetResultPage> = [
  {
    entries: keysets.map((keyset) => ({ keyset, group: undefined, groupCount: 1 })),
    next: undefined,
  },
];

interface FavouriteResultsProps {
  Results: typeof KeysetGrid;
  supabase: AppSupabaseClient;
}

function FavouriteResults({ Results, supabase }: FavouriteResultsProps) {
  const favourites = useFavourites(supabase, "test-account", pages);
  return <Results keysets={keysets} favourites={favourites} />;
}

test.each([
  { view: "card", Results: KeysetGrid },
  { view: "list", Results: KeysetList },
])("signed-in users can favourite and unfavourite every $view result", async ({ Results }) => {
  let selected: Array<string> = [];
  network.use(
    http.get("*/rest/v1/user_keysets", () =>
      HttpResponse.json(selected.map((keyset_id) => ({ keyset_id }))),
    ),
    mockServerFn(addUserKeyset, ({ keysetId, category }) => {
      expect(category).toBe("favorites");
      selected.push(keysetId);
    }),
    mockServerFn(removeUserKeyset, ({ keysetId, category }) => {
      expect(category).toBe("favorites");
      selected = selected.filter((id) => id !== keysetId);
    }),
  );
  const { Wrapper } = await createRouteContextWrapper(
    testAccount({ id: "test-account", name: "Example user", metadata: { avatar_color: "blue" } }),
  );
  const router = getRouter();
  await page.renderWithProviders(
    <FavouriteResults Results={Results} supabase={router.options.context.supabase} />,
    { router, wrapper: Wrapper },
  );
  const favourite = page.getByRole("button", { name: "Favourite KAT Lich", exact: true });
  await expect.element(favourite).toHaveAttribute("aria-disabled", "false");
  await expect.element(page.getByRole("button", { name: "Favourite WS Mizu" })).toBeVisible();
  await expect.element(page.getByRole("link", { name: /^Edit / })).not.toBeInTheDocument();
  await favourite.click();
  await expect.element(favourite).toHaveAttribute("aria-pressed", "true");
  await expect.element(favourite).toHaveAttribute("aria-disabled", "false");
  expect(selected).toEqual([katLich.id]);
  await favourite.click();
  await expect.element(favourite).toHaveAttribute("aria-pressed", "false");
  await expect.element(favourite).toHaveAttribute("aria-disabled", "false");
  expect(selected).toEqual([]);
});

test.each([
  { view: "card", Results: KeysetGrid, role: "editor" as const },
  { view: "card", Results: KeysetGrid, role: "admin" as const },
  { view: "list", Results: KeysetList, role: "editor" as const },
  { view: "list", Results: KeysetList, role: "admin" as const },
])("$role accounts have named edit links for every $view result", async ({ Results, role }) => {
  const { Wrapper } = await createRouteContextWrapper(
    testAccount({
      id: "test-account",
      name: "Example editor",
      metadata: { avatar_color: "blue" },
      roles: [role],
    }),
  );
  await page.renderWithProviders(
    <Results keysets={keysets} favourites={new Map(keysets.map(({ id }) => [id, false]))} />,
    { wrapper: Wrapper },
  );
  await expect
    .element(page.getByRole("link", { name: "Edit KAT Lich" }))
    .toHaveAttribute("href", `/manage/keysets/edit/${katLich.id}`);
  await expect
    .element(page.getByRole("link", { name: "Edit WS Mizu" }))
    .toHaveAttribute("href", `/manage/keysets/edit/${wsMizu.id}`);
  await expect.element(page.getByRole("button", { name: "Favourite KAT Lich" })).toBeVisible();
});

test("signed-out users can open a card from its bottom edge", async () => {
  const first = { ...katLich, thumbnail: katLichThumbnail };
  const next = { ...wsMizu, thumbnail: wsMizuThumbnail };
  const { Wrapper, history } = await createRouteContextWrapper();
  await page.renderWithProviders(<KeysetGrid keysets={[first, next]} />, {
    wrapper: Wrapper,
  });
  const card = page.getByRole("article", { name: "WS Mizu" });
  const { width, height } = card.element().getBoundingClientRect();
  await card.click({ position: { x: width / 2, y: height - 4 } });
  await expect.poll(() => history.location.pathname).toBe(`/keysets/${next.id}/WS%20Mizu`);
});

test.each([
  { view: "card", Results: KeysetGrid },
  { view: "list", Results: KeysetList },
])("appending $view results preserves existing items without snapshotting", async ({ Results }) => {
  const first = { ...katLich, thumbnail: katLichThumbnail };
  const next = { ...wsMizu, thumbnail: wsMizuThumbnail };
  using transitions = vi.spyOn(Element.prototype, "startViewTransition");
  const { Wrapper } = await createRouteContextWrapper();
  const { rerender } = await page.renderWithProviders(<Results keysets={[first]} />, {
    wrapper: Wrapper,
  });
  const original = page.getByRole("link", { name: "KAT Lich", exact: true }).element();
  await rerender(<Results keysets={[first, next]} />);
  await expect.element(page.getByRole("link", { name: "WS Mizu", exact: true })).toBeVisible();
  expect(page.getByRole("link", { name: "KAT Lich", exact: true }).element()).toBe(original);
  expect(transitions).not.toHaveBeenCalled();

  await rerender(<Results keysets={[next, first]} />);
  await vi.waitFor(() => {
    expect(transitions).toHaveBeenCalledTimes(1);
  });
  expect(page.getByRole("link", { name: "KAT Lich", exact: true }).element()).toBe(original);
});

test.each([
  { view: "card", Results: KeysetGrid },
  { view: "list", Results: KeysetList },
])("$view results prioritise only their first thumbnails", async ({ Results }) => {
  const results = Array.from({ length: 10 }, (_, index) => ({
    ...katLich,
    id: `priority-${index}`,
    colorway: `Example ${index}`,
    thumbnail: katLichThumbnail,
  }));
  const { Wrapper } = await createRouteContextWrapper();
  await page.renderWithProviders(<Results keysets={results} />, { wrapper: Wrapper });
  await expect.element(page.getByRole("img", { name: /Example 9/ })).toBeInTheDocument();
  const loading = results.map(({ colorway }) => {
    const image = page.getByRole("img", { name: new RegExp(`${colorway}\\b`) }).element();
    return [image.getAttribute("fetchpriority"), image.getAttribute("loading")];
  });
  expect(loading).toEqual([
    ...Array.from({ length: 2 }, () => ["high", null]),
    ...Array.from({ length: 6 }, () => [null, null]),
    ...Array.from({ length: 2 }, () => [null, "lazy"]),
  ]);
});

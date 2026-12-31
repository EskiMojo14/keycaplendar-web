import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { createRouteContextWrapper } from "#test/browser/route-context";
import { testAccount } from "#test/common/fixtures/account";
import katLichSquare from "#test/common/fixtures/kat-lich-square.png?url";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuSquare from "#test/common/fixtures/ws-mizu-square.jpg?url";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetGrid } from ".";

import "#/routes/(keysets)/-components/keyset-results/index.css";

const keysets = [
  { ...katLich, thumbnail: katLichThumbnail, square_thumbnail: katLichSquare },
  { ...wsMizu, thumbnail: wsMizuThumbnail, square_thumbnail: wsMizuSquare },
];

const signedIn = testAccount({ id: "test-account", name: "Example user" });

test.each([
  { view: "card", Results: KeysetGrid, viewer: "signed-out", account: null },
  { view: "list", Results: KeysetList, viewer: "signed-out", account: null },
  { view: "card", Results: KeysetGrid, viewer: "signed-in", account: signedIn },
  { view: "list", Results: KeysetList, viewer: "signed-in", account: signedIn },
])(
  "$viewer users can open every $view result's page in a new tab",
  async ({ Results, account }) => {
    const { Wrapper } = await createRouteContextWrapper(account);
    await page.renderWithProviders(<Results keysets={keysets} />, { wrapper: Wrapper });
    for (const [name, keyset] of [
      ["KAT Lich", katLich],
      ["WS Mizu", wsMizu],
    ] as const) {
      const openPage = page.getByRole("link", { name: `Open page for ${name}` });
      await expect.element(openPage).toHaveAttribute("href", keyset.details);
      await expect.element(openPage).toHaveAttribute("target", "_blank");
      await expect.element(openPage).toHaveAttribute("rel", "noopener noreferrer");
    }
    await expect.element(page.getByRole("button", { name: /^Favourite / })).not.toBeInTheDocument();
    await expect.element(page.getByRole("link", { name: /^Edit / })).not.toBeInTheDocument();
  },
);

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
  await page.renderWithProviders(<Results keysets={keysets} />, { wrapper: Wrapper });
  await expect
    .element(page.getByRole("link", { name: "Edit KAT Lich" }))
    .toHaveAttribute("href", `/manage/keysets/edit/${katLich.id}`);
  await expect
    .element(page.getByRole("link", { name: "Edit WS Mizu" }))
    .toHaveAttribute("href", `/manage/keysets/edit/${wsMizu.id}`);
  await expect.element(page.getByRole("link", { name: "Open page for KAT Lich" })).toBeVisible();
});

test("a card opens from the bottom edge of its content, above the actions", async () => {
  const first = { ...katLich, thumbnail: katLichThumbnail, square_thumbnail: katLichSquare };
  const next = { ...wsMizu, thumbnail: wsMizuThumbnail, square_thumbnail: wsMizuSquare };
  const { Wrapper, history } = await createRouteContextWrapper();
  await page.renderWithProviders(<KeysetGrid keysets={[first, next]} />, {
    wrapper: Wrapper,
  });
  const card = page.getByRole("article", { name: "WS Mizu" });
  const content = card.element().querySelector(".card__primary")!;
  const { top, height } = content.getBoundingClientRect();
  const cardTop = card.element().getBoundingClientRect().top;
  await card.click({ position: { x: 8, y: top - cardTop + height - 4 } });
  await expect.poll(() => history.location.pathname).toBe(`/keysets/${next.id}/WS%20Mizu`);
});

test.each([
  { view: "card", Results: KeysetGrid },
  { view: "list", Results: KeysetList },
])("appending $view results preserves existing items without snapshotting", async ({ Results }) => {
  const first = { ...katLich, thumbnail: katLichThumbnail, square_thumbnail: katLichSquare };
  const next = { ...wsMizu, thumbnail: wsMizuThumbnail, square_thumbnail: wsMizuSquare };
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
    square_thumbnail: katLichSquare,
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

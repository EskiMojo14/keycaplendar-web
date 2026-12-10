import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { Button } from "#/shared/components/buttons/button";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetGrid } from ".";

import "#/routes/(keysets)/search/-components/results/index.css";

test("the entire card remains a link when a neighbouring card has actions", async () => {
  const first = { ...katLich, thumbnail: katLichThumbnail };
  const next = { ...wsMizu, thumbnail: wsMizuThumbnail };
  const { history } = await page.renderWithProviders(
    <KeysetGrid
      keysets={[first, next]}
      suspendPalette={false}
      renderActions={(keyset) => (keyset.id === first.id ? <Button>Save set</Button> : null)}
    />,
  );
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
  const { rerender } = await page.renderWithProviders(
    <Results keysets={[first]} suspendPalette={false} />,
  );
  const original = page.getByRole("link", { name: "KAT Lich", exact: true }).element();
  await rerender(<Results keysets={[first, next]} suspendPalette={false} />);
  await expect.element(page.getByRole("link", { name: "WS Mizu", exact: true })).toBeVisible();
  expect(page.getByRole("link", { name: "KAT Lich", exact: true }).element()).toBe(original);
  expect(transitions).not.toHaveBeenCalled();

  await rerender(<Results keysets={[next, first]} suspendPalette={false} />);
  await expect.poll(() => transitions.mock.calls.length).toBe(1);
  expect(page.getByRole("link", { name: "KAT Lich", exact: true }).element()).toBe(original);
});

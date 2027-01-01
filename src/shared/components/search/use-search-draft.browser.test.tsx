import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { createDisposablePromise } from "#test/common/disposable-promise";

import { useSearchDraft } from "./use-search-draft";

interface SearchBoxProps {
  query: string;
  writeQuery: (query: string) => Promise<void>;
}

function SearchBox({ query, writeQuery }: SearchBoxProps) {
  const { draft, changeDraft } = useSearchDraft({ query, writeQuery });
  return (
    <input
      type="search"
      aria-label="Search"
      value={draft}
      onChange={(event) => changeDraft(event.currentTarget.value)}
    />
  );
}

test("typing continues while earlier writes reach the URL", async () => {
  using navigation = createDisposablePromise();
  using writeQuery = vi.fn<(query: string) => Promise<void>>(() => navigation.promise);
  const { rerender } = await page.render(<SearchBox query="" writeQuery={writeQuery} />);
  const search = page.getByRole("searchbox", { name: "Search" });

  await search.fill("a");
  await expect.poll(() => writeQuery.mock.calls).toEqual([["a"]]);
  await search.fill("ab");
  await expect.poll(() => writeQuery.mock.calls).toEqual([["a"], ["ab"]]);

  await rerender(<SearchBox query="a" writeQuery={writeQuery} />);
  await expect.element(search).toHaveValue("ab");
  await search.fill("abc");
  await rerender(<SearchBox query="ab" writeQuery={writeQuery} />);
  await expect.element(search).toHaveValue("abc");
  await expect.poll(() => writeQuery.mock.calls).toEqual([["a"], ["ab"], ["abc"]]);
});

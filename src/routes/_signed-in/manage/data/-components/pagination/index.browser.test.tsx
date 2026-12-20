import { Suspense, use } from "react";
import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { DataPagination } from ".";

const designers = Array.from({ length: 120 }, (_, index) => `Designer ${index + 1}`);

test("keeps the loaded items visible while the next page suspends", async () => {
  const pending = new Map<string, Promise<void>>();
  function Designer({ name, index }: { name: string; index: number }) {
    if (index >= 48) {
      let ready = pending.get(name);
      if (!ready) {
        ready = new Promise((resolve) => setTimeout(resolve, 200));
        pending.set(name, ready);
      }
      use(ready);
    }
    return <li>{name}</li>;
  }

  await page.render(
    <Suspense fallback={<p>Loading</p>}>
      <DataPagination items={designers}>
        {(visible) => (
          <ul>
            {visible.map((name, index) => (
              <Designer key={name} name={name} index={index} />
            ))}
          </ul>
        )}
      </DataPagination>
    </Suspense>,
  );
  await userEvent.click(page.getByRole("button", { name: "Load more results" }));

  await expect.element(page.getByText("Designer 1", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Loading")).not.toBeInTheDocument();
  await expect.element(page.getByText("Designer 49", { exact: true })).toBeVisible();
});

import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

// Vitest has its own matcher implementation, separate from Playwright's.
test("ARIA state matchers assert pressed and expanded states", async () => {
  await page.render(
    <>
      <button aria-pressed="true">Pressed</button>
      <button aria-pressed="false">Unpressed</button>
      <button aria-expanded="true">Expanded</button>
      <button aria-expanded="false">Collapsed</button>
    </>,
  );

  await expect.element(page.getByRole("button", { name: "Pressed" })).toBePressed();
  await expect.element(page.getByRole("button", { name: "Unpressed" })).not.toBePressed();
  await expect.element(page.getByRole("button", { name: "Unpressed" })).not.toBePressed();
  await expect.element(page.getByRole("button", { name: "Expanded" })).toBeExpanded();
  await expect.element(page.getByRole("button", { name: "Collapsed" })).not.toBeExpanded();
});

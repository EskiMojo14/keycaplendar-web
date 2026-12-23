import { materialShape } from "@kyralabs/m3e-shapes";
import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";

import { EmptyState } from ".";

test("an empty state needs only a heading and a decorative icon", async () => {
  await page.render(
    <EmptyState icon={<MdSymbol aria-label="Gift">redeem</MdSymbol>} title="Wishlist is empty" />,
  );

  await expect
    .element(page.getByRole("heading", { name: "Wishlist is empty", level: 2 }))
    .toBeVisible();
  await expect.element(page.getByRole("img", { name: "Gift" })).not.toBeInTheDocument();
  await expect.element(page.getByRole("button")).not.toBeInTheDocument();
});

test("a shape backdrop keeps the illustration decorative", async () => {
  await page.render(
    <EmptyState
      backdrop={materialShape("Puffy")}
      icon={<MdSymbol aria-label="Gift">redeem</MdSymbol>}
      title="Wishlist is empty"
    />,
  );

  await expect.element(page.getByRole("heading", { name: "Wishlist is empty" })).toBeVisible();
  await expect.element(page.getByRole("img")).not.toBeInTheDocument();
});

test("rich supporting content and an action render under the requested heading level", async () => {
  await page.render(
    <EmptyState
      icon={<MdSymbol>redeem</MdSymbol>}
      title={
        <>
          Your <em>wishlist</em> is empty
        </>
      }
      headingLevel={1}
      supporting={<p>Add some favourites to start planning your next keyboard.</p>}
      action={<Button color="outlined">Get started</Button>}
    />,
  );

  await expect
    .element(page.getByRole("heading", { name: "Your wishlist is empty", level: 1 }))
    .toBeVisible();
  await expect
    .element(page.getByText("Add some favourites to start planning your next keyboard."))
    .toBeVisible();
  await expect.element(page.getByRole("button", { name: "Get started" })).toBeVisible();
});

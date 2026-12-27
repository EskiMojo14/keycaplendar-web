import { useState } from "react";
import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import image from "#test/common/fixtures/kat-lich.png";

import { Lightbox } from ".";

interface LightboxHarnessProps {
  src?: string;
}

function LightboxHarness({ src = image }: LightboxHarnessProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button onClick={() => setOpen(true)}>View image</button>
      <Lightbox
        open={open}
        onClose={() => setOpen(false)}
        title="KAT Lich"
        src={src}
        alt="KAT Lich keycaps"
      />
    </>
  );
}

test("opens an image, offers the original, and restores focus after Escape", async () => {
  const result = await page.renderWithProviders(<LightboxHarness />);
  const trigger = result.getByRole("button", { name: "View image" });
  await trigger.click();
  const dialog = result.getByRole("dialog", { name: "KAT Lich" }).element();
  await expect.element(dialog).toBeVisible();
  await expect.element(result.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible();
  await expect.element(result.getByRole("button", { name: "Close" })).toHaveFocus();
  await expect
    .element(result.getByRole("link", { name: "Open original" }))
    .toHaveAttribute("href", image);

  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();
  await trigger.click();
  await result.getByRole("button", { name: "Close" }).click();
  await expect.element(dialog).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();
});

test("closes with one Escape press while a focused or hovered button shows its tooltip", async () => {
  const result = await page.renderWithProviders(<LightboxHarness />);
  const trigger = result.getByRole("button", { name: "View image" });
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  const dialog = result.getByRole("dialog", { name: "KAT Lich" }).element();
  const close = result.getByRole("button", { name: "Close" });
  const tooltip = result.getByRole("tooltip", { name: "Close" });
  await expect.element(close).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();

  await trigger.click();
  await result.getByRole("img", { name: "KAT Lich keycaps" }).click();
  await expect.element(close).not.toHaveFocus();
  await close.hover();
  await expect.element(tooltip).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();
});

test("reports an unavailable image while retaining the original link", async () => {
  const src = "data:image/png;base64,invalid";
  const result = await page.renderWithProviders(<LightboxHarness src={src} />);
  await result.getByRole("button", { name: "View image" }).click();
  await expect
    .element(result.getByRole("alert"))
    .toHaveTextContent("The image could not be loaded.");
  await expect
    .element(result.getByRole("link", { name: "Open original" }))
    .toHaveAttribute("href", src);
});

test("closes on a scrim click without closing when a drag crosses the image", async () => {
  const result = await page.renderWithProviders(<LightboxHarness />);
  const trigger = result.getByRole("button", { name: "View image" });
  await trigger.click();
  const dialog = result.getByRole("dialog", { name: "KAT Lich" }).element();
  const imageElement = result.getByRole("img", { name: "KAT Lich keycaps" }).element();
  const bounds = imageElement.getBoundingClientRect();
  const imagePoint = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
  const scrimPoint = { x: 4, y: imagePoint.y };

  await userEvent.pointer({ keys: "[MouseLeft>]", coords: imagePoint });
  await userEvent.pointer({ coords: scrimPoint });
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(dialog).toBeVisible();

  await userEvent.pointer({ keys: "[MouseLeft>]", coords: scrimPoint });
  await userEvent.pointer({ coords: imagePoint });
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(dialog).toBeVisible();

  await userEvent.pointer({ keys: "[MouseLeft>]", coords: scrimPoint });
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(dialog).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();
});

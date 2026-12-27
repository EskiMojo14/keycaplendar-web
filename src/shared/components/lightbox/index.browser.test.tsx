import { http, HttpResponse } from "msw";
import { useState } from "react";
import { network } from "virtual:msw";
import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { createDisposablePromise } from "#test/common/disposable-promise";
import portrait from "#test/common/fixtures/kat-lich-portrait.png";
import image from "#test/common/fixtures/kat-lich.png";

import { Lightbox } from ".";
import type { LightboxProps } from ".";

type LightboxHarnessProps = Partial<Pick<LightboxProps, "images">>;

const singleImage = [{ title: "KAT Lich", src: image, alt: "KAT Lich keycaps" }];

function LightboxHarness({ images = singleImage }: LightboxHarnessProps) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  return (
    <>
      <button onClick={() => setOpen(true)}>View image</button>
      <Lightbox
        open={open}
        onClose={() => setOpen(false)}
        images={images}
        index={index}
        onIndexChange={setIndex}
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
  const result = await page.renderWithProviders(
    <LightboxHarness images={[{ title: "KAT Lich", src, alt: "KAT Lich keycaps" }]} />,
  );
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

test("moves between images with the arrow buttons and keys, stopping at each end", async () => {
  const unavailable = "data:image/png;base64,invalid";
  const result = await page.renderWithProviders(
    <LightboxHarness
      images={[
        { title: "First", src: image, alt: "First keycaps" },
        { title: "Second", src: unavailable, alt: "Second keycaps" },
        { title: "Third", src: portrait, alt: "Third keycaps" },
      ]}
    />,
  );
  const trigger = result.getByRole("button", { name: "View image" });
  const dialog = result.getByRole("dialog");
  const original = result.getByRole("link", { name: "Open original" });
  const previous = result.getByRole("button", { name: "Previous image" });
  const next = result.getByRole("button", { name: "Next image" });
  const status = result.getByRole("status");
  await trigger.click();
  await expect.element(dialog).toHaveAccessibleName("First");
  await expect.element(previous).toHaveAttribute("aria-disabled", "true");
  await expect.element(status).toBeEmptyDOMElement();

  // Playwright refuses to click an aria-disabled button.
  await previous.click({ force: true });
  await expect.element(dialog).toHaveAccessibleName("First");

  await next.click();
  await expect.element(dialog).toHaveAccessibleName("Second");
  await expect.element(result.getByRole("alert")).toBeVisible();
  await expect.element(status).toHaveTextContent("Second, 2 of 3");

  await next.click();
  await expect.element(result.getByRole("img", { name: "Third keycaps" })).toBeVisible();
  await expect.element(original).toHaveAttribute("href", portrait);
  await expect.element(next).toHaveAttribute("aria-disabled", "true");
  await expect.element(next).toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(dialog).toHaveAccessibleName("Third");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(dialog).toHaveAccessibleName("Second");
  await expect.element(next).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(dialog).toHaveAccessibleName("Third");

  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
});

test("preloads only the following image in the direction of travel", async () => {
  const response = await fetch(image);
  const blob = await response.blob();
  const requested = new Set<string>();
  network.use(
    http.get("*/lightbox-:name", ({ params }) => {
      requested.add(String(params["name"]));
      return new HttpResponse(blob, { headers: { "Content-Type": "image/png" } });
    }),
  );
  const result = await page.renderWithProviders(
    <LightboxHarness
      images={["first", "second", "third", "fourth"].map((name) => ({
        title: name,
        src: `/lightbox-${name}`,
        alt: name,
      }))}
    />,
  );
  await result.getByRole("button", { name: "View image" }).click();
  await expect.poll(() => [...requested]).toEqual(["first"]);
  await result.getByRole("button", { name: "Next image" }).click();
  await expect.poll(() => [...requested]).toEqual(["first", "second", "third"]);
});

test("replaces the previous image with an indicator while the next one is slow to load", async () => {
  const response = await fetch(portrait);
  const blob = await response.blob();
  using gate = createDisposablePromise();
  network.use(
    http.get("*/lightbox-slow", async () => {
      await gate.promise;
      return new HttpResponse(blob, { headers: { "Content-Type": "image/png" } });
    }),
  );
  const result = await page.renderWithProviders(
    <LightboxHarness
      images={[
        { title: "First", src: image, alt: "First keycaps" },
        { title: "Slow", src: "/lightbox-slow", alt: "Slow keycaps" },
      ]}
    />,
  );
  const indicator = result.getByRole("progressbar", { name: "Loading image" });
  // The outgoing image is decorative, so it has no img role.
  const images = result.getByRole("dialog").getByRole("img").or(result.getByRole("presentation"));
  await result.getByRole("button", { name: "View image" }).click();
  await expect.element(result.getByRole("img", { name: "First keycaps" })).toBeVisible();
  await expect.element(indicator).not.toBeInTheDocument();

  await result.getByRole("button", { name: "Next image" }).click();
  await expect.element(indicator).toBeInTheDocument();
  await expect.element(images).toHaveLength(1);

  gate.resolve();
  await expect.element(result.getByRole("img", { name: "Slow keycaps" })).toBeVisible();
  await expect.element(indicator).not.toBeInTheDocument();
});

test("shows an image again when going back before it has faded out", async () => {
  const result = await page.renderWithProviders(
    <LightboxHarness
      images={[
        { title: "First", src: image, alt: "First keycaps" },
        { title: "Second", src: portrait, alt: "Second keycaps" },
      ]}
    />,
  );
  await result.getByRole("button", { name: "View image" }).click();
  await expect.element(result.getByRole("img", { name: "First keycaps" })).toBeVisible();
  await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
  await expect.element(result.getByRole("dialog")).toHaveAccessibleName("First");
  await expect.element(result.getByRole("img", { name: "First keycaps" })).toBeVisible();
  await expect.element(result.getByRole("img")).toHaveLength(1);
});

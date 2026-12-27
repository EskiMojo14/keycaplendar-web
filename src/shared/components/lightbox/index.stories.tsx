import { delay, http } from "msw";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";
import portrait from "#test/common/fixtures/kat-lich-portrait.png";
import landscape from "#test/common/fixtures/kat-lich.png";

import { Lightbox } from ".";
import type { LightboxProps } from ".";

type LightboxDemoProps = Pick<LightboxProps, "images">;

function LightboxDemo({ images }: LightboxDemoProps) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  return (
    <>
      <Button onClick={() => setOpen(true)}>View image</Button>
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

const meta = preview.meta({
  title: "Components/Lightbox",
  component: LightboxDemo,
  args: {
    images: [{ title: "KAT Lich", src: landscape, alt: "KAT Lich keycaps" }],
  },
  parameters: {
    layout: "centered",
    controls: { include: ["images"] },
    docs: {
      description: {
        component:
          "A modal image viewer with a link to the original image. With several images, arrow buttons and the left and right arrow keys move between them.",
      },
    },
  },
});

export const Landscape = meta.story({
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "View image" });
    await userEvent.click(trigger);
    const dialog = canvas.getByRole("dialog", { name: "KAT Lich" });
    await waitFor(() => expect(dialog).toBeVisible());
    await waitFor(() =>
      expect(canvas.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible(),
    );
    await expect(canvas.getByRole("link", { name: "Open original" })).toHaveAttribute(
      "href",
      landscape,
    );
  },
});

export const Portrait = meta.story({
  args: { images: [{ title: "KAT Lich", src: portrait, alt: "KAT Lich keycaps" }] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View image" }));
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "KAT Lich" })).toBeVisible());
  },
});

export const Unavailable = meta.story({
  args: {
    images: [{ title: "KAT Lich", src: "data:image/png;base64,invalid", alt: "KAT Lich keycaps" }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View image" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent("The image could not be loaded.");
  },
});

export const Loading = meta.story({
  args: {
    images: [
      { title: "KAT Lich", src: landscape, alt: "KAT Lich keycaps" },
      { title: "KAT Lich loading", src: "/lightbox-loading", alt: "KAT Lich loading" },
      { title: "KAT Lich portrait", src: portrait, alt: "KAT Lich keycaps in portrait" },
    ],
  },
  beforeEach({ msw }) {
    msw.use(
      http.get("*/lightbox-loading", async () => {
        await delay("infinite");
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View image" }));
    await waitFor(() =>
      expect(canvas.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Next image" }));
    await expect(
      await canvas.findByRole("progressbar", { name: "Loading image" }),
    ).toBeInTheDocument();
  },
});

export const MultipleImages = meta.story({
  args: {
    images: [
      { title: "KAT Lich", src: landscape, alt: "KAT Lich keycaps" },
      { title: "KAT Lich portrait", src: portrait, alt: "KAT Lich keycaps in portrait" },
      {
        title: "KAT Lich unavailable",
        src: "data:image/png;base64,invalid",
        alt: "KAT Lich unavailable",
      },
    ],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View image" }));
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "KAT Lich" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Next image" }));
    await expect(canvas.getByRole("dialog", { name: "KAT Lich portrait" })).toBeVisible();
  },
});

export const MultipleImagesOnPhone = MultipleImages.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

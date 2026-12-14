import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";
import portrait from "#test/common/fixtures/kat-lich-portrait.png";
import landscape from "#test/common/fixtures/kat-lich.png";

import { Lightbox } from ".";
import type { LightboxProps } from ".";

type LightboxDemoProps = Pick<LightboxProps, "title" | "src" | "alt">;

function LightboxDemo({ title, src, alt }: LightboxDemoProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>View image</Button>
      <Lightbox open={open} onClose={() => setOpen(false)} title={title} src={src} alt={alt} />
    </>
  );
}

const meta = preview.meta({
  title: "Components/Lightbox",
  component: LightboxDemo,
  args: {
    title: "KAT Lich",
    src: landscape,
    alt: "KAT Lich keycaps",
  },
  parameters: {
    layout: "centered",
    controls: { include: ["title", "src", "alt"] },
    docs: {
      description: {
        component: "A modal image viewer with a link to the original image.",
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
    await expect(canvas.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Open original" })).toHaveAttribute(
      "href",
      landscape,
    );
  },
});

export const Portrait = meta.story({
  args: { src: portrait },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View image" }));
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "KAT Lich" })).toBeVisible());
  },
});

export const Unavailable = meta.story({
  args: { src: "data:image/png;base64,invalid" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View image" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent("The image could not be loaded.");
  },
});

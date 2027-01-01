import { startTransition, useEffect, useId, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { Card } from "#/shared/components/card";
import type { CardVariant } from "#/shared/components/card";
import { ColorField } from "#/shared/components/color-picker";
import preview from "#storybook/preview";

import { imageToSeedColor } from "./image-palette";
import { paletteLink } from "./palette-link";
import { isPaletteHex } from "./palette-stylesheet";

import "./image-palette.stories.css";

const bem = BEMHelper("image-palette-story");

type UploadState =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; src: string; name: string; seedColor: string | null };

interface ImagePaletteDemoProps {
  variant?: CardVariant;
}

function uploadMessage(upload: UploadState): string {
  if (upload.status === "loading") return "Generating palette...";
  if (upload.status === "error") return upload.message;
  if (upload.status === "ready") {
    return upload.seedColor
      ? `Palette generated from ${upload.name}.`
      : `No suitable palette colours in ${upload.name}. Using the default theme.`;
  }
  return "Choose an image to generate a palette.";
}

function ImagePaletteDemo({ variant }: ImagePaletteDemoProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<UploadState>({ status: "empty" });
  const [favorite, setFavorite] = useState(false);
  const isReady = upload.status === "ready";
  const isError = upload.status === "error";
  const previewSeedColor = isReady ? upload.seedColor : null;
  const previewHex = previewSeedColor?.slice(1);

  useEffect(() => {
    if (!file) return undefined;
    const name = file.name;
    const src = URL.createObjectURL(file);
    let active = true;

    async function decodeImage() {
      try {
        const image = new Image();
        image.src = src;
        await image.decode();
        if (!active) return;

        // Bound quantization work without changing the full-resolution preview.
        const scale = Math.min(1, 128 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas 2D image decoding is unavailable");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const seedColor = imageToSeedColor(pixels);
        startTransition(() => setUpload({ status: "ready", src, name, seedColor }));
      } catch (error) {
        if (!active) return;
        const reason = error instanceof Error ? error.message : String(error);
        setUpload({
          status: "error",
          message: `Unable to use this image: ${reason}. Try another image with fully opaque pixels.`,
        });
      }
    }

    void decodeImage();
    return () => {
      active = false;
      URL.revokeObjectURL(src);
    };
  }, [file]);

  const message = uploadMessage(upload);

  return (
    <div {...bem()}>
      <header>
        <h1>Colours from your image</h1>
        <p>
          Upload an image to theme the card. Use the Storybook theme and contrast controls to
          compare palettes.
        </p>
      </header>
      <form
        id={`${id}-form`}
        {...bem({ element: "upload" })}
        onSubmit={(event) => event.preventDefault()}
        onReset={() => {
          setFile(null);
          setUpload({ status: "empty" });
          setFavorite(false);
          inputRef.current?.focus();
        }}
      >
        <label htmlFor={`${id}-image`}>Upload an image</label>
        <p id={`${id}-hint`}>Images stay in your browser. Choose a PNG, JPEG, WebP, or SVG.</p>
        <input
          ref={inputRef}
          id={`${id}-image`}
          name="image"
          type="file"
          accept="image/*"
          aria-invalid={isError}
          aria-describedby={`${id}-hint${isError ? ` ${id}-status` : ""}`}
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            if (!selected) return;
            setUpload({ status: "loading" });
            setFavorite(false);
            setFile(selected);
          }}
        />
        <output
          id={`${id}-status`}
          {...bem({ element: "status", modifiers: isError ? ["error"] : [] })}
        >
          {message}
        </output>
      </form>
      <Card
        variant={variant}
        data-palette={previewHex}
        aria-labelledby={`${id}-title`}
        aria-busy={upload.status === "loading"}
        {...bem({ element: "card" })}
      >
        {previewHex && (
          <link
            rel="stylesheet"
            href={paletteLink({ primary: `#${previewHex}` }).href}
            precedence="palette"
          />
        )}
        <img
          src={isReady ? upload.src : "/peach.svg"}
          alt={isReady ? `Uploaded image: ${upload.name}` : "Peach illustration"}
          width={640}
          height={360}
        />
        <h2 id={`${id}-title`}>A palette worth exploring</h2>
        <p>
          {previewSeedColor
            ? "The card surface, text, and buttons now use Material colours extracted from your image."
            : "The card uses the default theme until an image supplies suitable colours."}
        </p>
        <footer>
          <Button selected={favorite} onClick={() => setFavorite((current) => !current)}>
            Favourite palette
          </Button>
          <Button
            color="tonal"
            type="reset"
            form={`${id}-form`}
            disabled={upload.status === "empty"}
          >
            Reset image
          </Button>
        </footer>
      </Card>
    </div>
  );
}

function CustomTertiaryDemo({ variant }: ImagePaletteDemoProps) {
  const [primary, setPrimary] = useState("#dfcde7");
  const [tertiary, setTertiary] = useState("#eec06e");
  const primaryHex = primary.startsWith("#") ? primary.slice(1).toLowerCase() : "";
  const tertiaryHex = tertiary.startsWith("#") ? tertiary.slice(1).toLowerCase() : "";
  const validPrimary = isPaletteHex(primaryHex);
  const validTertiary = isPaletteHex(tertiaryHex);

  return (
    <div {...bem()}>
      <header>
        <h1>Seed palettes</h1>
        <p>
          Compare a generated tertiary colour with a custom one, and with a primary that keeps its
          own chroma. Use the theme and contrast controls to explore the palettes.
        </p>
      </header>
      <ColorField
        label="Primary seed"
        value={primary}
        onValueChange={setPrimary}
        error={validPrimary ? undefined : "Enter a six-digit hex colour."}
      />
      <ColorField
        label="Tertiary seed"
        value={tertiary}
        onValueChange={setTertiary}
        error={validTertiary ? undefined : "Enter a six-digit hex colour."}
      />
      {validPrimary && validTertiary ? (
        <div {...bem({ element: "comparison" })}>
          {[
            {
              name: "Generated tertiary",
              palette: paletteLink({ primary: `#${primaryHex}` }),
              description: `Primary #${primaryHex}`,
            },
            {
              name: "Custom tertiary",
              palette: paletteLink({ primary: `#${primaryHex}`, accent: `#${tertiaryHex}` }),
              description: `Primary #${primaryHex}, tertiary #${tertiaryHex}`,
            },
            {
              name: "Preserved primary",
              palette: paletteLink({
                primary: `#${primaryHex}`,
                accent: `#${tertiaryHex}`,
                preservePrimaryChroma: true,
              }),
              description: `Primary #${primaryHex} at its own chroma, tertiary #${tertiaryHex}`,
            },
          ].map(({ name, palette, description }) => (
            <Card key={name} variant={variant} data-palette={palette.selector}>
              <link rel="stylesheet" href={palette.href} precedence="palette" />
              <h2>{name}</h2>
              <p>{description}</p>
              <div {...bem({ element: "swatches" })}>
                <div {...bem({ element: "swatch", modifiers: ["primary"] })}>Primary</div>
                <div {...bem({ element: "swatch", modifiers: ["primary-container"] })}>
                  Primary container
                </div>
                <div {...bem({ element: "swatch", modifiers: ["tertiary"] })}>Tertiary</div>
                <div {...bem({ element: "swatch", modifiers: ["tertiary-container"] })}>
                  Tertiary container
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <output>Enter both seed colours to preview the palettes.</output>
      )}
    </div>
  );
}

const meta = preview.meta({
  title: "Foundations/Image Palette",
  component: Card,
  args: { variant: "filled" },
  argTypes: { variant: { control: "select", options: ["filled", "elevated", "outlined"] } },
  parameters: {
    controls: { include: ["variant"] },
    docs: {
      description: {
        component:
          "Upload a local image to extract a seed colour with imageToSeedColor and load its Material palette stylesheet. A 128px thumbnail bounds extraction work; the card previews the original image. The card follows the Storybook theme and contrast settings, and keeps the default palette if no colours qualify. No image leaves the browser.",
      },
    },
  },
  render: ({ variant }) => <ImagePaletteDemo variant={variant} />,
});

export const UploadableImage = meta.story({});

export const CustomTertiary = meta.story({
  render: ({ variant }) => <CustomTertiaryDemo variant={variant} />,
  parameters: {
    docs: {
      description: {
        story:
          "Compare palettes from the same seeds with a generated tertiary, a custom tertiary, and a primary that keeps its own chroma.",
      },
    },
  },
});

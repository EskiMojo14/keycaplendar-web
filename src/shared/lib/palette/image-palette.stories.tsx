import {
  DynamicScheme,
  Hct,
  argbFromHex,
  hexFromArgb,
  TonalPalette,
  Variant,
} from "@material/material-color-utilities";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { Card } from "#/shared/components/card";
import type { CardVariant } from "#/shared/components/card";
import { ColorField } from "#/shared/components/color-picker";
import { code } from "#/utils";
import preview from "#storybook/preview";

import { contrastStylesheet } from "./contrast-stylesheet";
import { imageToSeedColor, materialPaletteRoles } from "./image-palette";
import { schemeLightnessTokens } from "./lightness-tokens";
import { paletteLink } from "./palette-link";
import type { SeedPalette } from "./palette-link";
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
          Compare a generated tertiary colour with a custom one, and with assigned colours, which
          keep their own chroma. Use the theme and contrast controls to explore the palettes.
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
              name: "Assigned colours",
              palette: paletteLink({
                primary: `#${primaryHex}`,
                accent: `#${tertiaryHex}`,
                preservePrimaryChroma: true,
              }),
              description: `Primary #${primaryHex}, tertiary #${tertiaryHex}`,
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

interface KeysetSeeds {
  name: string;
  primary: string;
  accent?: string;
}

const keysetSeeds: Array<KeysetSeeds> = [
  { name: "Lilac and gold", primary: "#dfcde7", accent: "#eec06e" },
  { name: "Purple and gold", primary: "#514064", accent: "#eec06e" },
  { name: "Red and navy", primary: "#c62828", accent: "#1e3a5f" },
  { name: "Yellow and black", primary: "#f2c500", accent: "#2b2b2b" },
  { name: "Black and red", primary: "#1a1a1a", accent: "#e53935" },
  { name: "Teal only", primary: "#00695c" },
  { name: "Red only", primary: "#c62828" },
  { name: "Grey only", primary: "#808080" },
];

const swatches = [
  { role: "primary", label: "Primary" },
  { role: "secondary", label: "Secondary" },
  { role: "tertiary", label: "Tertiary" },
  { role: "error", label: "Error" },
  { role: "primary-container", label: "Primary container" },
  { role: "secondary-container", label: "Secondary container" },
  { role: "tertiary-container", label: "Tertiary container" },
  { role: "error-container", label: "Error container" },
  { role: "primary-dim", label: "Primary dim" },
  { role: "secondary-dim", label: "Secondary dim" },
  { role: "tertiary-dim", label: "Tertiary dim" },
  { role: "error-dim", label: "Error dim" },
] as const;

interface PaletteSampleProps {
  name: string;
  /** The `data-palette` value its stylesheet targets. */
  selector: string;
  stylesheet: ReactNode;
  /** Names the keyset a sample belongs to, when several share a page. */
  keyset?: string;
}

function PaletteSample({ name, selector, stylesheet, keyset }: PaletteSampleProps) {
  const Heading = keyset ? "h3" : "h2";
  return (
    <section
      aria-label={keyset ? `${keyset}: ${name}` : name}
      data-palette={selector}
      {...bem({ element: "sample" })}
    >
      {stylesheet}
      <Heading>{name}</Heading>
      <div {...bem({ element: "swatches" })}>
        {swatches.map(({ role, label }) => (
          <div key={role} {...bem({ element: "swatch", modifiers: [role] })}>
            {label}
          </div>
        ))}
      </div>
      <Card>
        <p>Text on a card in this palette.</p>
        <footer>
          <Button>Open page</Button>
          <Button color="tonal">Share</Button>
        </footer>
      </Card>
    </section>
  );
}

interface LinkedPaletteSampleProps {
  name: string;
  keyset: string;
  seeds: SeedPalette;
}

function LinkedPaletteSample({ name, keyset, seeds }: LinkedPaletteSampleProps) {
  const { selector, href } = paletteLink(seeds);
  return (
    <PaletteSample
      name={name}
      keyset={keyset}
      selector={selector}
      stylesheet={<link rel="stylesheet" href={href} precedence="palette" />}
    />
  );
}

function KeysetColoursDemo() {
  return (
    <div {...bem({ modifiers: ["wide"] })}>
      <header>
        <h1>Keyset colours</h1>
        <p>
          The same colours as thumbnail seeds, which only suggest a hue, and as colours assigned to
          a keyset, which represent it.
        </p>
      </header>
      {keysetSeeds.map(({ name, primary, accent }) => (
        <section key={name} aria-label={name} {...bem({ element: "keyset" })}>
          <h2>
            {[primary, accent].map(
              (color) =>
                color && (
                  <span
                    key={color}
                    {...bem({ element: "source" })}
                    style={{ backgroundColor: color }}
                  />
                ),
            )}
            {name}
          </h2>
          <div {...bem({ element: "pair" })}>
            <LinkedPaletteSample keyset={name} name="Thumbnail seed" seeds={{ primary, accent }} />
            <LinkedPaletteSample
              keyset={name}
              name="Assigned colours"
              seeds={{ primary, accent, preservePrimaryChroma: true }}
            />
          </div>
        </section>
      ))}
    </div>
  );
}

interface ColourStyle {
  name: string;
  selector: string;
  variant: Variant;
  /** Uses the default theme's own palettes, rather than the ones the variant would choose. */
  defaultPalettes?: boolean;
}

/** The variants that Material's 2025 rules cover. The library uses its 2021 rules for the others. */
const colourStyles: Array<ColourStyle> = [
  {
    name: "Tonal Spot (used by the app)",
    selector: "style-tonal-spot",
    variant: Variant.TONAL_SPOT,
    defaultPalettes: true,
  },
  { name: "Neutral", selector: "style-neutral", variant: Variant.NEUTRAL },
  { name: "Vibrant", selector: "style-vibrant", variant: Variant.VIBRANT },
  { name: "Expressive", selector: "style-expressive", variant: Variant.EXPRESSIVE },
];

const hctFromHex = (hex: string) => Hct.fromInt(argbFromHex(hex));

/** The default theme's seeds in another style, which the app's own generator doesn't offer. */
function colourStyleStylesheet({ selector, variant, defaultPalettes }: ColourStyle) {
  const primary = hctFromHex("#009688");
  const palettes = defaultPalettes && {
    primaryPalette: TonalPalette.fromHueAndChroma(primary.hue, 36),
    tertiaryPalette: TonalPalette.fromHueAndChroma(hctFromHex("#ffab91").hue, 36),
  };
  const declarations = (contrastLevel: number) => {
    const options = {
      sourceColorHct: primary,
      variant,
      specVersion: "2025",
      contrastLevel,
      ...palettes,
    } as const;
    const light = new DynamicScheme({ ...options, isDark: false });
    const dark = new DynamicScheme({ ...options, isDark: true });
    return materialPaletteRoles()
      .flatMap(({ role, property }) => {
        const lightArgb = role.getArgb(light);
        const darkArgb = role.getArgb(dark);
        return [
          code.css`${property}:light-dark(${hexFromArgb(lightArgb)}, ${hexFromArgb(darkArgb)})`,
          ...Object.entries(schemeLightnessTokens(property, lightArgb, darkArgb)).map(
            ([flag, value]) => code.css`${flag}:${value}`,
          ),
        ];
      })
      .join(";");
  };
  return contrastStylesheet(`[data-palette="${selector}"]`, {
    standard: declarations(0),
    medium: declarations(0.5),
    high: declarations(1),
  });
}

function ColourStylesDemo() {
  return (
    <div {...bem({ modifiers: ["wide"] })}>
      <header>
        <h1>Colour styles</h1>
        <p>The default theme’s seeds in each style that Material’s 2025 rules cover.</p>
      </header>
      <div {...bem({ element: "pair" })}>
        {colourStyles.map((style) => (
          <PaletteSample
            key={style.selector}
            name={style.name}
            selector={style.selector}
            stylesheet={
              <style href={style.selector} precedence="palette">
                {colourStyleStylesheet(style)}
              </style>
            }
          />
        ))}
      </div>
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
          "Compare palettes from the same seeds with a generated tertiary, a custom tertiary, and assigned keyset colours, which keep their own chroma.",
      },
    },
  },
});

export const KeysetColours = meta.story({
  render: () => <KeysetColoursDemo />,
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    docs: {
      description: {
        story:
          "Typical keyset colours as thumbnail seeds, which take a fixed chroma, beside the same colours assigned to a keyset, which keep their own. Use the theme and contrast toolbars to compare them in every setting.",
      },
    },
  },
});

export const ColourStyles = meta.story({
  render: () => <ColourStylesDemo />,
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    docs: {
      description: {
        story:
          "The default theme in the four Material styles that have 2025 colour rules. The app uses Tonal Spot.",
      },
    },
  },
});

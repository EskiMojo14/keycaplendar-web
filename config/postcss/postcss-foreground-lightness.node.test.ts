import postcss from "postcss";
import { expect, test } from "vite-plus/test";

import { code } from "#/utils";

import { postcssForegroundLightness } from "./postcss-foreground-lightness";

const normalize = (css: string) => css.replaceAll(/\s+/g, " ").trim();

const process = async (input: string) =>
  normalize(
    (await postcss([postcssForegroundLightness()]).process(input, { from: undefined })).css,
  );

const palette = (token: string) => `var(${token}-is-light)`;
const schemeLightness = (token: string) =>
  `calc(var(${token}-is-light-in-light) + (var(${token}-is-light-in-dark) - var(${token}-is-light-in-light)) * var(--md-sys-color-scheme-is-dark, 0))`;

test("pairs palette colors, including mixed ones, with a foreground lightness flag", async () => {
  expect(
    await process(code.css`
      a { color: var(--md-sys-color-on-primary); }
      b { color: color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent) !important; }
      c { color: inherit; }
    `),
  ).toBe(
    normalize(code.css`
      a { color: var(--md-sys-color-on-primary); --md-sys-color-foreground-is-light: ${palette("--md-sys-color-on-primary")}; }
      b { color: color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent) !important; --md-sys-color-foreground-is-light: ${palette("--md-sys-color-on-surface")} !important; }
      c { color: inherit; }
      :root, [data-theme], [data-contrast] {
        --md-sys-color-on-primary-is-light: ${schemeLightness("--md-sys-color-on-primary")};
        --md-sys-color-on-surface-is-light: ${schemeLightness("--md-sys-color-on-surface")};
      }
    `),
  );
});

test("retains a source filename for generated palette aliases", async () => {
  const filename = "/project/styles.css";
  const result = await postcss([postcssForegroundLightness()]).process(
    code.css`a { color: var(--md-sys-color-on-primary); }`,
    { from: filename },
  );
  const sources: Array<string | undefined> = [];

  result.root.walkDecls((decl) => {
    sources.push(decl.source?.input.file);
  });

  expect(sources).toEqual([filename, filename, filename]);
});

test("follows component properties and fallbacks that feed color", async () => {
  expect(
    await process(code.css`
      .menu { --menu-content: var(--menu-override, var(--md-sys-color-on-surface)); --menu-gap: 8px; }
      .menu__item { color: var(--menu-content); }
      .card { --card-container: var(--md-sys-color-surface); }
    `),
  ).toBe(
    normalize(code.css`
      .menu { --menu-content: var(--menu-override, var(--md-sys-color-on-surface)); --menu-content-is-light: var(--menu-override-is-light, ${palette("--md-sys-color-on-surface")}); --menu-gap: 8px; }
      .menu__item { color: var(--menu-content); --md-sys-color-foreground-is-light: var(--menu-content-is-light); }
      .card { --card-container: var(--md-sys-color-surface); --card-container-is-light: ${palette("--md-sys-color-surface")}; }
      :root, [data-theme], [data-contrast] {
        --md-sys-color-on-surface-is-light: ${schemeLightness("--md-sys-color-on-surface")};
      }
    `),
  );
});

test("restores the grade after font shorthands, which reset font-variation-settings", async () => {
  expect(await process(code.css`a { font: var(--md-sys-typescale-body-large); }`)).toBe(
    normalize(code.css`
      a { font: var(--md-sys-typescale-body-large); font-variation-settings: "GRAD" var(--md-sys-typescale-grade); }
    `),
  );
});

test("re-points the flags of palette tokens assigned from another palette token", async () => {
  expect(
    await process(
      code.css`.red { --md-sys-color-primary: var(--md-extended-color-red-color); color: var(--md-sys-color-primary); }`,
    ),
  ).toBe(
    normalize(code.css`
      .red {
        --md-sys-color-primary: var(--md-extended-color-red-color);
        --md-sys-color-primary-is-light-in-light: var(--md-extended-color-red-color-is-light-in-light);
        --md-sys-color-primary-is-light: var(--md-extended-color-red-color-is-light);
        --md-sys-color-primary-is-light-in-dark: var(--md-extended-color-red-color-is-light-in-dark);
        color: var(--md-sys-color-primary);
        --md-sys-color-foreground-is-light: var(--md-sys-color-primary-is-light);
      }
      :root, [data-theme], [data-contrast] {
        --md-sys-color-primary-is-light: ${schemeLightness("--md-sys-color-primary")};
        --md-extended-color-red-color-is-light: ${schemeLightness("--md-extended-color-red-color")};
      }
    `),
  );
});

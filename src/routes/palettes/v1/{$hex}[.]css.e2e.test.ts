import { seedToMaterialPalettes } from "#/shared/lib/palette/image-palette";
import { createTest, expect } from "#e2e/fixtures";

const test = createTest({});
const hex = "7a3fd1";
const palettes = seedToMaterialPalettes(`#${hex}`);

test("serves an immutable palette stylesheet for canonical hex values only", async ({
  request,
}) => {
  const response = await request.get(`/palettes/v1/${hex}.css`);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "content-type": "text/css; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  });
  const css = await response.text();
  expect(css).toContain(`[data-palette="${hex}"]`);
  expect(css).not.toContain("-is-light:");

  for (const invalid of ["7A3FD1", "7a3fd", "7a3fd1a", "zzzzzz"]) {
    const missing = await request.get(`/palettes/v1/${invalid}.css`);
    expect(missing.status(), invalid).toBe(404);
  }
});

test("applies the palette for each theme and contrast", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async (paletteHex) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `/palettes/v1/${paletteHex}.css`;
    const loaded = new Promise((resolve, reject) => {
      link.addEventListener("load", resolve, { once: true });
      link.addEventListener("error", reject, { once: true });
    });
    document.head.append(link);
    await loaded;
  }, hex);

  const cases = [
    { theme: "light", contrast: undefined, system: "no-preference", expected: "standard" },
    { theme: "dark", contrast: undefined, system: "more", expected: "high" },
    { theme: "light", contrast: "standard", system: "more", expected: "standard" },
    { theme: "dark", contrast: "medium", system: "no-preference", expected: "medium" },
    { theme: "light", contrast: "high", system: "no-preference", expected: "high" },
  ] as const;
  for (const { theme, contrast, system, expected } of cases) {
    await page.emulateMedia({ contrast: system });
    const resolved = await page.evaluate(
      (input) => {
        const wrapper = document.createElement("div");
        wrapper.dataset.theme = input.theme;
        if (input.contrast) wrapper.dataset.contrast = input.contrast;
        const element = document.createElement("div");
        element.dataset.palette = input.paletteHex;
        element.style.color = "var(--md-sys-color-primary)";
        element.style.opacity = "var(--md-sys-color-primary-dim-is-light)";
        wrapper.append(element);
        document.body.append(wrapper);
        const style = getComputedStyle(element);
        const result = {
          primary: style.getPropertyValue("--md-sys-color-primary").trim(),
          color: style.color,
          opacity: style.opacity,
        };
        wrapper.remove();
        return result;
      },
      { paletteHex: hex, theme, contrast },
    );
    const primary = palettes[expected]["--md-sys-color-primary"];
    const [, light, dark] = /^light-dark\((#\w{6}), (#\w{6})\)$/.exec(primary ?? "") ?? [];
    const activeHex = theme === "light" ? light : dark;
    const rgb = [1, 3, 5].map((index) =>
      Number.parseInt(activeHex?.slice(index, index + 2) ?? "", 16),
    );
    expect(resolved, `${theme}/${contrast ?? "system"}`).toEqual({
      primary,
      color: `rgb(${rgb.join(", ")})`,
      opacity: palettes[expected][`--md-sys-color-primary-dim-is-light-in-${theme}`],
    });
  }
});

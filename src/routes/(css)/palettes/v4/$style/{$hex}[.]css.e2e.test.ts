import { seedToMaterialPalettes } from "#/shared/lib/palette/image-palette";
import { expect, test } from "#e2e/fixtures";

const hex = "7a3fd1";
const palettes = seedToMaterialPalettes(`#${hex}`);

test("serves an immutable palette stylesheet for canonical hex values only", async ({
  request,
}) => {
  const response = await request.get(`/palettes/v4/tonal/${hex}.css`);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "content-type": "text/css; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
    "netlify-cdn-cache-control": "public, durable, s-maxage=31536000, immutable",
    "netlify-cache-id": "palettes-v4",
    "x-content-type-options": "nosniff",
  });
  const css = await response.text();
  expect(css).toContain(`[data-palette="${hex}"]`);
  expect(css).not.toContain("-is-light:");

  for (const invalid of ["7A3FD1", "7a3fd", "7a3fd1a", "zzzzzz"]) {
    const missing = await request.get(`/palettes/v4/tonal/${invalid}.css`);
    expect(missing.status(), invalid).toBe(404);
  }
});

test("serves a scoped, immutable stylesheet with a custom tertiary seed", async ({
  request,
  page,
}) => {
  const tertiary = "eec06e";
  const response = await request.get(`/palettes/v4/tonal/${hex}/${tertiary}.css`);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "content-type": "text/css; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
    "netlify-cdn-cache-control": "public, durable, s-maxage=31536000, immutable",
    "netlify-cache-id": "palettes-v4",
    "x-content-type-options": "nosniff",
  });
  expect(await response.text()).toContain(`[data-palette="${hex}.${tertiary}"]`);

  for (const [seed, accent] of [
    ["7A3FD1", tertiary],
    [hex, "EEC06E"],
    ["12345", tertiary],
    [hex, "1234567"],
    [hex, "zzzzzz"],
  ]) {
    const missing = await request.get(`/palettes/v4/tonal/${seed}/${accent}.css`);
    expect(missing.status(), `${seed}/${accent}`).toBe(404);
  }

  await page.goto("/");
  const resolved = await page.evaluate(
    async ({ seed, accent }) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `/palettes/v4/tonal/${seed}/${accent}.css`;
      const loaded = Promise.withResolvers();
      link.addEventListener("load", loaded.resolve, { once: true });
      link.addEventListener("error", loaded.reject, { once: true });
      document.head.append(link);
      await loaded.promise;
      return ["standard", "medium", "high"].map((contrast) => {
        const wrapper = document.createElement("div");
        wrapper.dataset.contrast = contrast;
        const element = document.createElement("div");
        element.dataset.palette = `${seed}.${accent}`;
        wrapper.append(element);
        document.body.append(wrapper);
        const styles = getComputedStyle(element);
        const result = {
          primary: styles.getPropertyValue("--md-sys-color-primary").trim(),
          tertiary: styles.getPropertyValue("--md-sys-color-tertiary").trim(),
          lightness: styles.getPropertyValue("--md-sys-color-tertiary-is-light-in-dark").trim(),
        };
        wrapper.remove();
        return result;
      });
    },
    { seed: hex, accent: tertiary },
  );
  const accented = seedToMaterialPalettes(`#${hex}`, { tertiarySeed: `#${tertiary}` });
  expect(resolved).toEqual(
    (["standard", "medium", "high"] as const).map((contrast) => ({
      primary: accented[contrast]["--md-sys-color-primary"],
      tertiary: accented[contrast]["--md-sys-color-tertiary"],
      lightness: accented[contrast]["--md-sys-color-tertiary-is-light-in-dark"],
    })),
  );
  expect(resolved[0]?.tertiary).not.toBe(palettes.standard["--md-sys-color-tertiary"]);
});

test("serves palettes that keep the primary seed's chroma", async ({ request }) => {
  const seed = "ff0000";
  const tertiary = "eec06e";
  const { standard } = seedToMaterialPalettes(`#${seed}`, { preservePrimaryChroma: true });
  for (const [path, selector] of [
    [seed, `${seed}.preserved`],
    [`${seed}/${tertiary}`, `${seed}.${tertiary}.preserved`],
  ]) {
    const response = await request.get(`/palettes/v4/tonal/preserved/${path}.css`);
    expect(response.status(), path).toBe(200);
    const css = await response.text();
    expect(css).toContain(`[data-palette="${selector}"]`);
    expect(css).toContain(`--md-sys-color-primary:${standard["--md-sys-color-primary"]}`);
  }
  for (const invalid of ["FF0000", `${seed}/EEC06E`, `12345/${tertiary}`]) {
    const missing = await request.get(`/palettes/v4/tonal/preserved/${invalid}.css`);
    expect(missing.status(), invalid).toBe(404);
  }
});

test("serves each style at its own address, and only known styles", async ({ request }) => {
  const tertiary = "eec06e";
  const bodies = new Set<string>();
  for (const style of ["neutral", "vibrant", "expressive"]) {
    for (const [path, selector] of [
      [hex, `${hex}.${style}`],
      [`preserved/${hex}/${tertiary}`, `${hex}.${tertiary}.preserved.${style}`],
    ]) {
      const response = await request.get(`/palettes/v4/${style}/${path}.css`);
      expect(response.status(), `${style}/${path}`).toBe(200);
      const css = await response.text();
      expect(css).toContain(`[data-palette="${selector}"]`);
      bodies.add(css.replaceAll(`.${style}"`, '"'));
    }
  }
  expect(bodies.size).toBe(6);
  for (const unknown of ["monochrome", "Vibrant", "tonal-spot"]) {
    const missing = await request.get(`/palettes/v4/${unknown}/${hex}.css`);
    expect(missing.status(), unknown).toBe(404);
  }
});

test("applies the palette for each theme and contrast", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async (paletteHex) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `/palettes/v4/tonal/${paletteHex}.css`;
    const loaded = Promise.withResolvers();
    link.addEventListener("load", loaded.resolve, { once: true });
    link.addEventListener("error", loaded.reject, { once: true });
    document.head.append(link);
    await loaded.promise;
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
        element.style.opacity = "var(--md-sys-color-on-primary-container-is-light)";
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
      opacity: palettes[expected][`--md-sys-color-on-primary-container-is-light-in-${theme}`],
    });
  }
});

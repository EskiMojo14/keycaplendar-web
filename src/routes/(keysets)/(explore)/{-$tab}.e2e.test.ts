import * as crypto from "node:crypto";

import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { SearchPage } from "#/routes/(keysets)/search/index.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  createTest,
  expect,
  seedKeysets,
  seedOwnKeyset,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";
import { createDisposablePromise } from "#test/common/disposable-promise";
import type { AppSupabaseClient } from "#types/supabase";

import { ExplorePage } from "./{-$tab}.e2e.model";

const test = createTest({
  explorePage: ExplorePage,
  searchPage: SearchPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
});
const catalogueTest = test.extend(supabaseFixtures);

/**
 * Seeds enough sets under their own profile to fill Timeline and Archive, and
 * returns the search that shows only them, whatever other tests have seeded.
 */
async function seedLongResults({
  supabaseAdmin,
  testStack,
}: {
  supabaseAdmin: AppSupabaseClient;
  testStack: AsyncDisposableStack;
}) {
  const suffix = crypto.randomUUID();
  const profile = `Long ${suffix}`;
  const ids = Array.from({ length: 40 }, (_, index) => `long-${suffix}-${index}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await seedKeysets(
    ids.map((id, index) => ({
      id,
      profile,
      colorway: `Example ${index.toString().padStart(2, "0")}`,
      ic_date: "2020-01-01",
      gb_launch: "2021-01-01",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  return new URLSearchParams({ profiles: JSON.stringify([profile]) });
}

catalogueTest(
  "opening an Explore result preloads its detail palette and colour stylesheets",
  async ({ page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Palette ${suffix}`;
    const colorSystem = `Palette ${suffix}`;
    const id = `palette-${suffix}`;
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("color_systems").delete().eq("name", colorSystem).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().eq("id", id).throwOnError();
    });
    await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
    await supabaseAdmin.from("color_systems").insert({ name: colorSystem }).throwOnError();
    await supabaseAdmin
      .from("colors")
      .insert({ system_name: colorSystem, code: "Example", hex: "#123456" })
      .throwOnError();
    await seedKeysets([
      {
        id,
        profile,
        colorway: "Example",
        ic_date: "2020-01-01",
        gb_launch: "2021-01-01",
        thumbnail: "",
        details: "",
        seed_color: "#6750a4",
        designers: testDesigners,
      },
    ]);
    await supabaseAdmin
      .from("keyset_colors")
      .insert({ keyset_id: id, system_name: colorSystem, color_code: "Example" })
      .throwOnError();

    using stylesheetRequest = createDisposablePromise();
    using stylesheetResponse = createDisposablePromise();
    await page.route("**/extended-colors/v1/123456.css", async (route) => {
      stylesheetRequest.resolve();
      await stylesheetResponse.promise;
      await route.continue();
    });
    await page.clock.install();
    const search = new URLSearchParams({ profiles: JSON.stringify([profile]) });
    const response = await page.goto(`/timeline?${search}`);
    if (!response) throw new Error("Explore document response unavailable.");
    const html = await response.text();
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head.match(/href="\/palettes\/v4\/tonal\/6750a4\.css"/g)).toHaveLength(1);
    await page.getByRole("link", { name: `${profile} Example`, exact: true }).click();
    await stylesheetRequest.promise;
    await expect(page.getByRole("heading", { name: `${profile} Example`, level: 1 })).toBeVisible();
    await expect(
      page
        .locator('head > link[rel="preload"][as="style"][href="/extended-colors/v1/123456.css"]')
        .first(),
    ).toBeAttached();
    const coloursHeading = page.getByRole("heading", { name: "Colours", level: 2 });
    await expect(coloursHeading).toBeVisible();
    await expect(page.getByRole("heading", { name: colorSystem, level: 3 })).toBeVisible();
    await expect(page.getByText("Example", { exact: true })).toBeVisible();
    const colourSection = coloursHeading.locator("xpath=..");
    const pendingLayout = await colourSection.boundingBox();
    if (!pendingLayout) throw new Error("Colour section unavailable.");
    stylesheetResponse.resolve();
    await expect(page.getByText("Example", { exact: true })).toBeVisible();
    await expect.poll(() => colourSection.boundingBox()).toMatchObject(pendingLayout);
    const stylesheet = page.locator(
      'head > link[rel="stylesheet"][href="/palettes/v4/tonal/6750a4.css"]',
    );
    await expect(stylesheet.first()).toHaveCount(1);
    await expect
      .poll(() =>
        stylesheet
          .first()
          .evaluate((link) => link instanceof HTMLLinkElement && Boolean(link.sheet)),
      )
      .toBe(true);

    await supabaseAdmin
      .from("keysets")
      .update({ seed_color: "#b14532" })
      .eq("id", id)
      .throwOnError();
    await page.clock.setSystemTime(Date.now() + 6 * 60 * 1000);
    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
    const refreshedStylesheet = page.locator(
      'link[rel="stylesheet"][href="/palettes/v4/tonal/b14532.css"]',
    );
    await expect(refreshedStylesheet).toHaveCount(1);
    await expect
      .poll(() =>
        refreshedStylesheet.evaluate(
          (link) => link instanceof HTMLLinkElement && Boolean(link.sheet),
        ),
      )
      .toBe(true);
  },
);

catalogueTest(
  "opening a keyset starts at the top and returning restores the results position",
  { tag: "@cross-browser" },
  async ({ page, explorePage, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Scroll ${suffix}`;
    const ids = Array.from({ length: 20 }, (_, index) => `scroll-${suffix}-${index}`);
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
    });
    await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets(
      ids.map((id, index) => ({
        id,
        profile,
        colorway: `Example ${index.toString().padStart(2, "0")}`,
        ic_date: "2020-01-01",
        gb_launch: "2021-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );
    await supabaseAdmin
      .from("keysets")
      .update({ notes: "A detailed description of this keyset.\n\n".repeat(30) })
      .in("id", ids)
      .throwOnError();
    await page.setViewportSize({ width: 1280, height: 650 });
    const search = new URLSearchParams({ profiles: JSON.stringify([profile]) });
    await page.goto(`/archive?${search}`);
    const scroller = explorePage.resultsPane;
    const detailScroller = page.locator(".navigation-rail-layout__content");
    const result = page.getByRole("main").locator('a[href^="/keysets/"]').nth(15);
    await result.scrollIntoViewIfNeeded();
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(400);
    await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    });
    const resultPosition = await scroller.evaluate((element) => element.scrollTop);

    await result.click();
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeInViewport();
    await expect.poll(() => detailScroller.evaluate((element) => element.scrollTop)).toBe(0);

    await page.goBack();
    await expect(page).toHaveURL(/\/archive/);
    await expect
      .poll(async () =>
        Math.abs((await scroller.evaluate((element) => element.scrollTop)) - resultPosition),
      )
      .toBeLessThan(5);
  },
);

catalogueTest(
  "material filters match or exclude a set's own material or its profile's default",
  { tag: "@cross-browser" },
  async ({ page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Material filter ${suffix}`;
    const keysets = [
      { id: `inherited-${suffix}`, colorway: "Inherited", material: null },
      { id: `own-${suffix}`, colorway: "Own", material: "PBT" },
      { id: `other-${suffix}`, colorway: "Other", material: "ABS" },
    ];
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin
        .from("keysets")
        .delete()
        .in(
          "id",
          keysets.map(({ id }) => id),
        )
        .throwOnError();
    });
    await supabaseAdmin
      .from("profiles")
      .insert({ name: profile, default_material: "PBT" })
      .throwOnError();
    await seedKeysets(
      keysets.map((keyset) => ({
        ...keyset,
        profile,
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    const search = new URLSearchParams({ profiles: JSON.stringify([profile]) });
    await page.goto(`/archive?${search}`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: `${profile} ABS Other` })).toBeVisible();

    await page.getByRole("button", { name: "Sort and filter" }).click();
    await new AutocompleteField(page.getByRole("combobox", { name: "Materials" })).choose("PBT");
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL((url) => url.searchParams.get("materials") === '["PBT"]');
    await expect(main.getByRole("heading", { name: `${profile} Inherited` })).toBeVisible();
    await expect(main.getByRole("heading", { name: `${profile} Own` })).toBeVisible();
    await expect(main.getByRole("heading", { name: `${profile} ABS Other` })).toBeHidden();

    await page.getByRole("button", { name: "Exclude Materials" }).click();
    await expect(page).toHaveURL((url) => url.searchParams.get("excludeMaterials") === "true");
    await expect(main.getByRole("heading", { name: `${profile} ABS Other` })).toBeVisible();
    await expect(main.getByRole("heading", { name: `${profile} Inherited` })).toBeHidden();
    await expect(main.getByRole("heading", { name: `${profile} Own` })).toBeHidden();
  },
);

catalogueTest(
  "manufacturers can be filtered or excluded, keeping sets with no known manufacturer",
  async ({ page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Manufacturer filter ${suffix}`;
    const maker = `Maker ${suffix}`;
    const otherMaker = `Other maker ${suffix}`;
    const keysets = [
      { id: `matching-${suffix}`, colorway: "Matching", manufacturer: maker },
      { id: `different-${suffix}`, colorway: "Different", manufacturer: otherMaker },
      { id: `unknown-${suffix}`, colorway: "Unknown", manufacturer: null },
    ];
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
      await supabaseAdmin
        .from("manufacturers")
        .delete()
        .in("name", [maker, otherMaker])
        .throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin
        .from("keysets")
        .delete()
        .in(
          "id",
          keysets.map(({ id }) => id),
        )
        .throwOnError();
    });
    await seedKeysets(
      keysets.map((keyset) => ({
        ...keyset,
        profile,
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    const search = new URLSearchParams({ profiles: JSON.stringify([profile]) });
    await page.goto(`/archive?${search}`);
    const main = page.getByRole("main");
    const matching = main.getByRole("heading", { name: `${profile} Matching` });
    const different = main.getByRole("heading", { name: `${profile} Different` });
    const unknown = main.getByRole("heading", { name: `${profile} Unknown` });
    await expect(unknown).toBeVisible();

    await page.getByRole("button", { name: "Sort and filter" }).click();
    await new AutocompleteField(page.getByRole("combobox", { name: "Manufacturers" })).choose(
      maker,
    );
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(
      (url) => url.searchParams.get("manufacturers") === JSON.stringify([maker]),
    );
    await expect(matching).toBeVisible();
    await expect(different).toBeHidden();
    await expect(unknown).toBeHidden();

    await page.getByRole("button", { name: "Exclude Manufacturers" }).click();
    await expect(page).toHaveURL((url) => url.searchParams.get("excludeManufacturers") === "true");
    await expect(different).toBeVisible();
    await expect(unknown).toBeVisible();
    await expect(matching).toBeHidden();
  },
);

catalogueTest(
  "colours can be excluded, keeping sets with no recorded colours",
  async ({ explorePage, page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Colour exclusion ${suffix}`;
    const system = `System ${suffix}`;
    const code = `Red ${suffix}`;
    const matchingId = `matching-${suffix}`;
    const unrecordedId = `unrecorded-${suffix}`;
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("color_systems").delete().eq("name", system).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin
        .from("keysets")
        .delete()
        .in("id", [matchingId, unrecordedId])
        .throwOnError();
    });
    await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
    await supabaseAdmin.from("color_systems").insert({ name: system }).throwOnError();
    await supabaseAdmin.from("colors").insert({ system_name: system, code }).throwOnError();
    await seedKeysets(
      [
        { id: matchingId, colorway: "Matching" },
        { id: unrecordedId, colorway: "Unrecorded" },
      ].map((keyset) => ({
        ...keyset,
        profile,
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );
    await supabaseAdmin
      .from("keyset_colors")
      .insert({ keyset_id: matchingId, system_name: system, color_code: code })
      .throwOnError();
    await page.setViewportSize({ width: 1440, height: 900 });
    const search = new URLSearchParams({ profiles: JSON.stringify([profile]) });
    await page.goto(`/archive?${search}`);
    const matching = explorePage.main.getByRole("heading", { name: `${profile} Matching` });
    const unrecorded = explorePage.main.getByRole("heading", { name: `${profile} Unrecorded` });
    await expect(unrecorded).toBeVisible();

    await page.getByRole("button", { name: "Sort and filter" }).click();
    await explorePage.coloursField.choose(code);
    await page.keyboard.press("Escape");
    await expect(matching).toBeVisible();
    await expect(unrecorded).toBeHidden();

    await explorePage.excludeColoursButton.click();
    await expect(page).toHaveURL((url) => url.searchParams.get("colourMatch") === "exclude");
    await expect(unrecorded).toBeVisible();
    await expect(matching).toBeHidden();

    await page.reload();
    await expect(unrecorded).toBeVisible();
    await expect(matching).toBeHidden();
    await page.getByRole("button", { name: "Sort and filter" }).click();
    await expect(explorePage.excludeColoursButton).toBePressed();
  },
);

catalogueTest(
  "a card's text starts just below its image",
  { tag: "@cross-browser" },
  async ({ explorePage, page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    // Wide enough for several columns, whose cards put their text below the image.
    await page.setViewportSize({ width: 1440, height: 900 });
    const search = new URLSearchParams({ profiles: JSON.stringify([keyset.profile]) });
    await page.goto(`/archive?${search}`);

    const { image, designer } = explorePage.getCard(keyset.name, testDesigners);
    // The displayed size has to differ from the image's own, which rows must not be sized from.
    await expect
      .poll(() =>
        image.evaluate(
          (element: HTMLImageElement) => element.naturalHeight - element.clientHeight > 50,
        ),
      )
      .toBe(true);
    const imageBox = await image.boundingBox();
    const designerBox = await designer.boundingBox();
    if (!imageBox || !designerBox) throw new Error("Card contents unavailable.");
    const gap = designerBox.y - (imageBox.y + imageBox.height);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(32);
  },
);

test("tab transitions work when the current URL has search parameters", async ({
  page,
  explorePage,
}) => {
  const transitions: Array<Array<string>> = [];
  page.on("console", (message) => {
    if (message.type() !== "debug" || !message.text().startsWith("tab-transition:")) return;
    transitions.push(message.text().slice("tab-transition:".length).split(","));
  });
  await page.addInitScript(() => {
    const startViewTransition = Element.prototype.startViewTransition;
    if (!startViewTransition) throw new Error("Element view transitions are not supported.");
    Element.prototype.startViewTransition = new Proxy(startViewTransition, {
      apply(target, thisArg, args) {
        const transition: ViewTransition = Reflect.apply(target, thisArg, args);
        console.debug(`tab-transition:${[...transition.types].join(",")}`);
        return transition;
      },
    });
  });
  await page.goto("/?view=filtered");
  await expect(page).toHaveURL(/\?view=filtered/);
  await explorePage.getTab("live").select();
  await expect
    .poll(() => transitions)
    .toContainEqual(expect.arrayContaining(["tabs-navigation", "tabs-forward"]));
  await page.goBack();
  await expect(page).toHaveURL(/\?view=filtered/);
  await expect
    .poll(() => transitions)
    .toContainEqual(expect.arrayContaining(["tabs-navigation", "tabs-backward"]));
});

catalogueTest(
  "long Explore results slide between tabs without capturing oversized scopes",
  async ({ page, supabaseAdmin, testStack }) => {
    const search = await seedLongResults({ supabaseAdmin, testStack });
    const transitions: Array<Array<string>> = [];
    const captures: Array<{ type: string; name: string; height: number; viewport: number }> = [];
    page.on("console", (message) => {
      if (message.text().startsWith("explore-transition:")) {
        transitions.push(JSON.parse(message.text().slice("explore-transition:".length)));
      }
      if (message.text().startsWith("explore-capture:")) {
        captures.push(JSON.parse(message.text().slice("explore-capture:".length)));
      }
    });
    await page.addInitScript(() => {
      const startViewTransition = Element.prototype.startViewTransition;
      if (!startViewTransition) throw new Error("Element view transitions are not supported.");
      Element.prototype.startViewTransition = new Proxy(startViewTransition, {
        apply(target, scope: Element, args) {
          const options = args[0];
          const type = options.types?.find((value: string) =>
            ["tabs-navigation", "keyset-results"].includes(value),
          );
          if (type) {
            const update = options.update;
            args[0] = {
              ...options,
              update: () => {
                console.debug(
                  `explore-capture:${JSON.stringify({
                    type,
                    name: getComputedStyle(scope).viewTransitionName,
                    height: scope.getBoundingClientRect().height,
                    viewport: innerHeight,
                  })}`,
                );
                return update?.();
              },
            };
          }
          const transition: ViewTransition = Reflect.apply(target, scope, args);
          if (transition.types.has("tabs-navigation")) {
            void transition.ready.then(() => {
              const snapshots = scope
                .getAnimations({ subtree: true })
                .flatMap((animation) =>
                  animation instanceof CSSAnimation && animation.effect instanceof KeyframeEffect
                    ? [`${animation.effect.pseudoElement}:${animation.animationName}`]
                    : [],
                );
              console.debug(`explore-transition:${JSON.stringify(snapshots)}`);
            });
          }
          return transition;
        },
      });
    });
    await page.goto(`/timeline?${search}`);
    await expect.poll(() => page.getByRole("article").count()).toBeGreaterThan(20);
    await page.getByRole("link", { name: "Archive", exact: true }).click();
    await expect(page).toHaveURL(/\/archive/);
    await expect.poll(() => transitions.length).toBe(1);
    expect(transitions[0]).toContain("::view-transition-old(match-element):tabs-panel-slide-out");
    expect(transitions[0]?.some((name) => name.includes("::view-transition-old(keyset-"))).toBe(
      false,
    );
    expect(transitions[0]?.some((name) => name.includes("::view-transition-old(tabs-panel)"))).toBe(
      false,
    );
    await expect
      .poll(() => captures.find((capture) => capture.type === "tabs-navigation"))
      .toEqual(expect.objectContaining({ name: "none" }));
    const tabCapture = captures.find((capture) => capture.type === "tabs-navigation");
    expect(tabCapture!.height).toBeGreaterThan(tabCapture!.viewport);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByRole("article").first()).toBeVisible();
    await page.getByRole("button", { name: "Sort and filter" }).click();
    await page
      .getByRole("dialog", { name: "Sort and filter" })
      .getByRole("button", { name: "Z-A" })
      .click();
    await expect
      .poll(() => captures.find((capture) => capture.type === "keyset-results"))
      .toEqual(expect.objectContaining({ name: "none" }));
    const resultsCapture = captures.find((capture) => capture.type === "keyset-results");
    expect(resultsCapture!.height).toBeGreaterThan(resultsCapture!.viewport);
  },
);

catalogueTest(
  "tab changes capture only visible results and open the next tab at the top",
  async ({ page, explorePage, supabaseAdmin, testStack }) => {
    const search = await seedLongResults({ supabaseAdmin, testStack });
    const snapshots: Array<{ old: number; new: number }> = [];
    page.on("console", (message) => {
      if (!message.text().startsWith("tab-snapshots:")) return;
      snapshots.push(JSON.parse(message.text().slice("tab-snapshots:".length)));
    });
    await page.addInitScript(() => {
      const startViewTransition = Element.prototype.startViewTransition;
      if (!startViewTransition) throw new Error("Element view transitions are not supported.");
      Element.prototype.startViewTransition = new Proxy(startViewTransition, {
        apply(target, scope: Element, args) {
          const transition: ViewTransition = Reflect.apply(target, scope, args);
          if (transition.types.has("tabs-navigation")) {
            void transition.ready.then(() => {
              const slides = scope
                .getAnimations({ subtree: true })
                .flatMap((animation) =>
                  animation instanceof CSSAnimation ? [animation.animationName] : [],
                );
              const count = (name: string) => slides.filter((slide) => slide === name).length;
              console.debug(
                `tab-snapshots:${JSON.stringify({
                  old: count("tabs-panel-slide-out"),
                  new: count("tabs-panel-slide-in"),
                })}`,
              );
            });
          }
          return transition;
        },
      });
    });
    await page.goto(`/timeline?${search}`);
    await expect.poll(() => page.getByRole("article").count()).toBeGreaterThan(20);
    const results = await page.getByRole("article").count();
    const scroller = explorePage.resultsPane;
    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight / 2;
    });
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    const visible = await page.getByRole("article").evaluateAll(
      (articles) =>
        articles.filter((article) => {
          const { top, bottom } = article.getBoundingClientRect();
          return bottom > 0 && top < innerHeight;
        }).length,
    );
    expect(visible).toBeLessThan(results);

    await page.getByRole("link", { name: "Archive", exact: true }).click();
    await expect(page).toHaveURL(/\/archive/);
    await expect.poll(() => snapshots.length).toBe(1);
    expect(snapshots[0]!.old).toBeGreaterThan(0);
    expect(snapshots[0]!.old).toBeLessThanOrEqual(visible);
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBe(0);

    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight / 2;
    });
    await page.goBack();
    await expect(page).toHaveURL(/\/timeline/);
    await expect.poll(() => snapshots.length).toBe(2);
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBe(0);
  },
);

catalogueTest(
  "opening and leaving a keyset captures only that keyset's card pieces",
  async ({ page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Pieces ${suffix}`;
    // A keyset whose ID extends the opened one shares its encoded name as a prefix.
    const openedId = `pieces-${suffix}`;
    const ids = [openedId, `${openedId}x`];
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
    });
    await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets(
      ids.map((id, index) => ({
        id,
        profile,
        colorway: index === 0 ? "Opened" : "Extended",
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );
    const captures: Array<Array<string>> = [];
    page.on("console", (message) => {
      if (!message.text().startsWith("detail-snapshots:")) return;
      captures.push(JSON.parse(message.text().slice("detail-snapshots:".length)));
    });
    await page.addInitScript(() => {
      // The proxy retains the original receiver.
      // oxlint-disable-next-line typescript/unbound-method
      document.startViewTransition = new Proxy(document.startViewTransition, {
        apply(target, receiver: Document, args) {
          const transition: ViewTransition = Reflect.apply(target, receiver, args);
          void transition.ready.then(() => {
            const names = document.documentElement
              .getAnimations({ subtree: true })
              .flatMap((animation) =>
                animation.effect instanceof KeyframeEffect && animation.effect.pseudoElement
                  ? [animation.effect.pseudoElement]
                  : [],
              )
              .flatMap((pseudo) => {
                const name = /^::view-transition-(?:old|new)\((keyset-.+)\)$/.exec(pseudo)?.[1];
                return name ? [name] : [];
              });
            console.debug(`detail-snapshots:${JSON.stringify([...new Set(names)])}`);
          });
          return transition;
        },
      });
    });
    const search = new URLSearchParams({ profiles: JSON.stringify([profile]) });
    await page.goto(`/archive?${search}`);
    await expect(page.getByRole("main").locator('a[href^="/keysets/"]')).toHaveCount(2);
    await page.getByRole("heading", { name: `${profile} Opened` }).click();
    await expect(page).toHaveURL(/\/keysets\//);
    await expect.poll(() => captures.length).toBe(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/archive/);
    await expect.poll(() => captures.length).toBe(2);

    for (const names of captures) {
      expect(names.length).toBeGreaterThan(0);
      const keysets = new Set(
        names.map((name) => name.replace(/-(?:media|name|designer|period|live)(?:-\d+)?$/, "")),
      );
      expect(keysets.size).toBe(1);
    }
  },
);

catalogueTest(
  "sorting keeps the current results visible until the new order loads",
  async ({ page, supabaseAdmin, testStack }) => {
    const search = await seedLongResults({ supabaseAdmin, testStack });
    const requestStarted = Promise.withResolvers<void>();
    const response = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    await page.route("**/rest/v1/rpc/keyset_results*", async (route) => {
      const request = route.request().postDataJSON();
      if (request.p_sort_dir === "desc") {
        requestStarted.resolve();
        await response.promise;
      }
      await route.continue();
    });
    await page.goto(`/timeline?${search}`);
    await expect(page.getByRole("article").first()).toBeVisible();
    await page.getByRole("button", { name: "Sort and filter" }).click();
    await page.getByRole("button", { name: "Newest", exact: true }).click();
    await requestStarted.promise;
    await expect(page.locator("article").first()).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Updating sort order" })).toHaveCount(
      1,
    );
    await expect(page.getByRole("progressbar", { name: "Loading sets" })).toHaveCount(0);
    response.resolve();
    await expect(page.getByRole("status").filter({ hasText: "Updating sort order" })).toHaveCount(
      0,
    );
    await expect(page.getByRole("article").first()).toBeVisible();
  },
);

catalogueTest(
  "switching to a tab that is still loading shows its loading indicator instead of the previous tab",
  async ({ page, supabaseAdmin, testStack }) => {
    const search = await seedLongResults({ supabaseAdmin, testStack });
    const requestStarted = Promise.withResolvers<void>();
    const response = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    await page.route("**/rest/v1/rpc/keyset_results*", async (route) => {
      if (route.request().postDataJSON()?.p_tab === "archive") {
        requestStarted.resolve();
        await response.promise;
      }
      await route.continue();
    });
    await page.goto(`/timeline?${search}`);
    const previousResult = page.getByRole("article").first();
    await expect(previousResult).toBeVisible();
    // Hovering starts an intent preload, which the navigation adopts.
    const archive = page.getByRole("link", { name: "Archive", exact: true });
    await archive.hover();
    await requestStarted.promise;
    await archive.click();
    await expect(page).toHaveURL(/\/archive/);
    await expect(page.getByRole("progressbar", { name: "Loading sets" })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
    response.resolve();
    await expect(page.getByRole("article").first()).toBeVisible();
  },
);

catalogueTest(
  "switching to a tab whose preload failed fetches its results again",
  async ({ page, supabaseAdmin, testStack }) => {
    const search = await seedLongResults({ supabaseAdmin, testStack });
    let archiveRequests = 0;
    const preloadFailed = Promise.withResolvers<void>();
    await page.route("**/rest/v1/rpc/keyset_results*", async (route) => {
      // The results query retries once, so the preload fails only after two failed requests.
      if (route.request().postDataJSON()?.p_tab === "archive" && archiveRequests < 2) {
        archiveRequests += 1;
        await route.fulfill({ status: 500, json: { message: "Unavailable" } });
        if (archiveRequests === 2) preloadFailed.resolve();
        return;
      }
      await route.continue();
    });
    await page.goto(`/timeline?${search}`);
    await expect(page.getByRole("article").first()).toBeVisible();
    const archive = page.getByRole("link", { name: "Archive", exact: true });
    await archive.hover();
    await preloadFailed.promise;
    await archive.click();
    await expect(page).toHaveURL(/\/archive/);
    await expect(page.getByRole("article").first()).toBeVisible();
  },
);

test(
  "filters remain available alongside the explore views",
  { tag: "@cross-browser" },
  async ({ explorePage, appBar, page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await explorePage.goto();
    const filters = appBar.banner.getByRole("button", { name: "Sort and filter" });
    await expect(appBar.banner.getByRole("button", { name: "Sort", exact: true })).toHaveCount(0);
    await filters.click();
    const sheet = page.getByRole("dialog", { name: "Sort and filter" });
    await expect(sheet.getByRole("heading", { name: "Sort", exact: true })).toBeVisible();
    await expect(sheet.getByRole("combobox", { name: "Sort by" })).toHaveValue("Group-buy launch");
    await expect(sheet.getByRole("combobox", { name: "Group by" })).toHaveValue("Group-buy month");
    await expect(sheet.getByRole("heading", { name: "Filters" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Favourites" })).toHaveCount(0);
    await expect(sheet.getByRole("combobox", { name: "Profiles" })).toHaveValue("Any");
    await explorePage.getTab("live").select();
    await expect(sheet).toBeVisible();
    await filters.click();
    await expect(sheet).toBeHidden();
    await filters.click();
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
  },
);

test("filter options load before the filters are opened", async ({ explorePage, page }) => {
  const options = page.waitForResponse((response) => response.url().includes("/rest/v1/profiles"));
  await explorePage.goto();
  await expect(options).resolves.toBeTruthy();
});

test("profile filters persist across tabs and reloads", async ({ explorePage, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/?${new URLSearchParams({ profiles: JSON.stringify(["Old profile"]) })}`);
  await expect(page.getByRole("heading", { name: "No matching sets" })).toBeVisible();
  await explorePage.getTab("archive").select();
  await page.reload();
  await expect(page.getByRole("heading", { name: "No matching sets" })).toBeVisible();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await expect(sheet.getByRole("combobox", { name: "Profiles" })).toHaveValue("Old profile");
  await sheet.getByRole("button", { name: "Clear Profiles" }).click();
  await expect(page).toHaveURL((url) => !url.searchParams.has("profiles"));
});

catalogueTest(
  "designer filters persist across tabs and reloads",
  async ({ page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID().replaceAll("-", "");
    const profile = `Designer UI ${suffix}`;
    const designer = `designer-ui-${suffix}`;
    const otherDesigner = `designer-ui-other-${suffix}`;
    const selectedId = `designer-ui-selected-${suffix}`;
    const otherId = `designer-ui-other-${suffix}`;
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().in("id", [selectedId, otherId]).throwOnError();
      await supabaseAdmin
        .from("designers")
        .delete()
        .in("username", [designer, otherDesigner])
        .throwOnError();
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
    await supabaseAdmin
      .from("designers")
      .insert([{ username: designer }, { username: otherDesigner }])
      .throwOnError();
    await seedKeysets([
      {
        id: selectedId,
        profile,
        colorway: "Selected",
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: [designer],
      },
      {
        id: otherId,
        profile,
        colorway: "Not selected",
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: [otherDesigner],
      },
    ]);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/archive");
    await page.getByRole("button", { name: "Sort and filter" }).click();
    const sheet = page.getByRole("dialog", { name: "Sort and filter" });
    const designers = sheet.getByRole("combobox", { name: "Designers" });
    await new AutocompleteField(designers).choose(designer);
    await page.keyboard.press("Escape");

    await expect(page.getByRole("heading", { name: `${profile} Selected` })).toBeVisible();
    await expect(page.getByRole("heading", { name: `${profile} Not selected` })).toHaveCount(0);
    await expect(page).toHaveURL(
      (url) => url.searchParams.get("designers") === JSON.stringify([designer]),
    );
    await page.getByRole("link", { name: "Live", exact: true }).click();
    await expect(page).toHaveURL((url) => url.searchParams.has("designers"));
    await page.getByRole("link", { name: "Archive", exact: true }).click();
    await page.reload();

    await page.getByRole("button", { name: "Sort and filter" }).click();
    await expect(
      page.getByRole("dialog", { name: "Sort and filter" }).getByRole("combobox", {
        name: "Designers",
      }),
    ).toHaveValue(designer);
    await expect(page.getByRole("heading", { name: `${profile} Selected` })).toBeVisible();
    await expect(page.getByRole("heading", { name: `${profile} Not selected` })).toHaveCount(0);
  },
);

test("stale and malformed filter selections remain editable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const search = new URLSearchParams({
    profiles: JSON.stringify(["Old profile", "", "Old profile", " "]),
    cherry: "true",
    regions: JSON.stringify(["Old region", "", "Old region"]),
    vendors: JSON.stringify(["Old vendor", "", "Old vendor"]),
    designers: JSON.stringify(["Old designer", "", "Old designer"]),
    materials: "[]",
  });
  await page.goto(`/archive?${search}`);
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  const profiles = sheet.getByRole("combobox", { name: "Profiles" });
  const regions = sheet.getByRole("combobox", { name: "Regions" });
  const vendors = sheet.getByRole("combobox", { name: "Vendors" });
  const designers = sheet.getByRole("combobox", { name: "Designers" });
  await expect(profiles).toHaveValue("Old profile");
  await expect(sheet.getByRole("button", { name: "Any Cherry" })).toBePressed();
  await expect(regions).toHaveValue("Old region");
  await expect(vendors).toHaveValue("Old vendor");
  await expect(designers).toHaveValue("Old designer");
  await expect(sheet.getByRole("combobox", { name: "Materials" })).toHaveValue("Any");

  await new AutocompleteField(profiles).choose("Old profile");
  await page.keyboard.press("Escape");
  await expect(profiles).toHaveValue("Any");
  await expect(page).toHaveURL(
    (url) => !url.searchParams.has("profiles") && !url.searchParams.has("cherry"),
  );

  await sheet.getByRole("button", { name: "Clear Regions" }).click();
  await sheet.getByRole("button", { name: "Clear Vendors" }).click();
  await sheet.getByRole("button", { name: "Clear Designers" }).click();
  await expect(regions).toHaveValue("Any");
  await expect(vendors).toHaveValue("Any");
  await expect(designers).toHaveValue("Any");
  await expect(page).toHaveURL(
    (url) =>
      !url.searchParams.has("regions") &&
      !url.searchParams.has("vendors") &&
      !url.searchParams.has("designers"),
  );
});

test("profile, material, manufacturer, designer, region, and vendor exclusion modes persist across tabs and reloads", async ({
  explorePage,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await explorePage.goto();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });

  await sheet
    .getByRole("group", { name: "Profiles selection mode" })
    .getByRole("button", { name: "Exclude" })
    .click();
  await sheet
    .getByRole("group", { name: "Materials selection mode" })
    .getByRole("button", { name: "Exclude" })
    .click();
  await sheet
    .getByRole("group", { name: "Manufacturers selection mode" })
    .getByRole("button", { name: "Exclude" })
    .click();
  await sheet
    .getByRole("group", { name: "Designers selection mode" })
    .getByRole("button", { name: "Exclude" })
    .click();
  await sheet
    .getByRole("group", { name: "Regions selection mode" })
    .getByRole("button", { name: "Exclude" })
    .click();
  await sheet
    .getByRole("group", { name: "Vendors selection mode" })
    .getByRole("button", { name: "Exclude" })
    .click();

  await expect(page).toHaveURL((url) =>
    [
      "excludeProfiles",
      "excludeMaterials",
      "excludeManufacturers",
      "excludeDesigners",
      "excludeRegions",
      "excludeVendors",
    ].every((key) => url.searchParams.get(key) === "true"),
  );
  await explorePage.getTab("live").select();
  await explorePage.getTab("archive").select();
  await page.reload();
  await page.getByRole("button", { name: "Sort and filter" }).click();

  const reloadedSheet = page.getByRole("dialog", { name: "Sort and filter" });
  for (const label of [
    "Profiles",
    "Materials",
    "Manufacturers",
    "Designers",
    "Regions",
    "Vendors",
  ]) {
    await expect(
      reloadedSheet
        .getByRole("group", { name: `${label} selection mode` })
        .getByRole("button", { name: "Exclude" }),
    ).toBePressed();
  }

  await reloadedSheet
    .getByRole("group", { name: "Profiles selection mode" })
    .getByRole("button", { name: "Include" })
    .click();
  await reloadedSheet
    .getByRole("group", { name: "Materials selection mode" })
    .getByRole("button", { name: "Include" })
    .click();
  await reloadedSheet
    .getByRole("group", { name: "Manufacturers selection mode" })
    .getByRole("button", { name: "Include" })
    .click();
  await reloadedSheet
    .getByRole("group", { name: "Designers selection mode" })
    .getByRole("button", { name: "Include" })
    .click();
  await reloadedSheet
    .getByRole("group", { name: "Regions selection mode" })
    .getByRole("button", { name: "Include" })
    .click();
  await reloadedSheet
    .getByRole("group", { name: "Vendors selection mode" })
    .getByRole("button", { name: "Include" })
    .click();
  await expect(page).toHaveURL((url) =>
    [
      "excludeProfiles",
      "excludeMaterials",
      "excludeManufacturers",
      "excludeDesigners",
      "excludeRegions",
      "excludeVendors",
    ].every((key) => !url.searchParams.has(key)),
  );
});

test("Any Cherry persists across tabs and reloads until turned off", async ({
  explorePage,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await explorePage.goto();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await sheet.getByRole("button", { name: "Any Cherry" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("cherry") === "true");
  await explorePage.getTab("archive").select();
  await page.reload();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await expect(sheet.getByRole("button", { name: "Any Cherry" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await sheet.getByRole("button", { name: "Any Cherry" }).click();
  await expect(page).toHaveURL((url) => !url.searchParams.has("cherry"));
});

catalogueTest(
  "a link excluding Cherry profiles leaves them out until the mode changes",
  async ({ page, supabaseAdmin, testStack }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const suffix = crypto.randomUUID();
    const designer = `Cherry exclusion ${suffix}`;
    const cherry = `Cherry ${suffix}`;
    const other = `Other ${suffix}`;
    const ids = [`cherry-exclusion-${suffix}-0`, `cherry-exclusion-${suffix}-1`];
    testStack.defer(async () => {
      await supabaseAdmin.from("designers").delete().eq("username", designer).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().in("name", [cherry, other]).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
    });
    await supabaseAdmin
      .from("profiles")
      .insert([
        { name: cherry, cherry: true },
        { name: other, cherry: false },
      ])
      .throwOnError();
    await seedKeysets(
      [cherry, other].map((profile, index) => ({
        id: ids[index]!,
        profile,
        colorway: "Example",
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: [designer],
      })),
    );

    const search = new URLSearchParams({ cherry: "false", designers: JSON.stringify([designer]) });
    await page.goto(`/archive?${search}`);
    await expect(page.getByRole("heading", { name: `${other} Example` })).toBeVisible();
    await expect(page.getByRole("heading", { name: `${cherry} Example` })).toHaveCount(0);

    await page.getByRole("button", { name: "Sort and filter" }).click();
    const sheet = page.getByRole("dialog", { name: "Sort and filter" });
    const mode = sheet.getByRole("group", { name: "Profiles selection mode" });
    await expect(mode.getByRole("button", { name: "Exclude" })).toBePressed();
    await expect(sheet.getByRole("button", { name: "Any Cherry" })).toBePressed();

    await mode.getByRole("button", { name: "Include" }).click();
    await expect(page).toHaveURL((url) => url.searchParams.get("cherry") === "true");
    await expect(page.getByRole("heading", { name: `${cherry} Example` })).toBeVisible();
    await expect(page.getByRole("heading", { name: `${other} Example` })).toHaveCount(0);
  },
);

test("listing filters persist across tabs and reloads", async ({ explorePage, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const search = new URLSearchParams({
    regions: JSON.stringify(["Old region"]),
    vendors: JSON.stringify(["Old vendor"]),
  });
  await page.goto(`/?${search}`);
  await expect(page.getByRole("heading", { name: "No matching sets" })).toBeVisible();
  await explorePage.getTab("archive").select();
  await page.reload();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await expect(sheet.getByRole("combobox", { name: "Regions" })).toHaveValue("Old region");
  await expect(sheet.getByRole("combobox", { name: "Vendors" })).toHaveValue("Old vendor");
  await sheet.getByRole("button", { name: "Clear Regions" }).click();
  await sheet.getByRole("button", { name: "Clear Vendors" }).click();
  await expect(page).toHaveURL(
    (url) => !url.searchParams.has("regions") && !url.searchParams.has("vendors"),
  );
});

test("shipping filter persists across tabs and reloads", async ({ explorePage, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await explorePage.goto();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await sheet.getByRole("button", { name: "Unshipped" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("shipped") === "false");
  await explorePage.getTab("archive").select();
  await page.reload();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await expect(sheet.getByRole("button", { name: "Unshipped" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await sheet.getByRole("button", { name: "Shipped", exact: true }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("shipped") === "true");
  await sheet.getByRole("button", { name: "Shipped", exact: true }).click();
  await expect(page).toHaveURL((url) => !url.searchParams.has("shipped"));
});

catalogueTest(
  "the standard filter drawer and catalogue scroll independently",
  async ({ page, explorePage, supabaseAdmin, testStack }) => {
    const search = await seedLongResults({ supabaseAdmin, testStack });
    await page.setViewportSize({ width: 1440, height: 650 });
    await page.goto(`/archive?${search}`);
    await page.getByRole("button", { name: "Sort and filter" }).click();
    const sheet = page.getByRole("dialog", { name: "Sort and filter" });
    const body = sheet.locator(".side-sheet__body");
    const pageScroller = explorePage.resultsPane;
    await expect(sheet.getByRole("combobox", { name: "Vendors" })).toBeAttached();
    await expect(sheet).toBeVisible();
    await body.hover();
    await page.mouse.wheel(0, 800);
    await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await pageScroller.evaluate((element) => element.scrollTop)).toBe(0);
    const vendors = sheet.getByRole("combobox", { name: "Vendors" });
    await vendors.scrollIntoViewIfNeeded();
    await expect(vendors).toBeInViewport();
    await page.getByRole("main").hover({ position: { x: 30, y: 200 } });
    await page.mouse.wheel(0, 700);
    await expect
      .poll(() => pageScroller.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    await expect(sheet.getByRole("button", { name: "Close" })).toBeInViewport();
    await expect(sheet.getByRole("combobox", { name: "Vendors" })).toBeInViewport();
  },
);

test("Explore uses each tab's defaults when the URL has no sort overrides", async ({
  explorePage,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await explorePage.goto();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  const cases = [
    { tab: "calendar", sort: "Group-buy launch", group: "Group-buy month", order: "Oldest" },
    { tab: "live", sort: "Group-buy launch", group: "Group-buy month", order: "Oldest" },
    { tab: "timeline", sort: "Group-buy launch", group: "Group-buy month", order: "Oldest" },
    { tab: "previous", sort: "Group-buy launch", group: "Group-buy month", order: "Newest" },
    { tab: "ic", sort: "IC date", group: "IC month", order: "Newest" },
    { tab: "archive", sort: "Name", group: "Profile", order: "A-Z" },
  ] as const;
  for (const { tab, sort, group, order } of cases) {
    await test.step(tab, async () => {
      await explorePage.getTab(tab).select();
      await expect(sheet.getByRole("combobox", { name: "Sort by" })).toHaveValue(sort);
      await expect(sheet.getByRole("combobox", { name: "Group by" })).toHaveValue(group);
      await expect(sheet.getByRole("button", { name: order })).toBePressed();
      await expect(page).toHaveURL((url) => url.search === "");
    });
  }
  await page.goBack();
  await expect(sheet.getByRole("combobox", { name: "Sort by" })).toHaveValue("IC date");
  await page.reload();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await expect(sheet.getByRole("combobox", { name: "Sort by" })).toHaveValue("IC date");
  await expect(sheet.getByRole("combobox", { name: "Group by" })).toHaveValue("IC month");
});

test("Explore sorting and grouping persist in the URL across tabs and reloads", async ({
  explorePage,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?view=filtered");
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  const sort = sheet.getByRole("combobox", { name: "Sort by" });
  const grouping = sheet.getByRole("combobox", { name: "Group by" });
  await grouping.click();
  await page.getByRole("option", { name: "None", exact: true }).click();
  await sheet.getByRole("button", { name: "Newest" }).click();
  await expect(page).toHaveURL("/?view=filtered&groupBy=none&sortDir=desc");
  await expect(grouping).toHaveValue("None");
  await sort.click();
  await page.getByRole("option", { name: "Designer", exact: true }).click();
  await expect(page).toHaveURL("/?view=filtered&sortBy=designer");
  await expect(grouping).toHaveValue("Designer");
  await grouping.click();
  await page.getByRole("option", { name: "None", exact: true }).click();
  await expect(page).toHaveURL("/?view=filtered&sortBy=designer&groupBy=none");
  await sheet.getByRole("button", { name: "Z-A" }).click();
  await expect(page).toHaveURL("/?view=filtered&sortBy=designer&groupBy=none&sortDir=desc");
  await expect(grouping).toHaveValue("None");
  await explorePage.getTab("live").select();
  await expect(page).toHaveURL("/live?view=filtered&sortBy=designer&groupBy=none&sortDir=desc");
  await expect(sheet).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await expect(sort).toHaveValue("Designer");
  await expect(grouping).toHaveValue("None");
  await expect(sheet.getByRole("button", { name: "Z-A" })).toBePressed();
  await page.goBack();
  await expect(page).toHaveURL("/?view=filtered&sortBy=designer&groupBy=none&sortDir=desc");
  await expect(sort).toHaveValue("Designer");
  await sort.click();
  await page.getByRole("option", { name: "Group-buy launch", exact: true }).click();
  await expect(page).toHaveURL("/?view=filtered");
  await expect(grouping).toHaveValue("Group-buy month");
  await expect(sheet.getByRole("button", { name: "Oldest" })).toBePressed();
  await sort.click();
  await page.getByRole("option", { name: "Name", exact: true }).click();
  await expect(page).toHaveURL("/?view=filtered&sortBy=name");
  await expect(grouping).toHaveValue("Profile");
  await explorePage.getTab("previous").select();
  await expect(sort).toHaveValue("Name");
  await expect(sheet.getByRole("button", { name: "A-Z" })).toBePressed();
});

catalogueTest(
  "sets sort and group by when they were added and last updated",
  async ({ explorePage, page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Dates ${suffix}`;
    const set = { profile, ic_date: "2020-01-01", thumbnail: "", details: "" };
    const keysets = [
      // Added in the last hour of January in UTC, before being updated most recently.
      { colorway: "First", created_at: "2026-01-31T23:30:00Z", updated_at: "2026-05-20T12:00:00Z" },
      {
        colorway: "Second",
        created_at: "2026-02-01T00:30:00Z",
        updated_at: "2026-04-02T12:00:00Z",
      },
      { colorway: "Third", created_at: "2026-02-10T12:00:00Z", updated_at: "2026-04-01T12:00:00Z" },
    ].map((dates) => ({
      ...set,
      ...dates,
      id: `dates-${suffix}-${dates.colorway}`,
      designers: testDesigners,
    }));
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().eq("profile", profile).throwOnError();
    });
    await seedKeysets(keysets);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/archive?${new URLSearchParams({ profiles: JSON.stringify([profile]) })}`);
    await explorePage.filtersButton.click();

    await explorePage.sortField.choose(sortCopy.sort.added);
    await expect(explorePage.groupField.combobox).toHaveValue(sortCopy.grouping.added);
    await expect(explorePage.resultHeadings).toHaveText([
      "February 2026 (2)",
      `${profile} Third`,
      `${profile} Second`,
      "January 2026 (1)",
      `${profile} First`,
    ]);
    await expect(explorePage.getCard(`${profile} First`, testDesigners).root).toContainText(
      cardCopy.added("31 Jan 2026"),
    );

    await explorePage.sortField.choose(sortCopy.sort.updated);
    await expect(explorePage.groupField.combobox).toHaveValue(sortCopy.grouping.updated);
    await expect(explorePage.resultHeadings).toHaveText([
      "May 2026 (1)",
      `${profile} First`,
      "April 2026 (2)",
      `${profile} Second`,
      `${profile} Third`,
    ]);
    await expect(explorePage.getCard(`${profile} First`, testDesigners).root).toContainText(
      cardCopy.updated("20 May 2026"),
    );
  },
);

test("Explore validates deep-linked sort and grouping selections", async ({ page }) => {
  await page.goto("/ic?sortBy=ic_date&sortDir=desc&groupBy=profile");
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await expect(sheet.getByRole("combobox", { name: "Sort by" })).toHaveValue("IC date");
  await expect(sheet.getByRole("combobox", { name: "Group by" })).toHaveValue("Profile");
  await expect(sheet.getByRole("button", { name: "Newest" })).toBePressed();
  await page.goto("/live?sortBy=unknown&groupBy=unknown");
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await expect(sheet.getByRole("combobox", { name: "Sort by" })).toHaveValue("Group-buy launch");
  await expect(sheet.getByRole("combobox", { name: "Group by" })).toHaveValue("Group-buy month");
  await expect(sheet.getByRole("button", { name: "Oldest" })).toBePressed();
});

test("Explore marks changed sort settings and resets to the current tab's defaults", async ({
  explorePage,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/previous?view=filtered&sortDir=desc&groupBy=gb_launch");
  const filter = page.getByRole("button", { name: "Sort and filter" });
  await expect(filter).toHaveAccessibleDescription("");
  await filter.click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  const sort = sheet.getByRole("combobox", { name: "Sort by" });
  const grouping = sheet.getByRole("combobox", { name: "Group by" });
  const reset = sheet.getByRole("button", { name: "Reset", exact: true });
  await expect(reset).toBeDisabled();
  await sort.click();
  await page.getByRole("option", { name: "Name", exact: true }).click();
  await expect(filter).toHaveAccessibleDescription("Sort settings changed");
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(page).toHaveURL("/previous?view=filtered");
  await expect(sheet).toBeVisible();
  await expect(sort).toHaveValue("Group-buy launch");
  await expect(grouping).toHaveValue("Group-buy month");
  await expect(sheet.getByRole("button", { name: "Newest" })).toBePressed();
  await expect(filter).toHaveAccessibleDescription("");
  await expect(reset).toBeDisabled();
  await grouping.click();
  await page.getByRole("option", { name: "None", exact: true }).click();
  await expect(filter).toHaveAccessibleDescription("Sort settings changed");
  await reset.click();
  await expect(grouping).toHaveValue("Group-buy month");
  await expect(filter).toHaveAccessibleDescription("");
  await sheet.getByRole("button", { name: "Oldest" }).click();
  await expect(filter).toHaveAccessibleDescription("Sort settings changed");
  await explorePage.getTab("live").select();
  await expect(filter).toHaveAccessibleDescription("");
  await expect(reset).toBeDisabled();
});

test(
  "the filters sheet closes with Escape on smaller screens",
  { tag: "@cross-browser" },
  async ({ explorePage, appBar, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await explorePage.goto();
    const filters = appBar.banner.getByRole("button", { name: "Sort and filter" });
    // Safari only focuses a button when it is used from the keyboard.
    await filters.press("Enter");
    const sheet = page.getByRole("dialog", { name: "Sort and filter" });
    await expect(sheet.getByRole("heading", { name: "Filters" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(filters).toBeFocused();
  },
);

test("leaving Explore closes the filters sheet", async ({
  explorePage,
  navigationBar,
  page,
  searchPage,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await explorePage.goto();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await expect(page.getByRole("dialog", { name: "Sort and filter" })).toBeVisible();
  await navigationBar.getLink("Search").click();
  // Returning before Search opens cancels the navigation, which rightly keeps the sheet open.
  await expect(searchPage.search).toBeFocused();
  await navigationBar.getLink("Explore").click();
  await expect(page.getByRole("dialog", { name: "Sort and filter" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Sort and filter" })).not.toBeExpanded();
});

test("a snackbar remains visible when navigating between Search and Explore", async ({
  navigationBar,
  page,
}) => {
  await page.route("**/rest/v1/rpc/keyset_results*", (route) => route.fulfill({ json: [] }));
  await page.addInitScript(() => {
    // The original receiver is retained below.
    // oxlint-disable-next-line typescript/unbound-method
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "keycaplendar.search-history") throw new Error("Storage is unavailable");
      return setItem.call(this, key, value);
    };
  });
  await page.goto("/search");
  const search = page.getByRole("searchbox", { name: "Search keysets" });
  await search.fill("Peach");
  await search.press("Enter");
  await expect(page).toHaveURL((url) => url.searchParams.get("query") === "Peach");
  const message = page.getByText("Search history could not be saved or loaded on this device.");
  await expect(message).toBeVisible();
  await navigationBar.getLink("Explore").click();
  await expect(page.getByRole("heading", { name: "No current or upcoming sets" })).toBeVisible();
  await expect(message).toBeVisible();
  await navigationBar.getLink("Search").click();
  await expect(message).toBeVisible();
});

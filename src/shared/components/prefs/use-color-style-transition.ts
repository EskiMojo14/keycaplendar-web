import { useDebouncer } from "@tanstack/react-pacer";
import { useState } from "react";
import { flushSync, preload } from "react-dom";

import type { ColorStylePreference } from "#/shared/constants/preferences";
import {
  harmonizedColorsHref,
  paletteLink,
  parsePaletteSelector,
} from "#/shared/lib/palette/palette-link";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import { useColorStyle, useSeedColor } from "./context";
import * as copy from "./copy";
import { sitePalette } from "./site-palette";
import {
  beginPaletteChange,
  loadStylesheet,
  revealPaletteChange,
} from "./use-seed-color-transition";

function isOnScreen(element: Element) {
  const { top, bottom, left, right } = element.getBoundingClientRect();
  return bottom > 0 && top < innerHeight && right > 0 && left < innerWidth;
}

/** Finds links by the path they were rendered with, so both arguments must be paths. */
const findStylesheet = (path: string) =>
  document.querySelector<HTMLLinkElement>(`link[rel="stylesheet"][href="${CSS.escape(path)}"]`);

interface NestedStylesheet {
  path: string;
  /** The precedence of the link it replaces, which React suspends on when it has one. */
  precedence?: string;
}

/**
 * The stylesheets that the page's nested palettes, such as keyset cards, need in another style.
 * Palettes that are off screen load once the style changes, unless React would hide their content
 * to wait for them.
 */
function nestedStylesheets(current: ColorStylePreference, next: ColorStylePreference) {
  const stylesheets = new Map<string, NestedStylesheet>();
  const add = (path: string, replaced?: HTMLLinkElement | null) => {
    stylesheets.set(path, { path, precedence: replaced?.dataset.precedence });
  };
  for (const element of document.body.querySelectorAll<HTMLElement>("[data-palette]")) {
    const seeds = parsePaletteSelector(element.dataset.palette ?? "");
    if (!seeds) continue;
    const palette = findStylesheet(paletteLink({ ...seeds, style: current }).href);
    if (palette?.dataset.precedence === undefined && !isOnScreen(element)) continue;
    add(paletteLink({ ...seeds, style: next }).href, palette);
    const harmonized = findStylesheet(harmonizedColorsHref({ ...seeds, style: current }));
    if (harmonized) add(harmonizedColorsHref({ ...seeds, style: next }), harmonized);
  }
  return [...stylesheets.values()];
}

/**
 * Changes the colour style once the palettes on screen have loaded in it, so that they all change
 * together. Only the site's own palette is essential: a card without one keeps the site's colours
 * until its stylesheet loads.
 */
export function useColorStyleTransition() {
  const { colorStyle, setColorStyle } = useColorStyle();
  const { seedColor, accentColor, preservePrimaryChroma } = useSeedColor();
  const dispatch = useAppDispatch();
  const [pendingStyle, setPendingStyle] = useState<ColorStylePreference>();

  // A later change may already have chosen another style.
  const clearPending = (style: ColorStylePreference) =>
    setPendingStyle((current) => (current === style ? undefined : current));

  function stylesheets(style: ColorStylePreference) {
    const site = sitePalette({ seedColor, accentColor, preservePrimaryChroma, colorStyle: style });
    const optional = nestedStylesheets(colorStyle, style);
    if (site) optional.push({ path: site.harmonizedHref });
    return { required: site?.href, optional };
  }

  // Wait for the pointer to settle, as passing over every style would request all their palettes.
  const preloadStyle = useDebouncer(
    (style: ColorStylePreference) => {
      const { required, optional } = stylesheets(style);
      if (required) preload(required, { as: "style" });
      for (const { path } of optional) preload(path, { as: "style" });
    },
    { wait: 100 },
  );

  async function applyStyle(style: ColorStylePreference, origin: HTMLElement) {
    const isLatest = beginPaletteChange();
    setPendingStyle(style);
    preloadStyle.cancel();
    const { required, optional } = stylesheets(style);
    try {
      await Promise.all([
        required && loadStylesheet(required),
        ...optional.map(({ path, precedence }) =>
          loadStylesheet(path, precedence).catch((error: unknown) => {
            console.error("Could not load a palette in the new colour style.", error);
          }),
        ),
      ]);
      if (!isLatest()) {
        clearPending(style);
        return;
      }
      await revealPaletteChange(origin, () => {
        clearPending(style);
        if (isLatest()) setColorStyle(style);
      });
    } catch (error) {
      flushSync(() => clearPending(style));
      if (!isLatest()) return;
      console.error("Could not apply colour style.", error);
      dispatch(showSnackbar({ message: copy.applyStyleError, sound: "error" }));
    }
  }

  return {
    selectedStyle: pendingStyle ?? colorStyle,
    applyStyle,
    preloadStyle: preloadStyle.maybeExecute,
    cancelPreload: preloadStyle.cancel,
  };
}

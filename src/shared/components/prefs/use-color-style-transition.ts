import { useState } from "react";
import { flushSync } from "react-dom";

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

/**
 * The stylesheets that the page's nested palettes, such as keyset cards, need in another style.
 * Palettes that are off screen load once the style changes, unless React would hide their content
 * to wait for them.
 */
function nestedStylesheets(current: ColorStylePreference, next: ColorStylePreference) {
  const paths = new Set<string>();
  for (const element of document.body.querySelectorAll<HTMLElement>("[data-palette]")) {
    const seeds = parsePaletteSelector(element.dataset.palette ?? "");
    if (!seeds) continue;
    const suspends = findStylesheet(paletteLink({ ...seeds, style: current }).href)?.hasAttribute(
      "data-precedence",
    );
    if (!suspends && !isOnScreen(element)) continue;
    paths.add(paletteLink({ ...seeds, style: next }).href);
    if (findStylesheet(harmonizedColorsHref({ ...seeds, style: current }))) {
      paths.add(harmonizedColorsHref({ ...seeds, style: next }));
    }
  }
  return [...paths];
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

  async function applyStyle(style: ColorStylePreference, origin: HTMLElement) {
    const isLatest = beginPaletteChange();
    setPendingStyle(style);
    const site = sitePalette({ seedColor, accentColor, preservePrimaryChroma, colorStyle: style });
    const optional = nestedStylesheets(colorStyle, style);
    if (site) optional.push(site.harmonizedHref);
    try {
      await Promise.all([
        site && loadStylesheet(site.href),
        ...optional.map((path) =>
          loadStylesheet(path).catch((error: unknown) => {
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

  return { selectedStyle: pendingStyle ?? colorStyle, applyStyle };
}

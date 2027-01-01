import { radEventListeners } from "rad-event-listeners";
import { useState } from "react";
import { flushSync } from "react-dom";

import {
  harmonizedColorsHref,
  paletteLink,
  type PaletteStyle,
} from "#/shared/lib/palette/palette-link";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { promiseAllKeyed } from "#/utils";

import { useColorStyle, useSeedColor, type SeedColorOptions } from "./context";
import * as copy from "./copy";
import { handleRevealPress } from "./reveal-press";

let latestRequest = 0;
let activeTransition: ViewTransition | undefined;

/**
 * Starts a change to the page's palettes, skipping any reveal under way. Returns whether the change
 * is still the latest one.
 */
export function beginPaletteChange() {
  const request = ++latestRequest;
  activeTransition?.skipTransition();
  return () => request === latestRequest;
}

/** Pass the `precedence` of a link that React will render for the stylesheet, if it has one. */
export async function loadStylesheet(path: string, precedence?: string) {
  const href = new URL(path, document.baseURI).href;
  if ([...document.styleSheets].some((sheet) => sheet.href === href)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  // React only adopts a link whose attribute matches the path it renders.
  link.href = path;
  // React doesn't add this to a link it adopts.
  if (precedence !== undefined) link.dataset.precedence = precedence;
  const loaded = Promise.withResolvers<void>();
  const unsubscribe = radEventListeners(link, {
    load: () => loaded.resolve(),
    error: () => loaded.reject(new Error(`Could not load the stylesheet ${path}.`)),
  });
  try {
    document.head.append(link);
    await loaded.promise;
  } finally {
    unsubscribe();
    // React can adopt an existing stylesheet when the preference updates.
    if (!link.sheet) link.remove();
  }
}

/**
 * Loads the stylesheets for a seed colour, rejecting only when its palette fails. The harmonised
 * colours are optional: without them, semantic colours keep their original hues until the
 * stylesheet the preferences render loads.
 */
export async function loadSeedPalette(
  seedColor: string,
  { accentColor, preservePrimaryChroma, style }: SeedColorOptions & { style: PaletteStyle },
) {
  const { href } = paletteLink({
    primary: seedColor,
    accent: accentColor,
    preservePrimaryChroma,
    style,
  });
  await promiseAllKeyed({
    palette: loadStylesheet(href),
    harmonized: loadStylesheet(harmonizedColorsHref({ primary: seedColor, style })).catch(
      (error: unknown) => {
        console.error("Could not load the harmonised colours for the seed colour.", error);
      },
    ),
  });
}

/**
 * Applies a change to the page's colours, revealing it from the control that made it. Only suits
 * subtle changes: sweeping between light and dark is disorientating.
 */
export async function revealPaletteChange(origin: HTMLElement, update: () => void) {
  if (
    // Remove this fallback when Chromium fixes iframe transition captures:
    // https://issues.chromium.org/issues/588009504
    window !== window.top ||
    !document.startViewTransition ||
    document.visibilityState === "hidden" ||
    !origin.isConnected ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    flushSync(update);
    return;
  }

  const root = document.documentElement;
  const bounds = origin.getBoundingClientRect();
  const x = bounds.left + bounds.width / 2;
  const y = bounds.top + bounds.height / 2;
  const farthestX = Math.max(x, innerWidth - x);
  const farthestY = Math.max(y, innerHeight - y);
  const radius = Math.hypot(farthestX, farthestY);
  root.style.setProperty("--seed-colour-x", `${x}px`);
  root.style.setProperty("--seed-colour-y", `${y}px`);
  root.style.setProperty("--seed-colour-radius", `${radius}px`);
  root.setAttribute("data-seed-colour-transition", "");
  let transition: ViewTransition | undefined;
  let stopHandlingPress: (() => void) | undefined;
  try {
    transition = document.startViewTransition(() => flushSync(update));
    activeTransition = transition;
    stopHandlingPress = handleRevealPress(transition);
    void transition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Palette view transition could not start.", error);
      }
    });
    await transition.finished;
  } finally {
    stopHandlingPress?.();
    if (!transition || activeTransition === transition) {
      activeTransition = undefined;
      root.removeAttribute("data-seed-colour-transition");
      root.style.removeProperty("--seed-colour-x");
      root.style.removeProperty("--seed-colour-y");
      root.style.removeProperty("--seed-colour-radius");
    }
  }
}

export function useSeedColorTransition() {
  const { setSeedColor } = useSeedColor();
  const { colorStyle } = useColorStyle();
  const dispatch = useAppDispatch();
  const [loadingRequest, setLoadingRequest] = useState<symbol | null>(null);

  async function applyColour(colour: string, origin: HTMLElement, options?: SeedColorOptions) {
    const isLatest = beginPaletteChange();
    const request = Symbol(colour);
    // An earlier request can finish while a later one is still loading.
    const finishLoading = () =>
      setLoadingRequest((current) => (current === request ? null : current));
    setLoadingRequest(request);
    try {
      await loadSeedPalette(colour, { ...options, style: colorStyle });
      if (!isLatest()) return;
      // Neither snapshot should freeze a loading spinner into the reveal.
      flushSync(finishLoading);
      await revealPaletteChange(origin, () => {
        if (isLatest()) setSeedColor(colour, options);
      });
    } catch (error) {
      if (!isLatest()) return;
      console.error("Could not apply seed colour.", error);
      dispatch(showSnackbar({ message: copy.applyColourError, sound: "error" }));
    } finally {
      finishLoading();
    }
  }

  return { loadingColour: loadingRequest !== null, applyColour };
}

import { radEventListeners } from "rad-event-listeners";
import { useState } from "react";
import { flushSync } from "react-dom";

import { harmonizedColorsHref, paletteLink } from "#/shared/lib/palette/palette-link";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { promiseAllKeyed } from "#/utils";

import { useSeedColor, type SeedColorOptions } from "./context";
import * as copy from "./copy";

let latestRequest = 0;
let activeTransition: ViewTransition | undefined;

async function loadStylesheet(path: string) {
  const href = new URL(path, document.baseURI).href;
  if ([...document.styleSheets].some((sheet) => sheet.href === href)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  const loaded = Promise.withResolvers<void>();
  const unsubscribe = radEventListeners(link, {
    load: () => loaded.resolve(),
    error: () => loaded.reject(new Error("Could not load the seed colour stylesheet.")),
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
  { accentColor, preservePrimaryChroma }: SeedColorOptions = {},
) {
  const { href } = paletteLink({ primary: seedColor, accent: accentColor, preservePrimaryChroma });
  await promiseAllKeyed({
    palette: loadStylesheet(href),
    harmonized: loadStylesheet(harmonizedColorsHref({ primary: seedColor })).catch(
      (error: unknown) => {
        console.error("Could not load the harmonised colours for the seed colour.", error);
      },
    ),
  });
}

export async function revealSeedColor(origin: HTMLElement, update: () => void) {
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
  try {
    transition = document.startViewTransition(() => flushSync(update));
    activeTransition = transition;
    void transition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Seed colour view transition could not start.", error);
      }
    });
    await transition.finished;
  } finally {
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
  const dispatch = useAppDispatch();
  const [loadingColour, setLoadingColour] = useState(false);

  async function applyColour(colour: string, origin: HTMLElement, options?: SeedColorOptions) {
    const request = ++latestRequest;
    activeTransition?.skipTransition();
    setLoadingColour(true);
    try {
      await loadSeedPalette(colour, options);
      if (request !== latestRequest) return;
      // Neither snapshot should freeze a loading spinner into the reveal.
      flushSync(() => setLoadingColour(false));
      await revealSeedColor(origin, () => {
        if (request === latestRequest) setSeedColor(colour, options);
      });
    } catch (error) {
      if (request !== latestRequest) return;
      console.error("Could not apply seed colour.", error);
      dispatch(showSnackbar({ message: copy.applyColourError, sound: "error" }));
    } finally {
      setLoadingColour(false);
    }
  }

  return { loadingColour, applyColour };
}

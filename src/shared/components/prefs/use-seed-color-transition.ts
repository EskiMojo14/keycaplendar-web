import { radEventListeners } from "rad-event-listeners";
import { useState } from "react";
import { flushSync } from "react-dom";

import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import { useSeedColor } from "./context";
import * as copy from "./copy";

let latestRequest = 0;
let activeTransition: ViewTransition | undefined;

export async function loadSeedPalette(seedColor: string, accentColor?: string | null) {
  const primary = seedColor.slice(1);
  const accent = accentColor?.slice(1);
  const path = accent ? `/palettes/v1/${primary}/${accent}.css` : `/palettes/v1/${primary}.css`;
  const href = new URL(path, document.baseURI).href;
  const paletteLoaded = [...document.styleSheets].some((sheet) => sheet.href === href);
  let stylesheet: HTMLLinkElement | undefined;
  let unsubscribe: (() => void) | undefined;

  try {
    if (!paletteLoaded) {
      const link = document.createElement("link");
      stylesheet = link;
      link.rel = "stylesheet";
      link.href = href;
      const loaded = new Promise<void>((resolve, reject) => {
        unsubscribe = radEventListeners(link, {
          load: () => resolve(),
          error: () => reject(new Error("Could not load the seed colour stylesheet.")),
        });
      });
      document.head.append(link);
      await loaded;
    }
  } finally {
    unsubscribe?.();
    // React can adopt an existing stylesheet when the preference updates.
    if (stylesheet && !stylesheet.sheet) stylesheet.remove();
  }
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

  async function applyColour(colour: string, origin: HTMLElement, accent?: string | null) {
    const request = ++latestRequest;
    activeTransition?.skipTransition();
    setLoadingColour(true);
    try {
      await loadSeedPalette(colour, accent);
      if (request !== latestRequest) return;
      // Neither snapshot should freeze a loading spinner into the reveal.
      flushSync(() => setLoadingColour(false));
      await revealSeedColor(origin, () => {
        if (request === latestRequest) setSeedColor(colour, accent);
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

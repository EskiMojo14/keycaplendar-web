import type { PayloadAction } from "@reduxjs/toolkit";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { radEventListeners } from "rad-event-listeners";
import { useEffect, useRef } from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

import { ExternalLinkIconButton, IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog } from "#/shared/components/dialog";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

const bem = BEMHelper("lightbox");

/** Shorter waits need no indicator, so the previous image stays instead. */
const indicatorDelay = 200;

function isScrim(target: EventTarget | null) {
  return target instanceof HTMLElement && target.hasAttribute("data-lightbox-scrim");
}

export interface LightboxImage {
  title: string;
  src: string;
  alt: string;
}

export interface LightboxProps {
  open: boolean;
  onClose: () => void;
  images: ReadonlyArray<LightboxImage>;
  index: number;
  onIndexChange: (index: number) => void;
}

interface SettledImage {
  index: number;
  status: "loaded" | "failed";
}

interface ImageTransitionState {
  /** The last image to finish loading. Any other current image is still loading. */
  settled: SettledImage | null;
  /** The direction of the last move, or null until the first one. */
  direction: -1 | 1 | null;
  /** The previous image, which stays until the current one or the indicator can replace it. */
  outgoingIndex: number | null;
  /** The loading indicator, which stays mounted while it transitions out. */
  indicator: "hidden" | "shown" | "leaving";
}

interface ImageMove {
  from: number;
  to: number;
}

const initialImageTransitionState: ImageTransitionState = {
  settled: null,
  direction: null,
  outgoingIndex: null,
  indicator: "hidden",
};

function getStatus({ settled }: ImageTransitionState, index: number) {
  return settled?.index === index ? settled.status : "loading";
}

function hideIndicator(state: ImageTransitionState) {
  if (state.indicator === "shown") state.indicator = "leaving";
}

const imageTransitionSlice = {
  initialState: initialImageTransitionState,
  reducers: {
    moved(state: ImageTransitionState, { payload: { from, to } }: PayloadAction<ImageMove>) {
      const status = getStatus(state, from);
      // The outgoing image is still mounted, so it won't load again.
      const isReturning = to === state.outgoingIndex;
      state.direction = to > from ? 1 : -1;
      state.settled = isReturning ? { index: to, status: "loaded" } : null;
      if (status === "loaded") state.outgoingIndex = from;
      // While an image is still loading, the one before it can still be showing.
      else if (status === "failed" || isReturning) state.outgoingIndex = null;
      if (isReturning) hideIndicator(state);
    },
    imageSettled(state: ImageTransitionState, action: PayloadAction<SettledImage>) {
      state.settled = action.payload;
      hideIndicator(state);
    },
    loadingDelayed(state: ImageTransitionState) {
      state.indicator = "shown";
    },
    indicatorHidden(state: ImageTransitionState) {
      state.indicator = "hidden";
    },
    outgoingHidden(state: ImageTransitionState) {
      state.outgoingIndex = null;
    },
    closed: () => initialImageTransitionState,
  },
};

export function Lightbox({ open, onClose, images, index, onIndexChange }: LightboxProps) {
  const [transition, transitionActions] = useLocalSlice(imageTransitionSlice);
  const { direction, outgoingIndex, indicator } = transition;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const scrimPress = useRef<number | null>(null);
  const hasMultiple = images.length > 1;
  const status = getStatus(transition, index);
  // Moving to another image restarts the delay.
  const loadingIndex = open && status === "loading" ? index : null;

  useEffect(() => {
    if (loadingIndex === null) return undefined;
    const timeout = setTimeout(() => transitionActions.loadingDelayed(), indicatorDelay);
    return () => clearTimeout(timeout);
  }, [loadingIndex, transitionActions]);

  useEffect(() => {
    if (indicator !== "leaving") return undefined;
    let cancelled = false;
    // Not transitionend, which never fires if the image loads before the indicator's first frame.
    const animations = indicatorRef.current?.getAnimations() ?? [];
    void Promise.allSettled(animations.map(({ finished }) => finished)).then(() => {
      if (!cancelled) transitionActions.indicatorHidden();
    });
    return () => {
      cancelled = true;
    };
  }, [indicator, transitionActions]);

  function navigate(offset: -1 | 1) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    transitionActions.moved({ from: index, to: nextIndex });
    // Returning to the outgoing image doesn't load it again, so nothing else would preload.
    if (nextIndex === outgoingIndex) preload(nextIndex + offset);
    onIndexChange(nextIndex);
  }

  function preload(imageIndex: number) {
    const upcoming = images[imageIndex];
    if (upcoming) new Image().src = upcoming.src;
  }

  function finishLoading(finished: SettledImage["status"]) {
    transitionActions.imageSettled({ index, status: finished });
    // Wait for the current image, so that the next one doesn't compete with it.
    if (direction) preload(index + direction);
  }

  function navigateTowards(side: "left" | "right") {
    const rtl = !!dialogRef.current && getComputedStyle(dialogRef.current).direction === "rtl";
    navigate((side === "left") === rtl ? 1 : -1);
  }

  // On document, because focus can be outside the dialog after pressing its image.
  useHotkeys(
    [
      { hotkey: "ArrowLeft", callback: () => navigateTowards("left") },
      { hotkey: "ArrowRight", callback: () => navigateTowards("right") },
    ],
    { enabled: open && hasMultiple },
  );

  const image = images[index];
  if (!image) return null;
  const { title, src } = image;
  const isLeaving = status !== "loading" || indicator === "shown";
  const directionModifiers = { forward: direction === 1, backward: direction === -1 };
  // In a stable order, because moving an element would restart its transition.
  const shownImages = images
    .map((shown, shownIndex) => ({ ...shown, shownIndex, isCurrent: shownIndex === index }))
    .filter(({ shownIndex, isCurrent }) =>
      isCurrent ? status !== "failed" : shownIndex === outgoingIndex,
    );

  return (
    <Dialog
      ref={dialogRef}
      open={open}
      onClose={() => {
        transitionActions.closed();
        onClose();
      }}
      closedby="closerequest"
      aria-label={title}
      className="lightbox"
    >
      {({ close }) => (
        <div
          {...bem("surface")}
          ref={(surface) => {
            if (!surface) return undefined;
            // On document, because focus can be outside the dialog after pressing its image.
            // TanStack Hotkeys doesn't handle Escape while a native dialog is open.
            return radEventListeners(surface.ownerDocument, {
              keydown(event) {
                // An open tooltip prevents Escape's default, which stops the dialog closing natively.
                if (event.key === "Escape" && event.defaultPrevented) close();
              },
            });
          }}
          data-lightbox-scrim=""
          onPointerDown={(event) => {
            scrimPress.current =
              event.isPrimary && event.button === 0 && isScrim(event.target)
                ? event.pointerId
                : null;
          }}
          onPointerUp={(event) => {
            const startedOnScrim = scrimPress.current === event.pointerId;
            scrimPress.current = null;
            const releasedOnScrim = isScrim(
              event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY),
            );
            if (startedOnScrim && releasedOnScrim) close();
          }}
          onPointerCancel={() => {
            scrimPress.current = null;
          }}
        >
          <header {...bem("header")} data-lightbox-scrim="">
            <IconButton
              color="standard"
              icon={<MdSymbol>close</MdSymbol>}
              tooltip={copy.close}
              onClick={() => close()}
            />
            <h1 {...bem("title")}>{title}</h1>
            <ExternalLinkIconButton
              color="standard"
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              icon={<MdSymbol>open_in_new</MdSymbol>}
              tooltip={copy.openOriginal}
            />
          </header>
          <div {...bem("stage", { navigable: hasMultiple })}>
            <div {...bem("body")} data-lightbox-scrim="">
              {open &&
                shownImages.map(({ shownIndex, isCurrent, ...shown }) => (
                  <img
                    key={shownIndex}
                    {...bem("image", {
                      entering: isCurrent && direction !== null,
                      loading: isCurrent && status === "loading",
                      leaving: !isCurrent && isLeaving,
                      ...directionModifiers,
                    })}
                    src={shown.src}
                    alt={isCurrent ? shown.alt : ""}
                    onLoad={() => {
                      if (isCurrent) finishLoading("loaded");
                    }}
                    onError={() => {
                      if (isCurrent) finishLoading("failed");
                    }}
                    onTransitionEnd={(event) => {
                      if (!isCurrent && isLeaving && event.propertyName === "opacity") {
                        transitionActions.outgoingHidden();
                      }
                    }}
                  />
                ))}
              {open && indicator !== "hidden" && (
                <LoadingIndicator
                  ref={indicatorRef}
                  label={copy.loading}
                  {...bem("indicator", {
                    entering: true,
                    leaving: indicator === "leaving",
                    ...directionModifiers,
                  })}
                />
              )}
              {status === "failed" && (
                <p {...bem("error")} role="alert">
                  {copy.imageUnavailable}
                </p>
              )}
            </div>
            {hasMultiple && (
              <>
                <IconButton
                  {...bem("arrow", "previous")}
                  size="medium"
                  aria-disabled={index === 0}
                  color="standard"
                  icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
                  tooltip={copy.previous}
                  onClick={() => navigate(-1)}
                />
                <IconButton
                  {...bem("arrow", "next")}
                  size="medium"
                  aria-disabled={index === images.length - 1}
                  color="standard"
                  icon={<MdSymbol flipRtl>arrow_forward</MdSymbol>}
                  tooltip={copy.next}
                  onClick={() => navigate(1)}
                />
                <output {...bem("status")} aria-live="polite">
                  {direction !== null ? copy.imagePosition(title, index, images.length) : ""}
                </output>
              </>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}

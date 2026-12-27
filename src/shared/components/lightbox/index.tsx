import { useHotkeys } from "@tanstack/react-hotkeys";
import { radEventListeners } from "rad-event-listeners";
import { useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { ExternalLinkIconButton, IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

const bem = BEMHelper("lightbox");

function isScrim(target: EventTarget | null) {
  return target instanceof HTMLElement && target.hasAttribute("data-lightbox-scrim");
}

export interface LightboxImage {
  title: string;
  src: string;
  alt: string;
}

interface ImageResult {
  index: number;
  status: "loaded" | "failed";
}

export interface LightboxProps {
  open: boolean;
  onClose: () => void;
  images: ReadonlyArray<LightboxImage>;
  index: number;
  onIndexChange: (index: number) => void;
}

export function Lightbox({ open, onClose, images, index, onIndexChange }: LightboxProps) {
  const [result, setResult] = useState<ImageResult | null>(null);
  /** The direction of the last move, or null until the first one. */
  const [direction, setDirection] = useState<-1 | 1 | null>(null);
  /** The previous image, which stays until the current one can crossfade with it. */
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrimPress = useRef<number | null>(null);
  const hasMultiple = images.length > 1;
  const status = result?.index === index ? result.status : "loading";

  function navigate(offset: -1 | 1) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    setDirection(offset);
    // While the current image is still loading, the one before it is still showing.
    if (status !== "loading") setOutgoingIndex(status === "loaded" ? index : null);
    if (nextIndex === outgoingIndex) {
      // Its element is still here, so it won't load again.
      setResult({ index: nextIndex, status: "loaded" });
      if (status === "loading") setOutgoingIndex(null);
      preload(nextIndex + offset);
    } else {
      setResult(null);
    }
    onIndexChange(nextIndex);
  }

  function preload(imageIndex: number) {
    const upcoming = images[imageIndex];
    if (upcoming) new Image().src = upcoming.src;
  }

  function finishLoading(finished: ImageResult["status"]) {
    setResult({ index, status: finished });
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
  const isLeaving = status !== "loading";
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
        setResult(null);
        setDirection(null);
        setOutgoingIndex(null);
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
                      loading: isCurrent && direction !== null && status === "loading",
                      leaving: !isCurrent && isLeaving,
                      backward: direction === -1,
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
                        setOutgoingIndex(null);
                      }
                    }}
                  />
                ))}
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
                  aria-disabled={index === 0}
                  color="standard"
                  icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
                  tooltip={copy.previous}
                  onClick={() => navigate(-1)}
                />
                <IconButton
                  {...bem("arrow", "next")}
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

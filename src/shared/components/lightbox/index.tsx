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

export interface LightboxProps {
  open: boolean;
  onClose: () => void;
  images: ReadonlyArray<LightboxImage>;
  index: number;
  onIndexChange: (index: number) => void;
}

export function Lightbox({ open, onClose, images, index, onIndexChange }: LightboxProps) {
  const [failedIndex, setFailedIndex] = useState<number | null>(null);
  const [hasNavigated, setHasNavigated] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrimPress = useRef<number | null>(null);
  const hasMultiple = images.length > 1;

  function navigate(offset: -1 | 1) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    setFailedIndex(null);
    setHasNavigated(true);
    onIndexChange(nextIndex);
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
  const { title, src, alt } = image;

  return (
    <Dialog
      ref={dialogRef}
      open={open}
      onClose={() => {
        setFailedIndex(null);
        setHasNavigated(false);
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
              {failedIndex === index ? (
                <p {...bem("error")} role="alert">
                  {copy.imageUnavailable}
                </p>
              ) : (
                open && (
                  <img
                    // A new element, so the previous image doesn't linger while this one loads.
                    key={index}
                    {...bem("image")}
                    src={src}
                    alt={alt}
                    onError={() => setFailedIndex(index)}
                  />
                )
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
                  {hasNavigated ? copy.imagePosition(title, index, images.length) : ""}
                </output>
              </>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}

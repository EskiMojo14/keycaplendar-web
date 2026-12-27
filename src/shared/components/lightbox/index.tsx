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

export interface LightboxProps {
  open: boolean;
  onClose: () => void;
  title: string;
  src: string;
  alt: string;
}

export function Lightbox({ open, onClose, title, src, alt }: LightboxProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const scrimPress = useRef<number | null>(null);

  return (
    <Dialog
      open={open}
      onClose={() => {
        setFailedSrc(null);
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
          <div {...bem("body")} data-lightbox-scrim="">
            {failedSrc === src ? (
              <p {...bem("error")} role="alert">
                {copy.imageUnavailable}
              </p>
            ) : (
              open && (
                <img {...bem("image")} src={src} alt={alt} onError={() => setFailedSrc(src)} />
              )
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}

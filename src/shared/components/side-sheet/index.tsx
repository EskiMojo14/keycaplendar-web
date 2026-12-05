import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type PointerEvent,
  type ReactNode,
} from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

const bem = BEMHelper("side-sheet");
// Matches the laptop and desktop breakpoints in shared/styles/breakpoints.css.
const standardQuery = "(min-width: 1240px)";

function subscribeToStandard(onChange: () => void) {
  const media = matchMedia(standardQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isStandard() {
  return matchMedia(standardQuery).matches;
}

function serverIsStandard() {
  return false;
}

function isOutside(event: PointerEvent<HTMLDialogElement>) {
  const bounds = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  );
}

export interface SideSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  detached?: boolean;
}

export function SideSheet({
  open,
  onOpenChange,
  title,
  children,
  actions,
  onBack,
  detached = false,
}: SideSheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const ignoredCloseEvents = useRef(0);
  const outsidePress = useRef<number | null>(null);
  const standard = useSyncExternalStore(subscribeToStandard, isStandard, serverIsStandard);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const modal = dialog.matches(":modal");
    if (dialog.open && (!open || modal === standard)) {
      const focused = dialog.contains(document.activeElement) ? document.activeElement : null;
      ignoredCloseEvents.current += 1;
      dialog.close();
      if (open) {
        if (standard) dialog.show();
        else dialog.showModal();
        if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
      }
    } else if (open && !dialog.open) {
      if (standard) dialog.show();
      else dialog.showModal();
    }
  }, [open, standard]);

  return (
    <dialog
      {...bem({ modifiers: detached ? "detached" : undefined })}
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby={standard ? "none" : "any"}
      onClose={() => {
        if (ignoredCloseEvents.current > 0) {
          ignoredCloseEvents.current -= 1;
          return;
        }
        onOpenChange(false);
      }}
      onPointerDown={(event) => {
        outsidePress.current =
          !standard && event.isPrimary && event.button === 0 && isOutside(event)
            ? event.pointerId
            : null;
      }}
      onPointerUp={(event) => {
        const pressedOutside = outsidePress.current === event.pointerId;
        outsidePress.current = null;
        if (
          pressedOutside &&
          !standard &&
          !Reflect.has(event.currentTarget, "closedBy") &&
          isOutside(event)
        ) {
          const dialog = event.currentTarget;
          if (typeof dialog.requestClose === "function") dialog.requestClose();
          else if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
        }
      }}
      onPointerCancel={() => {
        outsidePress.current = null;
      }}
    >
      <div {...bem({ element: "surface" })}>
        <header {...bem({ element: "header", modifiers: onBack ? "with-back" : undefined })}>
          {onBack && (
            <IconButton
              color="standard"
              aria-label={copy.back}
              icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
              onClick={onBack}
            />
          )}
          <h1 {...bem({ element: "title" })} id={titleId}>
            {title}
          </h1>
          <IconButton
            color="standard"
            aria-label={copy.close}
            icon={<MdSymbol>close</MdSymbol>}
            onClick={() => dialogRef.current?.close()}
          />
        </header>
        <div {...bem({ element: "body" })}>{children}</div>
        {actions && <footer {...bem({ element: "actions" })}>{actions}</footer>}
      </div>
    </dialog>
  );
}

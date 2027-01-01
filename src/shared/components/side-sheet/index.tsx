import {
  Activity,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type PointerEvent,
  type ReactNode,
} from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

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

const layoutTransitionType = "side-sheet-layout";
const offscreenAttribute = "data-side-sheet-offscreen";
const previewAttribute = "data-side-sheet-preview";

function clearOffscreen(scope: HTMLElement) {
  for (const element of scope.querySelectorAll(`[${offscreenAttribute}]`)) {
    element.removeAttribute(offscreenAttribute);
  }
}

function visibleElements(scope: HTMLElement, elements: Array<HTMLElement>) {
  const bounds = scope.getBoundingClientRect();
  const top = Math.max(bounds.top, 0);
  const bottom = Math.min(bounds.bottom, innerHeight);
  return elements.filter((element) => {
    const rect = element.getBoundingClientRect();
    return rect.bottom > top && rect.top < bottom;
  });
}

interface PreviewOptions {
  scope: HTMLElement;
  sheet: HTMLElement;
  open: boolean;
  elements: Array<HTMLElement>;
}

/**
 * Lays the page out with the sheet at its next size and returns the elements visible there. The
 * preview is undone before the browser renders, so nothing paints, resizes or transitions.
 */
function visibleAfterToggle({ scope, sheet, open, elements }: PreviewOptions) {
  sheet.style.setProperty("transition", "none");
  sheet.setAttribute(previewAttribute, open ? "open" : "closed");
  try {
    return visibleElements(scope, elements);
  } finally {
    sheet.removeAttribute(previewAttribute);
    // Applies the restored size while transitions are off, so it doesn't animate from the preview.
    getComputedStyle(sheet).getPropertyValue("inline-size");
    sheet.style.removeProperty("transition");
  }
}

/**
 * Skips capturing named elements that cannot be seen before or after the sheet opens or closes.
 * Elements that move into view, such as cards from later rows as columns are added, are kept.
 */
function markOffscreen(scope: HTMLElement, sheet: HTMLElement, open: boolean) {
  clearOffscreen(scope);
  const named = [...scope.querySelectorAll<HTMLElement>("*")].filter(
    (element) => element !== sheet && getComputedStyle(element).viewTransitionName !== "none",
  );
  const visible = new Set([
    ...visibleElements(scope, named),
    ...visibleAfterToggle({ scope, sheet, open, elements: named }),
  ]);
  for (const element of named) {
    if (!visible.has(element)) element.setAttribute(offscreenAttribute, "");
  }
}

type TransitionScope = HTMLElement & Required<Pick<HTMLElement, "startViewTransition">>;

function canAnimateLayout(scope: HTMLElement | null): scope is TransitionScope {
  return (
    !!scope?.startViewTransition &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    // An active inner transition keeps its names to itself, so its elements could not move.
    !scope.matches(":active-view-transition, :has(:active-view-transition)")
  );
}

/**
 * Content mounts on first open or preload, then stays mounted. It is visible while closing, and
 * hidden once closed.
 */
type SideSheetPhase = "unmounted" | "open" | "closing" | "closed";

interface SideSheetState {
  phase: SideSheetPhase;
}

const initialSideSheetState: SideSheetState = { phase: "unmounted" };

const sideSheetReducers = {
  opened(state: SideSheetState) {
    state.phase = "open";
  },
  preloaded(state: SideSheetState) {
    if (state.phase === "unmounted") state.phase = "closed";
  },
  closeStarted(state: SideSheetState) {
    if (state.phase === "open") state.phase = "closing";
  },
  closeFinished(state: SideSheetState) {
    if (state.phase === "closing") state.phase = "closed";
  },
};

export interface SideSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  detached?: boolean;
  /**
   * Animates the standard sheet's parent as the sheet opens or closes, so named elements beside
   * the sheet move to their new positions. The parent opts elements in during the
   * `side-sheet-layout` view transition type.
   */
  animateLayout?: boolean;
  /**
   * Renders the content before the sheet first opens, hidden and at low priority, so opening can
   * reveal it at once. Set it when the user shows intent to open, such as hovering its trigger.
   */
  preload?: boolean;
}

export function SideSheet({
  open,
  onOpenChange,
  title,
  children,
  actions,
  onBack,
  detached = false,
  animateLayout = false,
  preload = false,
}: SideSheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const ignoredCloseEvents = useRef(0);
  const outsidePress = useRef<number | null>(null);
  const standard = useSyncExternalStore(subscribeToStandard, isStandard, serverIsStandard);

  const requested = useRef({ open, standard });
  const layoutTransition = useRef<ViewTransition | null>(null);

  const [{ phase }, phaseActions] = useLocalSlice({
    initialState: initialSideSheetState,
    reducers: sideSheetReducers,
  });
  if (open && phase !== "open") phaseActions.opened();
  else if (!open && phase === "open") phaseActions.closeStarted();
  else if (!open && preload && phase === "unmounted") phaseActions.preloaded();

  useEffect(
    () => () => {
      layoutTransition.current?.skipTransition();
    },
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    requested.current = { open, standard };

    // Reads the latest request, as a delayed transition update can run after another change.
    function reconcile(target: HTMLDialogElement) {
      const request = requested.current;
      const modal = target.matches(":modal");
      if (target.open && (!request.open || modal === request.standard)) {
        const focused = target.contains(document.activeElement) ? document.activeElement : null;
        ignoredCloseEvents.current += 1;
        target.close();
        if (request.open) {
          if (request.standard) target.show();
          else target.showModal();
          if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
        }
      } else if (request.open && !target.open) {
        if (request.standard) target.show();
        else target.showModal();
      }
    }

    // Keeps the content visible until the sheet has finished leaving.
    const settleClosed = () => {
      if (!requested.current.open) phaseActions.closeFinished();
    };

    const scope = dialog.parentElement;
    const standardToggle = standard && dialog.open !== open && !dialog.matches(":modal");
    if (!animateLayout || !standardToggle || !canAnimateLayout(scope)) {
      reconcile(dialog);
      if (!open) {
        void Promise.allSettled(dialog.getAnimations().map(({ finished }) => finished)).then(
          settleClosed,
        );
      }
      return;
    }

    const transition = scope.startViewTransition({
      types: [layoutTransitionType],
      update: () => reconcile(dialog),
    });
    layoutTransition.current = transition;
    markOffscreen(scope, dialog, open);
    const clear = () => {
      if (layoutTransition.current !== transition) return;
      layoutTransition.current = null;
      clearOffscreen(scope);
    };
    void transition.finished.then(clear, clear);
    if (!open) void transition.finished.then(settleClosed, settleClosed);
    void transition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Side sheet layout transition could not start.", error);
      }
    });
  }, [open, standard, animateLayout, phaseActions]);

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
      {/* Inside the dialog, which can't be a landmark itself. It is hidden along with the dialog. */}
      <aside {...bem({ element: "surface" })} aria-labelledby={titleId}>
        <header {...bem({ element: "header", modifiers: onBack ? "with-back" : undefined })}>
          {onBack && (
            <IconButton
              color="standard"
              tooltip={copy.back}
              icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
              onClick={onBack}
            />
          )}
          <h1 {...bem({ element: "title" })} id={titleId}>
            {title}
          </h1>
          <IconButton
            color="standard"
            tooltip={copy.close}
            icon={<MdSymbol>close</MdSymbol>}
            onClick={() => onOpenChange(false)}
          />
        </header>
        <div {...bem({ element: "body" })}>
          {phase !== "unmounted" && (
            <Activity mode={phase === "closed" ? "hidden" : "visible"}>{children}</Activity>
          )}
        </div>
        {actions && <footer {...bem({ element: "actions" })}>{actions}</footer>}
      </aside>
    </dialog>
  );
}

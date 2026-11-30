// WAI-ARIA 1.3 shim; remove once TypeScript's DOM declarations include ariaNotify.
type AriaNotifyPriority = "normal" | "high";

interface AriaNotificationOptions {
  priority?: AriaNotifyPriority;
}

// https://developer.mozilla.org/en-US/docs/Web/API/Document/ariaNotify
// https://developer.mozilla.org/en-US/docs/Web/API/Element/ariaNotify
interface ARIANotifyMixin {
  ariaNotify?(announcement: string, options?: AriaNotificationOptions): void;
}

// Browsers don't implement `onfocusin` handler properties, but rad-event-listeners
// infers event names and types from `on*` properties. Optional, so it's never assumed at runtime.
interface FocusInHandlerMixin {
  onfocusin?: ((this: GlobalEventHandlers, ev: FocusEvent) => unknown) | null;
}

interface Document extends ARIANotifyMixin, FocusInHandlerMixin {}

// https://developer.mozilla.org/en-US/docs/Web/API/Element/startViewTransition

interface ElementViewTransitionMixin {
  startViewTransition?: Document["startViewTransition"];
}

interface Element extends ARIANotifyMixin, ElementViewTransitionMixin {}

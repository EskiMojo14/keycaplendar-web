import { radEventListeners } from "rad-event-listeners";
import { Children, useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { useFocusWithin } from "react-aria/useFocusWithin";
import { useInteractOutside } from "react-aria/useInteractOutside";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { List, ListItem, ListItemAction } from "#/shared/components/list";
import { MenuGroup } from "#/shared/components/menu";
import { SearchBar } from "#/shared/components/search/search-bar";
import type { SearchBarProps } from "#/shared/components/search/search-bar";
import { MdSymbol } from "#/shared/components/symbol";
import { useNativeFormReset } from "#/shared/hooks/use-native-form-value";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen, positionPopover } from "#/shared/lib/popover";
import { normalizeSearchText } from "#/shared/lib/search-text";

import * as copy from "./copy";

const bem = BEMHelper("search-suggestions");

export interface SearchSuggestion {
  value: string;
  icon?: ReactNode;
  removable?: boolean;
}

export interface SearchSuggestionGroup {
  label: string;
  suggestions: ReadonlyArray<SearchSuggestion>;
}

export interface SearchSuggestionsProps extends Omit<SearchBarProps, "onSelect" | "children"> {
  suggestions: ReadonlyArray<SearchSuggestion>;
  suggestionsLabel?: string;
  suggestionGroups?: ReadonlyArray<SearchSuggestionGroup>;
  onSelect: (suggestion: SearchSuggestion) => void;
  onRemove: (suggestion: SearchSuggestion) => void;
  children?: ReactNode | ((query: string) => ReactNode);
}

export function SearchSuggestions({
  suggestions,
  suggestionsLabel,
  suggestionGroups = [],
  onSelect,
  onRemove,
  children,
  onFocus,
  onClick,
  onChange,
  ref,
  disabled,
  readOnly,
  value,
  defaultValue,
  ...searchProps
}: SearchSuggestionsProps) {
  const id = useId();
  const anchorName = `--search-suggestions-${id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const suppressOpen = useRef(false);
  const inputRefs = useMemo(() => mergeRefs(inputRef, ref), [inputRef, ref]);
  const [open, setOpen] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState(String(defaultValue ?? ""));
  const query = String(value ?? uncontrolledValue);
  const normalizedQuery = normalizeSearchText(query.trim());
  const matchesQuery = (suggestion: SearchSuggestion) =>
    normalizeSearchText(suggestion.value).includes(normalizedQuery);
  const groups = [{ label: suggestionsLabel, suggestions }, ...suggestionGroups]
    .map((group) => ({ ...group, suggestions: group.suggestions.filter(matchesQuery) }))
    .filter((group) => group.suggestions.length > 0);
  const extraContent = typeof children === "function" ? children(query) : children;
  const hasExtraContent = Children.toArray(extraContent).length > 0;
  const showPanel = open && (groups.length > 0 || hasExtraContent);
  useNativeFormReset(inputRef, () => {
    if (value === undefined) setUncontrolledValue(inputRef.current?.value ?? "");
  });
  if (open && (disabled || readOnly)) setOpen(false);

  const { focusWithinProps } = useFocusWithin({
    onBlurWithin: (event) => {
      if (event.relatedTarget) setOpen(false);
    },
  });
  useInteractOutside({
    ref: rootRef,
    isDisabled: !open,
    onInteractOutsideStart: () => setOpen(false),
    onInteractOutside: () => setOpen(false),
  });

  function focusInput() {
    suppressOpen.current = true;
    inputRef.current?.focus();
    suppressOpen.current = false;
  }

  function selectSuggestion(suggestion: SearchSuggestion) {
    const input = inputRef.current;
    if (!input || input.matches(":disabled") || input.readOnly) return;
    const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    if (!valueDescriptor?.set) throw new Error("The native input value setter is unavailable.");
    valueDescriptor.set.call(input, suggestion.value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    setOpen(false);
    focusInput();
    onSelect(suggestion);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!open || event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      focusInput();
    } else if (showPanel && event.key === "ArrowDown" && event.target === inputRef.current) {
      const firstAction = panelRef.current?.querySelector<HTMLElement>(
        'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (firstAction) {
        event.preventDefault();
        firstAction.focus();
      }
    }
  }

  function handleGroupNavigation(event: KeyboardEvent<HTMLDivElement>) {
    if (groups.length < 2 || !panelRef.current || !(event.target instanceof HTMLElement)) return;
    const keys = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const controls = [
      ...panelRef.current.querySelectorAll<HTMLElement>(
        "[data-list-root] button:not(:disabled), [data-list-root] a[href]",
      ),
    ].filter((control) => control.getClientRects().length > 0);
    const index = controls.indexOf(event.target);
    if (index < 0) return;
    let next = index;
    if (event.key === "ArrowDown" || event.key === "ArrowRight")
      next = (index + 1) % controls.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft")
      next = (index - 1 + controls.length) % controls.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = controls.length - 1;
    event.preventDefault();
    controls[next]?.focus();
  }

  function renderSuggestions(group: SearchSuggestionGroup) {
    return (
      <List variant="standard" keyboardNavigation aria-label={group.label}>
        {group.suggestions.map((suggestion) => (
          <ListItem
            key={suggestion.value}
            leading={suggestion.icon && <span aria-hidden="true">{suggestion.icon}</span>}
            trailing={
              suggestion.removable !== false && (
                <IconButton
                  color="standard"
                  size="small"
                  tooltip={copy.removeTooltip}
                  tooltipAsLabel={false}
                  aria-label={copy.removeSuggestion(suggestion.value)}
                  icon={<MdSymbol>close</MdSymbol>}
                  onClick={() => {
                    focusInput();
                    onRemove(suggestion);
                  }}
                />
              )
            }
          >
            <ListItemAction onClick={() => selectSuggestion(suggestion)}>
              {suggestion.value}
            </ListItemAction>
          </ListItem>
        ))}
      </List>
    );
  }

  useEffect(() => {
    const root = rootRef.current;
    const panel = panelRef.current;
    if (!showPanel || !root || !panel) return undefined;

    if (!isPopoverOpen(panel)) panel.showPopover();

    const header = root.closest("header");
    const layout = root.closest(".navigation-rail-layout");
    const navigation = layout?.querySelector<HTMLElement>(":scope > nav");
    const position = () => {
      positionPopover(panel, root, "start");
      const top = header?.getBoundingClientRect().bottom ?? root.getBoundingClientRect().bottom;
      const bottom = navigation ? window.innerHeight - navigation.getBoundingClientRect().top : 0;
      panel.style.setProperty("--search-suggestions-top", `${Math.max(0, top)}px`);
      panel.style.setProperty("--search-suggestions-bottom", `${Math.max(0, bottom)}px`);
    };
    const observer = new ResizeObserver(position);
    observer.observe(root);
    if (header) observer.observe(header);
    if (navigation) observer.observe(navigation);
    const listeners = new AbortController();
    const { signal } = listeners;
    radEventListeners(document, { scroll: [position, true] }, { signal });
    radEventListeners(window, { resize: position }, { signal });
    position();

    return () => {
      listeners.abort();
      observer.disconnect();
      if (isPopoverOpen(panel)) panel.hidePopover();
    };
  }, [showPanel, panelRef, rootRef]);

  return (
    // The wrapper handles keyboard events from its native search input and list actions.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      {...bem()}
      {...focusWithinProps}
      ref={rootRef}
      style={{ anchorName }}
      onKeyDownCapture={handleGroupNavigation}
      onKeyDown={handleKeyDown}
    >
      <SearchBar
        {...searchProps}
        ref={inputRefs}
        disabled={disabled}
        readOnly={readOnly}
        value={value}
        defaultValue={defaultValue}
        aria-controls={showPanel ? `${id}-suggestions` : undefined}
        onFocus={(event) => {
          onFocus?.(event);
          if (!suppressOpen.current && !event.currentTarget.matches(":disabled") && !readOnly)
            setOpen(true);
        }}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented && !event.currentTarget.matches(":disabled") && !readOnly)
            setOpen(true);
        }}
        onChange={(event) => {
          setUncontrolledValue(event.currentTarget.value);
          onChange?.(event);
          if (!event.currentTarget.matches(":disabled") && !readOnly) setOpen(true);
        }}
      />
      <div
        {...bem({
          element: "panel",
          modifiers: hasExtraContent || groups.length > 1 ? "grouped" : undefined,
          extra: "menu-sheet",
        })}
        id={`${id}-suggestions`}
        ref={panelRef}
        style={{ positionAnchor: anchorName }}
        popover="manual"
        inert={!showPanel}
      >
        {groups.map((group) => {
          const label = group.label ?? copy.suggestions;
          return (
            <MenuGroup key={label} label={group.label} aria-label={label}>
              {renderSuggestions({ ...group, label })}
            </MenuGroup>
          );
        })}
        {extraContent}
      </div>
    </div>
  );
}

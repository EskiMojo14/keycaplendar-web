import { Accessibility, Feedback } from "@dnd-kit/dom";
import { DragDropProvider } from "@dnd-kit/react";
import type { DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { MdSymbol } from "#/shared/components/symbol";
import { durationInMilliseconds } from "#/shared/styles/motion/time";

import * as copy from "./copy";

const listBem = BEMHelper("list");
const itemBem = BEMHelper("list-item");
const draggableBem = BEMHelper("draggable-list");

export interface DraggableListProps<T> {
  label: string;
  items: ReadonlyArray<T>;
  getKey: (item: T) => string | number;
  getText: (item: T) => string;
  onMove: (from: number, to: number) => void;
  disabled?: boolean;
  children: (item: T, index: number) => ReactNode;
}

interface SpringTiming {
  duration: number;
  easing: string;
}

/** A spatial spring, read from the page as dnd-kit takes values rather than CSS tokens. */
function getSpringTiming(list: HTMLElement, speed: "default" | "fast"): SpringTiming | undefined {
  const style = getComputedStyle(list);
  const easing = style.getPropertyValue(`--md-sys-motion-spring-${speed}-spatial`).trim();
  // `animate` throws for easing the browser can't parse, such as `linear()` in older ones.
  if (!CSS.supports("animation-timing-function", easing)) return undefined;
  return {
    duration: durationInMilliseconds(style, `--md-sys-motion-spring-${speed}-spatial-duration`),
    easing,
  };
}

interface SortableRowProps {
  id: string | number;
  text: string;
  index: number;
  disabled?: boolean;
  /** How the row slides, or dnd-kit's own timing if omitted. */
  spring?: SpringTiming;
  children: ReactNode;
}

function SortableRow({ id, text, index, disabled, spring, children }: SortableRowProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id,
    index,
    disabled,
    data: { text },
    // Rows also slide when the order changes without a drag, such as from a menu.
    transition: { ...spring, idle: true },
  });
  return (
    <li ref={ref} {...itemBem()} data-dragging={isDragging || undefined}>
      <div {...draggableBem({ element: "row" })}>
        <button
          ref={handleRef}
          type="button"
          {...draggableBem({ element: "handle" })}
          aria-label={copy.reorder(text)}
          disabled={disabled}
        >
          <MdSymbol>drag_handle</MdSymbol>
        </button>
        {children}
      </div>
    </li>
  );
}

export function DraggableList<T>({
  label,
  items,
  getKey,
  getText,
  onMove,
  disabled,
  children,
}: DraggableListProps<T>) {
  const listRef = useRef<HTMLOListElement>(null);
  const [spring, setSpring] = useState<SpringTiming>();
  const [dropSpring, setDropSpring] = useState<SpringTiming>();
  useLayoutEffect(() => {
    if (!listRef.current) return;
    setSpring(getSpringTiming(listRef.current, "default"));
    setDropSpring(getSpringTiming(listRef.current, "fast"));
  }, []);
  return (
    <DragDropProvider
      plugins={(defaults) => [
        ...defaults.filter((plugin) => plugin !== Accessibility),
        Accessibility.configure({
          announcements: {
            dragstart({ operation: { source } }: DragStartEvent) {
              if (!isSortable(source) || typeof source.data.text !== "string") return undefined;
              return copy.pickedUp(source.data.text, source.index + 1, items.length);
            },
            dragover({ operation: { source, target } }: DragOverEvent) {
              if (
                !isSortable(source) ||
                !isSortable(target) ||
                source.id === target.id ||
                typeof source.data.text !== "string"
              )
                return undefined;
              return copy.moved(source.data.text, target.index + 1, items.length);
            },
            dragend({ operation: { source }, canceled }: DragEndEvent) {
              if (!isSortable(source) || typeof source.data.text !== "string") return undefined;
              return canceled
                ? copy.cancelled(source.data.text)
                : copy.dropped(source.data.text, source.index + 1, items.length);
            },
          },
        }),
        // The dragged row moves by keyboard like the rows around it. Drops are faster, as dnd-kit
        // ignores attempts to pick up another row until the drop finishes.
        Feedback.configure({ dropAnimation: dropSpring, keyboardTransition: spring }),
      ]}
      onDragEnd={(event) => {
        const { source } = event.operation;
        if (event.canceled || !isSortable(source) || source.initialIndex === source.index) return;
        onMove(source.initialIndex, source.index);
      }}
    >
      <ol
        ref={listRef}
        {...listBem({ modifiers: "segmented", extra: "draggable-list" })}
        aria-label={label}
      >
        {items.map((item, index) => {
          const id = getKey(item);
          return (
            <SortableRow
              key={id}
              id={id}
              text={getText(item)}
              index={index}
              disabled={disabled}
              spring={spring}
            >
              {children(item, index)}
            </SortableRow>
          );
        })}
      </ol>
    </DragDropProvider>
  );
}

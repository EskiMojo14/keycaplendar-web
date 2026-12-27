import { Accessibility } from "@dnd-kit/dom";
import { DragDropProvider } from "@dnd-kit/react";
import type { DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { MdSymbol } from "#/shared/components/symbol";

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

/** Rows also slide to their new places when the order changes without a drag, such as from a menu. */
const rowTransition = { idle: true };

interface SortableRowProps {
  id: string | number;
  text: string;
  index: number;
  disabled?: boolean;
  children: ReactNode;
}

function SortableRow({ id, text, index, disabled, children }: SortableRowProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id,
    index,
    disabled,
    data: { text },
    transition: rowTransition,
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
      ]}
      onDragEnd={(event) => {
        const { source } = event.operation;
        if (event.canceled || !isSortable(source) || source.initialIndex === source.index) return;
        onMove(source.initialIndex, source.index);
      }}
    >
      <ol {...listBem({ modifiers: "segmented", extra: "draggable-list" })} aria-label={label}>
        {items.map((item, index) => {
          const id = getKey(item);
          return (
            <SortableRow key={id} id={id} text={getText(item)} index={index} disabled={disabled}>
              {children(item, index)}
            </SortableRow>
          );
        })}
      </ol>
    </DragDropProvider>
  );
}

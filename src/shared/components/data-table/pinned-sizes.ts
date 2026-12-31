import { useEffect, type RefObject } from "react";

const edges = { start: "--_data-table-pinned-start-size", end: "--_data-table-pinned-end-size" };

/** The header cell of the column pinned to each edge, with the property that carries its width. */
function pinnedCells(table: HTMLTableElement) {
  return Object.entries(edges).flatMap(([edge, property]) => {
    const cell = table.querySelector<HTMLElement>(
      `thead tr:last-child .data-table__header-cell--pinned-${edge}`,
    );
    if (!cell) table.style.removeProperty(property);
    return cell ? [{ cell, property }] : [];
  });
}

/**
 * Exposes the widths of the pinned columns as custom properties on the table, so content that
 * sticks inside the scrolling columns can stop at their edge. Pinned columns size to their content,
 * so CSS can't know their widths.
 */
export function usePinnedSizes(tableRef: RefObject<HTMLTableElement | null>) {
  // Runs after every render, because columns can be pinned or replaced at any time.
  useEffect(() => {
    const table = tableRef.current;
    const cells = table ? pinnedCells(table) : [];
    const observer = new ResizeObserver(() => {
      for (const { cell, property } of cells) {
        table?.style.setProperty(property, `${cell.getBoundingClientRect().width}px`);
      }
    });
    for (const { cell } of cells) observer.observe(cell);
    return () => observer.disconnect();
  });
}

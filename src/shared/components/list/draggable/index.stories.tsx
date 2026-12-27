import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { DraggableList } from ".";

interface ExampleItem {
  id: string;
  name: string;
}

interface ExampleProps {
  disabled?: boolean;
  /** Adds buttons that move and remove rows without dragging. */
  rowActions?: boolean;
}

function DraggableListExample({ disabled, rowActions }: ExampleProps) {
  const [items, setItems] = useState<Array<ExampleItem>>([
    { id: "one", name: "First image" },
    { id: "two", name: "Second image" },
    { id: "three", name: "Third image" },
  ]);
  const move = (from: number, to: number) => {
    setItems((previous) => {
      const next = [...previous];
      const [item] = next.splice(from, 1);
      if (item) next.splice(to, 0, item);
      return next;
    });
  };
  return (
    <DraggableList
      label="Images"
      items={items}
      getKey={(item) => item.id}
      getText={(item) => item.name}
      disabled={disabled}
      onMove={move}
    >
      {(item, index) =>
        rowActions ? (
          <>
            <span style={{ flex: 1 }}>{item.name}</span>
            <IconButton
              color="standard"
              tooltip={`Move ${item.name} up`}
              disabled={index === 0}
              icon={<MdSymbol>arrow_upward</MdSymbol>}
              onClick={() => move(index, index - 1)}
            />
            <IconButton
              color="standard"
              tooltip={`Move ${item.name} down`}
              disabled={index === items.length - 1}
              icon={<MdSymbol>arrow_downward</MdSymbol>}
              onClick={() => move(index, index + 1)}
            />
            <IconButton
              color="standard"
              tooltip={`Delete ${item.name}`}
              icon={<MdSymbol>delete</MdSymbol>}
              onClick={() => setItems((previous) => previous.filter(({ id }) => id !== item.id))}
            />
          </>
        ) : (
          item.name
        )
      }
    </DraggableList>
  );
}

const meta = preview.meta({
  title: "Components/List/Draggable",
  component: DraggableListExample,
});

export const Default = meta.story({});

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Reorder First image" })).toBeDisabled();
  },
});

/** Rows slide to their new places when buttons, rather than dragging, change the order. */
export const RowActions = meta.story({
  args: { rowActions: true },
});

export const KeyboardReordering = meta.story({
  play: async ({ canvas, userEvent }) => {
    const handle = canvas.getByRole("button", { name: "Reorder First image" });
    await userEvent.tab();
    await expect(handle).toHaveFocus();
    await userEvent.keyboard(" {ArrowDown} ");
    await waitFor(async () => {
      const rows = canvas.getAllByRole("listitem");
      await expect(rows[0]).toHaveTextContent("Second image");
      await expect(rows[1]).toHaveTextContent("First image");
      await expect(handle).toHaveFocus();
    });
    await userEvent.keyboard(" {ArrowDown}{Escape}");
    await waitFor(async () => {
      const rows = canvas.getAllByRole("listitem");
      await expect(rows[1]).toHaveTextContent("First image");
      await expect(rows[2]).toHaveTextContent("Third image");
      await expect(handle).toHaveFocus();
    });
  },
});

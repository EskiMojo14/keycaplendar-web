import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import preview from "#storybook/preview";

import { DraggableList } from ".";

interface ExampleItem {
  id: string;
  name: string;
}

interface ExampleProps {
  disabled?: boolean;
}

function DraggableListExample({ disabled }: ExampleProps) {
  const [items, setItems] = useState<Array<ExampleItem>>([
    { id: "one", name: "First image" },
    { id: "two", name: "Second image" },
    { id: "three", name: "Third image" },
  ]);
  return (
    <DraggableList
      label="Images"
      items={items}
      getKey={(item) => item.id}
      getText={(item) => item.name}
      disabled={disabled}
      onMove={(from, to) => {
        setItems((previous) => {
          const next = [...previous];
          const [item] = next.splice(from, 1);
          if (item) next.splice(to, 0, item);
          return next;
        });
      }}
    >
      {(item) => item.name}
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

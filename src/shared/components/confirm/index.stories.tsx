import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";

import { useConfirm } from "./context";
import { ConfirmProvider } from "./index";

interface ConfirmDemoProps {
  onResult: (confirmed: boolean) => void;
}

function ConfirmDemo({ onResult }: ConfirmDemoProps) {
  const confirm = useConfirm();
  const [result, setResult] = useState<string>();

  async function ask() {
    const confirmed = await confirm({
      title: "Remove this item?",
      description: "The item will no longer appear in the catalogue.",
      confirmLabel: "Remove item",
    });
    setResult(confirmed ? "Item removed" : "Item kept");
    onResult(confirmed);
  }

  return (
    <>
      <Button onClick={() => void ask()}>Open confirmation</Button>
      {result && <p>{result}</p>}
    </>
  );
}

function ConfirmStory(props: ConfirmDemoProps) {
  return (
    <ConfirmProvider>
      <ConfirmDemo {...props} />
    </ConfirmProvider>
  );
}

const meta = preview.meta({
  title: "Components/Confirmation",
  component: ConfirmStory,
  args: { onResult: fn() },
  parameters: { controls: { disable: true } },
});

export const Default = meta.story({});

export const Confirmation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open confirmation" }));
    await waitFor(() => expect(canvas.getByRole("alertdialog")).toBeVisible());
    await expect(args.onResult).not.toHaveBeenCalled();
  },
});

export const Confirmed = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open confirmation" }));
    await waitFor(() => expect(canvas.getByRole("alertdialog")).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Remove item" }));
    await waitFor(() => expect(canvas.getByText("Item removed")).toBeVisible());
    await expect(args.onResult).toHaveBeenCalledWith(true);
  },
});

export const Cancelled = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open confirmation" }));
    await waitFor(() => expect(canvas.getByRole("alertdialog")).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(canvas.getByText("Item kept")).toBeVisible());
    await expect(args.onResult).toHaveBeenCalledWith(false);
  },
});

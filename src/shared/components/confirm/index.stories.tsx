import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { useConfirm } from "./context";
import { ConfirmProvider } from "./index";

interface ConfirmDemoProps {
  onResult: (confirmed: boolean) => void;
  heroIcon?: boolean;
  destructive?: boolean;
}

function ConfirmDemo({ onResult, heroIcon = false, destructive = false }: ConfirmDemoProps) {
  const confirm = useConfirm();
  const [result, setResult] = useState<string>();

  async function ask() {
    const confirmed = await confirm({
      title: "Remove this item?",
      description: "The item will no longer appear in the catalogue.",
      heroIcon: heroIcon ? <MdSymbol size={24}>delete</MdSymbol> : undefined,
      confirmLabel: "Remove item",
      destructive,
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
  args: { onResult: fn(), heroIcon: false },
  parameters: { controls: { disable: true } },
});

export const Default = meta.story({});

export const HeroIcon = meta.story({
  args: { heroIcon: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open confirmation" }));
    await waitFor(() => expect(canvas.getByRole("alertdialog")).toBeVisible());
    await expect(canvas.getByText("delete")).toBeVisible();
  },
});

export const Confirmation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open confirmation" }));
    await waitFor(() => expect(canvas.getByRole("alertdialog")).toBeVisible());
    await expect(args.onResult).not.toHaveBeenCalled();
  },
});

export const DestructiveConfirmation = meta.story({
  args: { destructive: true },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open confirmation" }));
    await waitFor(() => expect(canvas.getByRole("alertdialog")).toBeVisible());
    await expect(canvas.getByRole("button", { name: "Cancel" })).toHaveFocus();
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

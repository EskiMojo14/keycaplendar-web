import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import preview from "#storybook/preview";

import { Dialog, DialogContent } from ".";
import type { DialogProps } from ".";

type DialogDemoProps = Pick<DialogProps, "closedby" | "variant"> & {
  fullBleed?: boolean;
  heroIcon?: boolean;
  showError?: boolean;
};

function DialogDemo({
  closedby = "any",
  fullBleed = false,
  heroIcon = false,
  showError = false,
  variant = "alert",
}: DialogDemoProps) {
  const [open, setOpen] = useState(false);
  const isStandard = variant === "standard";

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      <Dialog open={open} closedby={closedby} variant={variant} onClose={() => setOpen(false)}>
        {({ close }) => (
          <DialogContent
            title={isStandard ? "Changes saved" : "Delete this keycap set?"}
            description={
              isStandard
                ? "Your release details have been updated."
                : "This action cannot be undone."
            }
            heroIcon={heroIcon ? <MdSymbol size={24}>delete</MdSymbol> : undefined}
            fullBleed={fullBleed}
            error={showError ? "Could not delete the keycap set." : undefined}
            actions={
              isStandard ? (
                <Button color="filled" onClick={() => close()}>
                  Done
                </Button>
              ) : (
                <>
                  <Button color="text" onClick={() => close()}>
                    Cancel
                  </Button>
                  <Button color="filled" onClick={() => close("delete")}>
                    Delete
                  </Button>
                </>
              )
            }
          >
            {fullBleed ? (
              Array.from({ length: 12 }, (_, index) => (
                <p key={index}>Release calendar entry {index + 1}</p>
              ))
            ) : isStandard ? (
              <p>The release calendar will reflect your changes.</p>
            ) : (
              <p>Removing this set will also remove its release calendar entries.</p>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

const meta = preview.meta({
  title: "Components/Dialog",
  component: DialogDemo,
  args: { closedby: "any", fullBleed: false, heroIcon: false, showError: false, variant: "alert" },
  argTypes: {
    variant: {
      control: "select",
      options: ["alert", "standard"],
    },
    closedby: {
      control: "select",
      options: ["any", "closerequest", "none"],
    },
    fullBleed: {
      control: "boolean",
    },
    heroIcon: {
      control: "boolean",
    },
    showError: {
      control: "boolean",
    },
  },
  parameters: {
    layout: "centered",
    controls: { include: ["variant", "closedby", "fullBleed", "heroIcon", "showError"] },
    docs: {
      description: {
        component:
          "A controlled native modal dialog with accessible title and description slots, optional actions, cancelable close requests, form return values, and reduced-motion-aware top-layer transitions.",
      },
    },
  },
});

export const Default = meta.story({});

export const HeroIcon = meta.story({
  args: { heroIcon: true },
});

export const FullBleed = meta.story({
  args: { fullBleed: true },
});

export const ActionError = meta.story({
  args: { showError: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open dialog" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent("Could not delete the keycap set.");
  },
});

export const Standard = meta.story({
  args: { variant: "standard" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open dialog" }));

    const dialog = canvas.getByRole("dialog", { name: "Changes saved" });
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(canvas.queryByRole("alertdialog")).not.toBeInTheDocument();
  },
});

export const Form = meta.story({
  render: () => <FormDialogDemo />,
  parameters: { controls: { disable: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open form" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Profile name" }), "Cherry");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(canvas.getByText("Saved Cherry")).toBeVisible();
  },
});

function FormDialogDemo() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("");

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open form</Button>
      {saved && <p>Saved {saved}</p>}
      <Dialog open={open} closedby="closerequest" onClose={() => setOpen(false)}>
        {({ close, requestClose }) => (
          <DialogContent
            title="Create profile"
            actions={
              <>
                <Button color="text" onClick={() => requestClose()}>
                  Cancel
                </Button>
                <Button type="submit" form="dialog-form">
                  Save
                </Button>
              </>
            }
          >
            <form
              id="dialog-form"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const name = data.get("name");
                if (typeof name !== "string") throw new Error("Missing profile name");
                setSaved(name);
                close();
              }}
            >
              <TextField label="Profile name" name="name" required />
            </form>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

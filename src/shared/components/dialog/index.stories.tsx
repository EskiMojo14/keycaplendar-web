import { useState } from "react";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { Dialog, DialogContent } from "./index";
import type { DialogProps } from "./index";

type DialogDemoProps = Pick<DialogProps, "closedby"> & {
  fullBleed?: boolean;
  heroIcon?: boolean;
};

function DialogDemo({ closedby = "any", fullBleed = false, heroIcon = false }: DialogDemoProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      <Dialog open={open} closedby={closedby} onClose={() => setOpen(false)}>
        {({ close }) => (
          <DialogContent
            title="Delete this keycap set?"
            description="This action cannot be undone."
            heroIcon={heroIcon ? <MdSymbol size={24}>delete</MdSymbol> : undefined}
            fullBleed={fullBleed}
            actions={
              <>
                <Button color="text" onClick={() => close()}>
                  Cancel
                </Button>
                <Button color="filled" onClick={() => close("delete")}>
                  Delete
                </Button>
              </>
            }
          >
            {fullBleed ? (
              Array.from({ length: 12 }, (_, index) => (
                <p key={index}>Release calendar entry {index + 1}</p>
              ))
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
  args: { closedby: "any", fullBleed: false, heroIcon: false },
  argTypes: {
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
  },
  parameters: {
    layout: "centered",
    controls: { include: ["closedby", "fullBleed", "heroIcon"] },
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

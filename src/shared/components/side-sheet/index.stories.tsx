import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";

import { SideSheet } from "./index";

import "./stories.css";

interface SideSheetDemoProps {
  withBack?: boolean;
  longContent?: boolean;
  detached?: boolean;
}

function SideSheetDemo({
  withBack = false,
  longContent = false,
  detached = false,
}: SideSheetDemoProps) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState("Details");

  return (
    <div className="side-sheet-story">
      <main className="side-sheet-story__main">
        <h1>Release calendar</h1>
        <p>View the details alongside the calendar on a larger screen.</p>
        <Button onClick={() => setOpen(true)}>Show details</Button>
      </main>
      <SideSheet
        open={open}
        onOpenChange={setOpen}
        title={page}
        detached={detached}
        onBack={withBack ? () => setPage("Details") : undefined}
        actions={
          <>
            <Button onClick={() => setOpen(false)}>Save</Button>
            <Button color="outlined" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </>
        }
      >
        <p>Review the release details before saving.</p>
        <label>
          Notes
          <input />
        </label>
        {withBack && <Button onClick={() => setPage("More details")}>More details</Button>}
        {longContent &&
          Array.from({ length: 30 }, (_, index) => <p key={index}>Release entry {index + 1}</p>)}
      </SideSheet>
    </div>
  );
}

const meta = preview.meta({
  title: "Components/Side Sheet",
  component: SideSheetDemo,
  args: { withBack: false, longContent: false, detached: false },
  parameters: {
    layout: "fullscreen",
    controls: { include: ["withBack", "longContent", "detached"] },
  },
});

export const Responsive = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show details" }));
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "Details" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Details" })).not.toBeInTheDocument(),
    );
  },
});

export const WithBack = meta.story({ args: { withBack: true } });
export const Overflowing = meta.story({ args: { longContent: true } });
export const Detached = meta.story({
  args: { detached: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show details" }));
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "Details" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Details" })).not.toBeInTheDocument(),
    );
  },
});

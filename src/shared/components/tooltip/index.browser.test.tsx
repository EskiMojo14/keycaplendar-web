import { createRef } from "react";
import type { ComponentPropsWithRef } from "react";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { ExternalLinkIconButton, IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { withTooltip } from ".";

let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  container.style.padding = "96px";
  document.body.append(container);
});

test("keyboard focus opens a description and Escape dismisses it without activating the button", async () => {
  const onClick = vi.fn<() => void>();
  await page.render(
    <Button tooltip="Save your changes" onClick={onClick}>
      Save
    </Button>,
    { container },
  );
  const button = page.getByRole("button", { name: "Save", exact: true });
  const hint = page.getByText("Save your changes", { exact: true });
  await expect.element(button).toHaveAccessibleDescription("Save your changes");
  await expect.element(hint).not.toBeVisible();
  await userEvent.tab();
  await expect.element(hint).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(hint).not.toBeVisible();
  await expect.element(button).toHaveFocus();
  expect(onClick).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
});

test("a hint stays hoverable and outside presses dismiss it", async () => {
  await page.render(
    <>
      <Button tooltip="Supplemental text" tooltipOpts={{ delay: 20 }}>
        Hover me
      </Button>
      <Button style={{ marginInlineStart: 64 }}>Elsewhere</Button>
    </>,
    { container },
  );
  const button = page.getByRole("button", { name: "Hover me" });
  const hint = page.getByText("Supplemental text");
  await expect.element(button).toBeVisible();
  await button.hover();
  await expect.element(hint).toBeVisible();
  await hint.hover();
  await expect.element(hint).toBeVisible();
  await page.getByRole("button", { name: "Elsewhere" }).click();
  await expect.element(hint).not.toBeVisible();
});

test("the first hover waits, but switching to another hint has no hover delay", async () => {
  await page.render(
    <>
      <Button tooltip="First hint" tooltipOpts={{ delay: 1000 }}>
        First
      </Button>
      <Button
        tooltip="Second hint"
        tooltipOpts={{ delay: 10000 }}
        style={{ marginInlineStart: 64 }}
      >
        Second
      </Button>
    </>,
    { container },
  );
  const first = page.getByRole("button", { name: "First", exact: true });
  await expect.element(first).toBeVisible();
  const start = performance.now();
  await first.hover();
  await expect.element(page.getByText("First hint")).toBeVisible();
  expect(performance.now() - start).toBeGreaterThanOrEqual(950);

  await page.getByRole("button", { name: "Second", exact: true }).hover();
  await expect.element(page.getByRole("tooltip")).toHaveTextContent("Second hint");
  await expect.element(page.getByText("First hint")).not.toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByText("Second hint")).not.toBeVisible();
  const restarted = performance.now();
  await first.hover();
  await expect.element(page.getByText("First hint")).toBeVisible();
  expect(performance.now() - restarted).toBeGreaterThanOrEqual(950);
});

test("rich hint actions are reachable by keyboard without moving focus on open", async () => {
  const onClick = vi.fn<() => void>();
  await page.render(
    <Button
      tooltip={{
        subhead: "Storage",
        supporting: "Preferences stay in this browser.",
        actions: (
          <Button color="text" onClick={onClick}>
            Learn more
          </Button>
        ),
      }}
    >
      Details
    </Button>,
    { container },
  );
  const trigger = page.getByRole("button", { name: "Details" });
  await expect.element(trigger).toBeVisible();
  await userEvent.tab();
  const hint = page.getByRole("dialog", { name: "Storage" });
  await expect.element(hint).toBeVisible();
  await expect.element(trigger).toHaveFocus();
  await userEvent.tab();
  const action = page.getByRole("button", { name: "Learn more" });
  await expect.element(action).toHaveFocus();
  await expect.element(hint).toBeVisible();
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
  await expect.element(page.getByText("Preferences stay in this browser.")).not.toBeVisible();
});

test("opening another hint closes the previous hint without dismissing an enclosing popover", async () => {
  await page.render(
    <>
      <Button popoverTarget="tooltip-parent">Open parent</Button>
      <div id="tooltip-parent" popover="auto">
        <Button tooltip="First description" tooltipOpts={{ delay: 20 }}>
          First
        </Button>
        <Button
          tooltip="Second description"
          tooltipOpts={{ delay: 20 }}
          style={{ marginInlineStart: 64 }}
        >
          Second
        </Button>
      </div>
    </>,
    { container },
  );
  await page.getByRole("button", { name: "Open parent" }).click();
  await page.getByRole("button", { name: "First", exact: true }).hover();
  await expect.element(page.getByText("First description")).toBeVisible();
  await page.getByRole("button", { name: "Second", exact: true }).hover();
  await expect.element(page.getByText("Second description")).toBeVisible();
  await expect.element(page.getByText("First description")).not.toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByText("Second description")).not.toBeVisible();
  await expect.element(page.getByRole("button", { name: "Second", exact: true })).toBeVisible();
});

test("icon tooltips name the control and preserve forwarded refs without a duplicate description", async () => {
  const ref = createRef<HTMLButtonElement>();
  const popoverRef = createRef<HTMLDivElement>();
  const onFocus = vi.fn<() => void>();
  await page.render(
    <IconButton
      ref={ref}
      popoverRef={popoverRef}
      icon={<MdSymbol>favorite</MdSymbol>}
      tooltip="Favourite"
      onFocus={onFocus}
    />,
    { container },
  );
  const button = page.getByRole("button", { name: "Favourite", exact: true });
  await expect.element(button).toBeVisible();
  expect(ref.current).toBe(button.element());
  await expect.element(button).not.toHaveAttribute("aria-describedby");
  await expect.element(button).toHaveAttribute("title", "");
  await userEvent.tab();
  await expect.element(popoverRef.current).toBeVisible();
  expect(onFocus).toHaveBeenCalledOnce();
  await expect.element(button).toHaveAccessibleName("Favourite");
});

test("changing an icon tooltip updates its accessible name", async () => {
  const { rerender } = await page.render(
    <IconButton tooltip="Show password" icon={<MdSymbol>visibility</MdSymbol>} />,
    { container },
  );
  await expect.element(page.getByRole("button", { name: "Show password" })).toBeVisible();
  await rerender(<IconButton tooltip="Hide password" icon={<MdSymbol>visibility_off</MdSymbol>} />);
  const button = page.getByRole("button", { name: "Hide password" });
  await userEvent.tab();
  await expect.element(page.getByRole("tooltip")).toHaveTextContent("Hide password");
  await expect.element(button).toHaveAccessibleName("Hide password");
});

test("icon controls can show a concise tooltip with a distinct accessible name", async () => {
  await page.render(
    <>
      <IconButton
        tooltip="Edit"
        tooltipAsLabel={false}
        aria-label="Edit Example Blue"
        icon={<MdSymbol>edit</MdSymbol>}
      />
      <ExternalLinkIconButton
        href="#vendor"
        tooltip="Open"
        tooltipAsLabel={false}
        aria-label="Open Divinikey listing"
        icon={<MdSymbol>open_in_new</MdSymbol>}
      />
    </>,
    { container },
  );
  const button = page.getByRole("button", { name: "Edit Example Blue", exact: true });
  const link = page.getByRole("link", { name: "Open Divinikey listing", exact: true });
  await userEvent.tab();
  await expect.element(page.getByRole("tooltip")).toHaveTextContent("Edit");
  await expect.element(button).not.toHaveAttribute("aria-describedby");
  await userEvent.tab();
  await expect.element(page.getByRole("tooltip")).toHaveTextContent("Open");
  await expect.element(link).not.toHaveAttribute("aria-describedby");
});

test("tooltips stay opt-in and remove their description when omitted", async () => {
  const { rerender } = await page.render(<Button tooltip="Save your changes">Save</Button>, {
    container,
  });
  const button = page.getByRole("button", { name: "Save", exact: true });
  await expect.element(button).toHaveAccessibleDescription("Save your changes");
  await rerender(<Button>Save</Button>);
  await expect.element(button).not.toHaveAttribute("interestfor");
  await expect.element(button).not.toHaveAttribute("aria-describedby");
  await expect.element(page.getByText("Save your changes")).not.toBeInTheDocument();
  await rerender(
    <>
      <span id="existing-description">Existing help</span>
      <Button aria-describedby="existing-description" tooltip="New hint">
        Save
      </Button>
    </>,
  );
  await expect
    .element(page.getByRole("button", { name: "Save", exact: true }))
    .toHaveAccessibleDescription("Existing help");
});

test("ARIA-disabled buttons can explain unavailability without activating", async () => {
  const onClick = vi.fn<() => void>();
  await page.render(
    <>
      <Button disabled tooltip="Not available" onClick={onClick}>
        Disabled
      </Button>
      <Button aria-disabled="true" tooltip="Select an event first" onClick={onClick}>
        Unavailable
      </Button>
    </>,
    { container },
  );
  await expect.element(page.getByRole("button", { name: "Disabled" })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByText("Select an event first")).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard(" ");
  expect(onClick).not.toHaveBeenCalled();
  await expect.element(page.getByText("Not available", { exact: true })).not.toBeVisible();
});

function Link({ children, ...props }: ComponentPropsWithRef<"a">) {
  return <a {...props}>{children}</a>;
}

const TooltipLink = withTooltip(Link);

test("other triggers can explicitly use a plain tooltip as their accessible name", async () => {
  await page.render(
    <TooltipLink href="#palette" tooltip="Switch palette" tooltipAsLabel>
      <MdSymbol>palette</MdSymbol>
    </TooltipLink>,
    { container },
  );
  const link = page.getByRole("link", { name: "Switch palette" });
  await expect.element(link).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByText("Switch palette")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(link).toHaveAccessibleName("Switch palette");
});

test("the hover delay returns after an open hint's button is removed", async () => {
  const second = (
    <Button key="second" tooltip="Second hint" tooltipOpts={{ delay: 1000 }}>
      Second
    </Button>
  );
  const screen = await page.render(
    <>
      <Button key="first" tooltip="First hint" tooltipOpts={{ delay: 0 }}>
        First
      </Button>
      {second}
    </>,
    { container },
  );
  await page.getByRole("button", { name: "First", exact: true }).hover();
  await expect.element(page.getByText("First hint")).toBeVisible();
  await screen.rerender(<div style={{ paddingBlockStart: 96 }}>{second}</div>);
  const start = performance.now();
  await page.getByRole("button", { name: "Second", exact: true }).hover();
  await expect.element(page.getByText("Second hint")).toBeVisible();
  expect(performance.now() - start).toBeGreaterThanOrEqual(950);
});

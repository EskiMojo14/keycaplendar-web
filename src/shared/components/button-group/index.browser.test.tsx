import { createRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button, ExternalLinkButton } from "#/shared/components/button";
import { IconButton } from "#/shared/components/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { ButtonGroup } from "./index";

import "#/shared/styles/index.css";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  container.style.padding = "96px";
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  root.unmount();
  container.remove();
});

test("native Tab and group arrow navigation skip disabled buttons without activating controls", async () => {
  const onClick = vi.fn<() => void>();
  const ref = createRef<HTMLFieldSetElement>();
  root.render(
    <>
      <ButtonGroup ref={ref} aria-label="Actions">
        <Button onClick={onClick}>First</Button>
        <Button disabled>Unavailable</Button>
        <IconButton aria-label="Last" icon={<MdSymbol>done</MdSymbol>} onClick={onClick} />
      </ButtonGroup>
      <Button>Outside</Button>
    </>,
  );
  const first = page.getByRole("button", { name: "First" });
  const last = page.getByRole("button", { name: "Last", exact: true });
  await expect.element(first).toBeVisible();
  expect(ref.current).toBeInstanceOf(HTMLFieldSetElement);
  await userEvent.tab();
  await expect.element(first).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(last).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(first).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(last).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(first).toHaveFocus();
  expect(onClick).not.toHaveBeenCalled();
  await userEvent.tab();
  await expect.element(last).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Outside" })).toHaveFocus();
});

function SelectionDemo() {
  const [selected, setSelected] = useState("Day");
  return (
    <ButtonGroup variant="connected" aria-label="View" dir="rtl">
      {["Day", "Week"].map((view) => (
        <Button key={view} selected={selected === view} onClick={() => setSelected(view)}>
          {view}
        </Button>
      ))}
    </ButtonGroup>
  );
}

test("RTL focus movement preserves caller-controlled selection and native Enter/Space activation", async () => {
  root.render(<SelectionDemo />);
  const day = page.getByRole("button", { name: "Day" });
  const week = page.getByRole("button", { name: "Week" });
  await expect.element(day).toHaveAttribute("aria-pressed", "true");
  await userEvent.tab();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(week).toHaveFocus();
  await expect.element(day).toHaveAttribute("aria-pressed", "true");
  await expect.element(week).toHaveAttribute("aria-pressed", "false");
  await userEvent.keyboard("{Enter}");
  await expect.element(week).toHaveAttribute("aria-pressed", "true");
  await userEvent.keyboard("{ArrowRight} ");
  await expect.element(day).toHaveAttribute("aria-pressed", "true");
});

test("composition preserves anchor refs, tooltips and author-prevented keyboard events", async () => {
  const ref = createRef<HTMLAnchorElement>();
  root.render(
    <ButtonGroup aria-label="Resources">
      <ExternalLinkButton
        href="https://example.com"
        ref={ref}
        tooltip="Read the full guide"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") event.preventDefault();
        }}
      >
        Guide
      </ExternalLinkButton>
      <IconButton aria-label="Help" icon={<MdSymbol>help</MdSymbol>} />
    </ButtonGroup>,
  );
  const guide = page.getByRole("link", { name: "Guide" });
  await expect.element(guide).toHaveAccessibleDescription("Read the full guide");
  expect(ref.current).toBeInstanceOf(HTMLAnchorElement);
  await userEvent.tab();
  await expect.element(page.getByRole("tooltip")).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(guide).toHaveFocus();
});

test("rich tooltip actions and nested groups keep their own keyboard scope", async () => {
  root.render(
    <ButtonGroup aria-label="Outer">
      <Button
        tooltip={{
          subhead: "Storage",
          supporting: "Settings stay in this browser.",
          actions: <Button>Learn more</Button>,
        }}
      >
        Preferences
      </Button>
      <Button>Outer last</Button>
      <ButtonGroup aria-label="Inner">
        <Button>Inner first</Button>
        <Button>Inner last</Button>
      </ButtonGroup>
    </ButtonGroup>,
  );
  await expect.element(page.getByRole("button", { name: "Preferences" })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("dialog", { name: "Storage" })).toBeVisible();
  await userEvent.tab();
  const action = page.getByRole("button", { name: "Learn more" });
  await expect.element(action).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(action).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Inner first" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("button", { name: "Inner last" })).toHaveFocus();
});

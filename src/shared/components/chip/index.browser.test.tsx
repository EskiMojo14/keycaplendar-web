import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { createRef, useRef, useState } from "react";
import type { MouseEventHandler } from "react";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import {
  AssistChip,
  ExternalLinkAssistChip,
  ExternalLinkInputChip,
  FilterChip,
  InputChip,
  InternalLinkAssistChip,
  InternalLinkFilterChip,
  InternalLinkInputChip,
  InternalLinkSuggestionChip,
  SuggestionChip,
} from "./index";

let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  container.style.padding = "96px";
  document.body.append(container);
});

function Filters() {
  const [selected, setSelected] = useState(false);
  return (
    <div style={{ display: "flex", gap: 32 }}>
      <FilterChip selected={selected} onClick={() => setSelected(!selected)}>
        Unread
      </FilterChip>
      <FilterChip disabled>Unavailable</FilterChip>
      <ExternalLinkAssistChip>Not a destination yet</ExternalLinkAssistChip>
      <FilterChip selected={false}>Starred</FilterChip>
    </div>
  );
}

test("filter selection uses native Enter and Space without duplicate activation", async () => {
  await page.render(<Filters />, { container });
  const unread = page.getByRole("button", { name: "Unread", exact: true });
  const starred = page.getByRole("button", { name: "Starred", exact: true });
  await userEvent.tab();
  await expect.element(unread).toHaveFocus();
  await expect.element(unread).toHaveAttribute("aria-pressed", "false");
  await userEvent.keyboard("{Enter}");
  await expect.element(unread).toHaveAttribute("aria-pressed", "true");
  await expect.element(unread).toHaveAccessibleName("Unread");
  await userEvent.keyboard(" ");
  await expect.element(unread).toHaveAttribute("aria-pressed", "false");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(starred).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(unread).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(starred).toHaveFocus();
});

test("arrow navigation follows RTL and respects caller cancellation", async () => {
  await page.render(
    <div dir="rtl" style={{ display: "flex", gap: 32 }}>
      <AssistChip>First</AssistChip>
      <SuggestionChip onKeyDown={(event) => event.preventDefault()}>Second</SuggestionChip>
      <InputChip>Third</InputChip>
    </div>,
    { container },
  );
  const first = page.getByRole("button", { name: "First" });
  const second = page.getByRole("button", { name: "Second" });
  const third = page.getByRole("button", { name: "Third" });
  await userEvent.tab();
  await expect.element(first).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(third).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(second).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(second).toHaveFocus();
});

function Recipients() {
  const [names, setNames] = useState(["Alex", "Sam"]);
  const fallbackRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <div style={{ display: "flex", gap: 32 }}>
        {names.map((name) => (
          <InputChip
            key={name}
            onRemove={() => {
              setNames(names.filter((item) => item !== name));
              if (names.length === 1) fallbackRef.current?.focus();
            }}
            removeLabel={`Remove ${name}`}
          >
            {name}
          </InputChip>
        ))}
      </div>
      <button ref={fallbackRef} type="button">
        Add recipient
      </button>
    </>
  );
}

test("input removal has a distinct action, supports Delete/Backspace and preserves focus", async () => {
  await page.render(<Recipients />, { container });
  const alex = page.getByRole("button", { name: "Alex", exact: true });
  const sam = page.getByRole("button", { name: "Sam", exact: true });
  await alex.click();
  await expect.element(alex).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Remove Alex" })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Remove Alex" })).toHaveFocus();
  await userEvent.keyboard("{Backspace}");
  await expect.element(alex).not.toBeInTheDocument();
  await expect.element(sam).toHaveFocus();
  await userEvent.keyboard("{Delete}");
  await expect.element(sam).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Add recipient" })).toHaveFocus();
});

test("removing the final chip in a row focuses the previous primary action", async () => {
  await page.render(<Recipients />, { container });
  await page.getByRole("button", { name: "Remove Sam" }).click();
  await expect
    .element(page.getByRole("button", { name: "Sam", exact: true }))
    .not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Alex", exact: true })).toHaveFocus();
});

test("aria-disabled chips and their remove controls remain discoverable but cannot activate", async () => {
  const onClick = vi.fn<() => void>();
  const onRemove = vi.fn<() => void>();
  await page.render(
    <div style={{ display: "flex", gap: 32 }}>
      <AssistChip disabled>Skipped</AssistChip>
      <InputChip
        aria-disabled
        onClick={onClick}
        onRemove={onRemove}
        removeLabel="Remove required recipient"
        tooltip="This recipient is required"
      >
        Required recipient
      </InputChip>
      <AssistChip>Next action</AssistChip>
    </div>,
    { container },
  );
  const primary = page.getByRole("button", { name: "Required recipient", exact: true });
  const remove = page.getByRole("button", { name: "Remove required recipient" });
  await userEvent.tab();
  await expect.element(primary).toHaveFocus();
  await expect.element(primary).toHaveAccessibleDescription("This recipient is required");
  await userEvent.keyboard("{Escape}{Enter}{Delete}");
  await primary.click({ force: true });
  await userEvent.tab();
  await expect.element(remove).toHaveFocus();
  await expect.element(remove).toBeDisabled();
  await userEvent.keyboard(" {Backspace}");
  await remove.click({ force: true });
  expect(onClick).not.toHaveBeenCalled();
  expect(onRemove).not.toHaveBeenCalled();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("button", { name: "Next action" })).toHaveFocus();
});

test("external input links keep anchor activation separate from removal and preserve native refs", async () => {
  const ref = createRef<HTMLAnchorElement>();
  const onClick = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  const onRemove = vi.fn<() => void>();
  await page.render(
    <ExternalLinkInputChip
      ref={ref}
      href="https://example.com/alex"
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
      onRemove={onRemove}
      removeLabel="Remove Alex"
    >
      Alex
    </ExternalLinkInputChip>,
    { container },
  );
  const link = page.getByRole("link", { name: "Alex", exact: true });
  await expect.element(link).toHaveAttribute("href", "https://example.com/alex");
  await expect.element(link).toHaveAttribute("target", "_blank");
  expect(ref.current).toBeInstanceOf(HTMLAnchorElement);
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
  await userEvent.keyboard(" ");
  expect(onClick).toHaveBeenCalledOnce();
  await page.getByRole("button", { name: "Remove Alex" }).click();
  expect(onRemove).toHaveBeenCalledOnce();
  expect(onClick).toHaveBeenCalledOnce();
});

test("disabled external links suppress normal, auxiliary and removal actions", async () => {
  const onClick = vi.fn<() => void>();
  const onRemove = vi.fn<() => void>();
  await page.render(
    <ExternalLinkInputChip
      href="https://example.com"
      aria-disabled
      onClick={onClick}
      onAuxClick={onClick}
      onRemove={onRemove}
      removeLabel="Remove unavailable contact"
    >
      Unavailable contact
    </ExternalLinkInputChip>,
    { container },
  );
  const link = page.getByRole("link", { name: "Unavailable contact", exact: true });
  await expect.element(link).not.toHaveAttribute("href");
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await userEvent.keyboard("{Enter}{Delete}");
  await link.click({ force: true });
  await link.click({ button: "middle", force: true });
  await page.getByRole("button", { name: "Remove unavailable contact" }).click({ force: true });
  expect(onClick).not.toHaveBeenCalled();
  expect(onRemove).not.toHaveBeenCalled();
});

test("internal chips navigate through the router, expose current-page state and honor disabled", async () => {
  const ref = createRef<HTMLAnchorElement>();
  const rootRoute = createRootRoute({
    component: () => (
      <div style={{ display: "flex", gap: 32 }}>
        <InternalLinkFilterChip ref={ref} to="/{-$tab}">
          Home
        </InternalLinkFilterChip>
        <InternalLinkSuggestionChip to="/{-$tab}" hash="suggested">
          Suggested
        </InternalLinkSuggestionChip>
        <InternalLinkInputChip to="/{-$tab}" hash="disabled" disabled>
          Unavailable
        </InternalLinkInputChip>
        <InternalLinkAssistChip
          to="/{-$tab}"
          hash="cancelled"
          onClick={(event) => event.preventDefault()}
        >
          Cancel
        </InternalLinkAssistChip>
      </div>
    ),
  });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const routeTree = rootRoute.addChildren([indexRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  await page.render(<RouterProvider router={router} />, { container });
  const home = page.getByRole("link", { name: "Home", exact: true });
  await expect.element(home).toHaveAttribute("aria-current", "page");
  await expect.element(home).not.toHaveAttribute("aria-pressed");
  expect(ref.current).toBeInstanceOf(HTMLAnchorElement);
  await page.getByRole("link", { name: "Suggested" }).click();
  await expect.poll(() => router.state.location.hash).toBe("suggested");
  await page.getByRole("link", { name: "Unavailable", exact: true }).click({ force: true });
  await page.getByRole("link", { name: "Cancel", exact: true }).click();
  expect(router.state.location.hash).toBe("suggested");
});

test("filter selection and removal give haptic feedback", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(
    <>
      <Filters />
      <Recipients />
    </>,
    { container },
  );
  await page.getByRole("button", { name: "Unread", exact: true }).click();
  expect(triggerHaptic).toHaveBeenLastCalledWith("selection");
  await page.getByRole("button", { name: "Alex", exact: true }).click();
  expect(triggerHaptic).toHaveBeenCalledTimes(1);
  await page.getByRole("button", { name: "Remove Alex" }).click();
  expect(triggerHaptic).toHaveBeenLastCalledWith("light");
  expect(triggerHaptic).toHaveBeenCalledTimes(2);
});

test("internal filter links give selection feedback only when changing destination", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const rootRoute = createRootRoute({
    component: () => (
      <div style={{ display: "flex", gap: 32 }}>
        <InternalLinkFilterChip to="/{-$tab}" params={{ tab: undefined }}>
          Calendar
        </InternalLinkFilterChip>
        <InternalLinkFilterChip to="/{-$tab}" params={{ tab: "live" }}>
          Live
        </InternalLinkFilterChip>
        <InternalLinkFilterChip
          to="/{-$tab}"
          params={{ tab: "archive" }}
          onClick={(event) => event.preventDefault()}
        >
          Cancelled
        </InternalLinkFilterChip>
      </div>
    ),
  });
  const tabRoute = createRoute({ getParentRoute: () => rootRoute, path: "/{-$tab}" });
  const routeTree = rootRoute.addChildren([tabRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  await page.render(<RouterProvider router={router} />, { container });
  await page.getByRole("link", { name: "Calendar" }).click();
  expect(triggerHaptic).not.toHaveBeenCalled();
  await page.getByRole("link", { name: "Live" }).click();
  await expect.poll(() => router.state.location.pathname).toBe("/live");
  expect(triggerHaptic).toHaveBeenCalledExactlyOnceWith("selection");
  await page.getByRole("link", { name: "Cancelled" }).click();
  expect(router.state.location.pathname).toBe("/live");
  expect(triggerHaptic).toHaveBeenCalledExactlyOnceWith("selection");
});

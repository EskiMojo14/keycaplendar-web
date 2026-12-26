import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import type { MouseEventHandler, SubmitEventHandler } from "react";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";

import { Card, CardAction, CardPrimary, ExternalLinkCardAction, InternalLinkCardAction } from ".";

let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  container.style.padding = "32px";
  document.body.append(container);
});

test("content cards preserve headings and independent controls without an extra tab stop", async () => {
  const save = vi.fn<() => void>();
  const dismiss = vi.fn<() => void>();
  await page.render(
    <Card aria-labelledby="plan-title">
      <h2 id="plan-title">Weekend plan</h2>
      <p>Walk by the river.</p>
      <footer>
        <Button onClick={dismiss}>Dismiss plan</Button>
        <Button onClick={save}>Save plan</Button>
      </footer>
    </Card>,
    { container },
  );
  await expect.element(page.getByRole("article", { name: "Weekend plan" })).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "Weekend plan" })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Dismiss plan" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(dismiss).toHaveBeenCalledOnce();
  expect(save).not.toHaveBeenCalled();
  await userEvent.tab();
  await userEvent.keyboard(" ");
  expect(save).toHaveBeenCalledOnce();
});

test("the primary action covers card content, keeps a concise name, and uses native button keys", async () => {
  const activate = vi.fn<() => void>();
  const submit = vi.fn<SubmitEventHandler<HTMLFormElement>>((event) => event.preventDefault());
  await page.render(
    <form onSubmit={submit}>
      <Card hasAction variant="filled">
        <svg role="img" aria-label="River path" viewBox="0 0 320 180">
          <path fill="currentColor" d="M0 0H320V180H0Z" />
        </svg>
        <h2>
          <CardAction onClick={activate}>Open weekend plan</CardAction>
        </h2>
        <p>Walk by the river.</p>
      </Card>
    </form>,
    { container },
  );
  const action = page.getByRole("button", { name: "Open weekend plan", exact: true });
  await expect.element(page.getByRole("heading", { name: "Open weekend plan" })).toBeVisible();
  await page.getByRole("img", { name: "River path" }).click({ force: true });
  expect(activate).toHaveBeenCalledOnce();
  await page.getByText("Walk by the river.").click({ force: true });
  expect(activate).toHaveBeenCalledTimes(2);
  await expect.element(action).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  expect(activate).toHaveBeenCalledTimes(4);
  expect(submit).not.toHaveBeenCalled();
});

test("a bounded primary action leaves the footer and its controls independent", async () => {
  const open = vi.fn<() => void>();
  const save = vi.fn<() => void>();
  await page.render(
    <Card hasAction>
      <CardPrimary>
        <svg role="img" aria-label="River path" viewBox="0 0 320 180">
          <path fill="currentColor" d="M0 0H320V180H0Z" />
        </svg>
        <h2>
          <CardAction onClick={open}>Open plan</CardAction>
        </h2>
        <p>Walk by the river.</p>
      </CardPrimary>
      <footer>
        <span>Plan actions</span>
        <Button onClick={save}>Save plan</Button>
      </footer>
    </Card>,
    { container },
  );
  await page.getByRole("img", { name: "River path" }).click({ force: true });
  await page.getByText("Walk by the river.").click({ force: true });
  expect(open).toHaveBeenCalledTimes(2);
  await page.getByText("Plan actions").click();
  expect(open).toHaveBeenCalledTimes(2);
  await page.getByRole("button", { name: "Save plan" }).click();
  expect(save).toHaveBeenCalledOnce();
  expect(open).toHaveBeenCalledTimes(2);
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("button", { name: "Open plan" })).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  expect(open).toHaveBeenCalledTimes(4);
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Save plan" })).toHaveFocus();
});

test("the primary hit area reaches the footer divider across the full card width", async () => {
  const open = vi.fn<() => void>();
  const save = vi.fn<() => void>();
  await page.render(
    <Card hasAction aria-label="Weekend plan">
      <CardPrimary>
        <h2>
          <CardAction onClick={open}>Open plan</CardAction>
        </h2>
        <p>Walk by the river.</p>
      </CardPrimary>
      <footer>
        <Button onClick={save}>Save plan</Button>
      </footer>
    </Card>,
    { container },
  );
  const card = page.getByRole("article", { name: "Weekend plan" });
  const footer = card.element().querySelector("footer");
  if (!footer) throw new Error("Card footer unavailable");
  const cardBounds = card.element().getBoundingClientRect();
  const dividerY = footer.getBoundingClientRect().top - cardBounds.top;

  await card.click({ position: { x: 1, y: dividerY - 2 } });
  await card.click({ position: { x: cardBounds.width / 2, y: dividerY - 2 } });
  await card.click({ position: { x: cardBounds.width - 1, y: dividerY - 2 } });
  expect(open).toHaveBeenCalledTimes(3);

  await card.click({ position: { x: 1, y: dividerY + 2 } });
  expect(open).toHaveBeenCalledTimes(3);
  await page.getByRole("button", { name: "Save plan" }).click();
  expect(save).toHaveBeenCalledOnce();
  expect(open).toHaveBeenCalledTimes(3);
});

test("a disabled bounded primary action does not disable separate actions", async () => {
  const open = vi.fn<() => void>();
  const save = vi.fn<() => void>();
  await page.render(
    <Card hasAction>
      <CardPrimary>
        <h2>
          <CardAction aria-disabled onClick={open}>
            Open plan
          </CardAction>
        </h2>
        <p>Plan details.</p>
      </CardPrimary>
      <footer>
        <Button onClick={save}>Save plan</Button>
      </footer>
    </Card>,
    { container },
  );
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Open plan" })).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  await page.getByText("Plan details.").click({ force: true });
  expect(open).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Save plan" }).click();
  expect(save).toHaveBeenCalledOnce();
});

test("a bounded link retains native navigation behavior without covering footer actions", async () => {
  const navigate = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  const save = vi.fn<() => void>();
  await page.render(
    <Card hasAction>
      <CardPrimary>
        <h2>
          <ExternalLinkCardAction href="https://example.com/plan" onClick={navigate}>
            Read plan
          </ExternalLinkCardAction>
        </h2>
        <p>Plan details.</p>
      </CardPrimary>
      <footer>
        <Button onClick={save}>Save plan</Button>
      </footer>
    </Card>,
    { container },
  );
  await page.getByText("Plan details.").click({ force: true });
  expect(navigate).toHaveBeenCalledOnce();
  await page.getByRole("button", { name: "Save plan" }).click();
  expect(save).toHaveBeenCalledOnce();
  expect(navigate).toHaveBeenCalledOnce();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard(" ");
  expect(navigate).toHaveBeenCalledOnce();
  await userEvent.keyboard("{Enter}");
  expect(navigate).toHaveBeenCalledTimes(2);
});

test("disabled primary actions block pointer and keyboard activation and can be re-enabled", async () => {
  const activate = vi.fn<() => void>();
  const result = await page.render(
    <Card hasAction variant="filled">
      <h2>
        <CardAction aria-disabled onClick={activate}>
          Open plan
        </CardAction>
      </h2>
      <p>Plan details.</p>
    </Card>,
    { container },
  );
  const action = page.getByRole("button", { name: "Open plan" });
  await userEvent.tab();
  await expect.element(action).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  await action.click({ force: true });
  expect(activate).not.toHaveBeenCalled();
  await result.rerender(
    <Card hasAction variant="filled">
      <h2>
        <CardAction onClick={activate}>Open plan</CardAction>
      </h2>
      <p>Plan details.</p>
    </Card>,
  );
  await expect.element(action).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(activate).toHaveBeenCalledOnce();
});

test("card links retain native link behavior and disabled links cannot navigate", async () => {
  const activate = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  const result = await page.render(
    <Card hasAction>
      <h2>
        <ExternalLinkCardAction href="https://example.com/plan" onClick={activate}>
          Read plan
        </ExternalLinkCardAction>
      </h2>
    </Card>,
    { container },
  );
  const link = page.getByRole("link", { name: "Read plan" });
  await expect.element(link).toHaveAttribute("href", "https://example.com/plan");
  await userEvent.tab();
  await userEvent.keyboard(" ");
  expect(activate).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(activate).toHaveBeenCalledOnce();
  await result.rerender(
    <Card hasAction>
      <h2>
        <ExternalLinkCardAction
          href="https://example.com/plan"
          aria-disabled
          onClick={activate}
          onAuxClick={activate}
        >
          Read plan
        </ExternalLinkCardAction>
      </h2>
    </Card>,
  );
  await expect.element(link).not.toHaveAttribute("href");
  await expect.element(link).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await link.click({ force: true });
  await link.click({ button: "middle", force: true });
  expect(activate).toHaveBeenCalledOnce();
});

test("internal card links navigate using the real router", async () => {
  const rootRoute = createRootRoute({
    component: () => (
      <Card hasAction>
        <h2>
          <InternalLinkCardAction to="/{-$tab}" hash="plan">
            Open calendar plan
          </InternalLinkCardAction>
        </h2>
      </Card>
    ),
  });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const routeTree = rootRoute.addChildren([indexRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  await page.render(<RouterProvider router={router} />, { container });
  await page.getByRole("link", { name: "Open calendar plan" }).click();
  await expect.poll(() => router.state.location.hash).toBe("plan");
});

test("an independent control stays clickable above a whole-card action", async () => {
  const open = vi.fn<() => void>();
  const save = vi.fn<() => void>();
  await page.render(
    <Card hasAction aria-label="Weekend plan">
      <button type="button" onClick={save}>
        Save plan
      </button>
      <h2>
        <CardAction onClick={open}>Open plan</CardAction>
      </h2>
    </Card>,
    { container },
  );
  await page.getByRole("button", { name: "Save plan" }).click();
  expect(save).toHaveBeenCalledOnce();
  expect(open).not.toHaveBeenCalled();
});

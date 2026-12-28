import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  linkOptions,
  RouterProvider,
} from "@tanstack/react-router";
import type { MouseEventHandler, ReactNode } from "react";
import { expect, test, vi } from "vite-plus/test";
import { cdp, page, userEvent } from "vite-plus/test/browser";

import { Carousel } from ".";
import type { CarouselItem } from ".";

const items: Array<CarouselItem> = [
  { id: "lake", label: "Lake", content: "Lake", onClick: () => {} },
  { id: "coast", label: "Coast", content: "Coast", onClick: () => {} },
  { id: "forest", label: "Forest", content: "Forest", onClick: () => {} },
  { id: "dunes", label: "Dunes", content: "Dunes", onClick: () => {} },
];

async function setReducedMotion(value: "reduce" | "") {
  await cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value }],
  });
}

function createCarouselTestRouter(carousel: ReactNode) {
  const root = createRootRoute({ component: () => carousel });
  const signIn = createRoute({ getParentRoute: () => root, path: "sign-in" });
  const routeTree = root.addChildren([signIn]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  return createRouter({ routeTree, history });
}

test("internal links forward their router destination", async () => {
  const router = createCarouselTestRouter(
    <Carousel
      label="Explore"
      items={[
        {
          id: "sign-in",
          label: "Sign in",
          content: "Sign in",
          ...linkOptions({ to: "/sign-in", search: { error: "callback" }, hash: "account" }),
        },
      ]}
    />,
  );
  await router.load();
  await page.render(<RouterProvider router={router} />);

  const signIn = page.getByRole("link", { name: "Sign in" });
  await expect.element(signIn).toHaveAttribute("href", "/sign-in?error=callback#account");
  await signIn.click();
  await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
});

test("disabled router links remain focusable and do not navigate", async () => {
  const activate = vi.fn<MouseEventHandler<HTMLAnchorElement>>();
  const router = createCarouselTestRouter(
    <Carousel
      label="Explore"
      items={[
        {
          id: "sign-in",
          label: "Sign in",
          content: "Sign in",
          disabled: true,
          onClick: activate,
          ...linkOptions({ to: "/sign-in" }),
        },
      ]}
    />,
  );
  await router.load();
  await page.render(<RouterProvider router={router} />);

  const signIn = page.getByRole("link", { name: "Sign in" });
  await expect.element(signIn).toHaveAttribute("aria-disabled", "true");
  await expect.element(signIn).not.toHaveAttribute("href");
  await userEvent.tab();
  await expect.element(signIn).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await signIn.click({ force: true });
  await signIn.click({ button: "middle", force: true });
  expect(activate).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe("/");
});

test("dragging a router link scrolls the carousel without navigating", async () => {
  const activate = vi.fn<MouseEventHandler<HTMLAnchorElement>>();
  const router = createCarouselTestRouter(
    <div style={{ width: 320 }}>
      <Carousel
        label="Explore"
        variant="hero"
        itemHeight={160}
        items={[
          {
            id: "sign-in",
            label: "Sign in",
            content: "Sign in",
            onClick: activate,
            ...linkOptions({ to: "/sign-in" }),
          },
          { id: "coast", label: "Coast", content: "Coast", onClick: () => {} },
          { id: "forest", label: "Forest", content: "Forest", onClick: () => {} },
        ]}
      />
    </div>,
  );
  await router.load();
  await page.render(<RouterProvider router={router} />);

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const bounds = page.getByRole("link", { name: "Sign in" }).element().getBoundingClientRect();
  const start = { x: bounds.left + bounds.width * 0.75, y: bounds.top + 80 };
  await userEvent.pointer([
    { coords: start, keys: "[MouseLeft>]" },
    { coords: { x: start.x - 4, y: start.y } },
    { coords: { x: start.x - 10, y: start.y } },
    { coords: { x: start.x - 120, y: start.y } },
    { keys: "[/MouseLeft]" },
  ]);
  expect(activate).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe("/");
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 3");
});

test("external links work without a router and retain their native destination", async () => {
  const activate = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  const { rerender } = await page.render(
    <Carousel
      label="Explore"
      items={[
        {
          id: "guide",
          label: "Read the guide",
          content: "Read the guide",
          href: "https://example.com/guide",
          target: "_blank",
          rel: "noopener noreferrer",
          onClick: activate,
        },
      ]}
    />,
  );

  const guide = page.getByRole("link", { name: "Read the guide" });
  await expect.element(guide).toHaveAttribute("href", "https://example.com/guide");
  await expect.element(guide).toHaveAttribute("target", "_blank");
  await expect.element(guide).toHaveAttribute("rel", "noopener noreferrer");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(activate).toHaveBeenCalledOnce();

  await rerender(
    <Carousel
      label="Explore"
      items={[
        {
          id: "guide",
          label: "Read the guide",
          content: "Read the guide",
          href: "https://example.com/guide",
          disabled: true,
          onClick: activate,
        },
      ]}
    />,
  );
  await expect.element(guide).not.toHaveAttribute("href");
  await expect.element(guide).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await guide.click({ button: "middle", force: true });
  expect(activate).toHaveBeenCalledOnce();
});

test("navigation announces the settled item and retains focus at the end", async () => {
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" items={items} itemWidth={180} itemHeight={160} />
    </div>,
  );

  const next = page.getByRole("button", { name: "Next item" });
  const previous = page.getByRole("button", { name: "Previous item" });
  await expect.element(previous).toHaveAttribute("aria-disabled", "true");
  await expect.element(next).toHaveAttribute("aria-disabled", "false");

  await userEvent.click(next);
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 4");
  await userEvent.click(next);
  await userEvent.click(next);
  await expect.element(page.getByRole("status")).toHaveTextContent("Dunes, 4 of 4");
  await expect.element(next).toHaveAttribute("aria-disabled", "true");
  await expect.element(next).toHaveFocus();
  await expect.element(previous).toHaveAttribute("aria-disabled", "false");
});

test("arrow keys move between items without activating a disabled action", async () => {
  const openLake = vi.fn<() => void>();
  const openCoast = vi.fn<() => void>();
  const openForest = vi.fn<() => void>();
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel
        label="Destinations"
        itemWidth={180}
        itemHeight={160}
        items={[
          { id: "lake", label: "Lake", content: "Lake", onClick: openLake },
          { id: "coast", label: "Coast", content: "Coast", onClick: openCoast, disabled: true },
          { id: "forest", label: "Forest", content: "Forest", onClick: openForest },
        ]}
      />
    </div>,
  );

  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Lake" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("button", { name: "Coast" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(openLake).not.toHaveBeenCalled();
  expect(openCoast).not.toHaveBeenCalled();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("button", { name: "Forest" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(openForest).toHaveBeenCalledOnce();
});

test("arrow navigation follows right-to-left reading order", async () => {
  await page.render(
    <div dir="rtl" style={{ width: 320 }}>
      <Carousel label="Destinations" items={items} itemWidth={180} itemHeight={160} />
    </div>,
  );

  await userEvent.tab();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("button", { name: "Coast" })).toHaveFocus();
});

test("a full-screen carousel uses vertical keyboard navigation", async () => {
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" items={items} variant="full-screen" itemHeight={160} />
    </div>,
  );

  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("button", { name: "Coast" })).toHaveFocus();
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 4");
});

test("full-screen browsing lets the page scroll past the last item", async () => {
  await page.render(
    <div>
      <Carousel
        label="Destinations"
        items={items}
        variant="full-screen"
        itemHeight={window.innerHeight - 80}
      />
      <p style={{ height: 800 }}>More destinations</p>
    </div>,
  );

  const next = page.getByRole("button", { name: "Next item" });
  await expect.element(next).toHaveAttribute("aria-disabled", "false");
  await userEvent.click(next);
  await userEvent.click(next);
  await userEvent.click(next);
  await expect.element(page.getByRole("status")).toHaveTextContent("Dunes, 4 of 4");
  window.scrollTo(0, 0);

  await userEvent.wheel(page.getByRole("button", { name: "Dunes" }), { delta: { y: 500 } });
  await expect.poll(() => window.scrollY).toBeGreaterThan(0);
});

test("controls update when items change without resizing the carousel", async () => {
  const { rerender } = await page.render(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" items={items.slice(0, 1)} itemWidth={180} itemHeight={160} />
    </div>,
  );

  await rerender(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" items={items} itemWidth={180} itemHeight={160} />
    </div>,
  );
  const next = page.getByRole("button", { name: "Next item" });
  await expect.element(next).toHaveAttribute("aria-disabled", "false");
  await userEvent.click(next);
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 4");

  await rerender(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" items={[]} itemWidth={180} itemHeight={160} />
    </div>,
  );
  await expect.element(page.getByText("There are no items to show.")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Next item" })).not.toBeInTheDocument();

  await rerender(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" items={items} itemWidth={180} itemHeight={160} />
    </div>,
  );
  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  await expect
    .element(page.getByRole("button", { name: "Previous item" }))
    .toHaveAttribute("aria-disabled", "true");
  await expect.element(page.getByRole("status")).toHaveTextContent("");
});

test.each([
  { variant: "uncontained", name: "uncontained" },
  { variant: "uncontained-multi-aspect", name: "mixed-aspect" },
] as const)(
  "$name navigation reaches items that share the final scroll position",
  async ({ variant }) => {
    await page.render(
      <div style={{ width: 540 }}>
        <Carousel
          label="Destinations"
          variant={variant}
          itemWidth={180}
          itemHeight={160}
          items={items.map((item, index) => ({
            ...item,
            aspectRatio: index === 0 ? 16 / 9 : 1,
          }))}
        />
      </div>,
    );

    const next = page.getByRole("button", { name: "Next item" });
    await expect.element(next).toHaveAttribute("aria-disabled", "false");
    await userEvent.click(next);
    await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 4");
    await userEvent.click(next);
    await expect.element(page.getByRole("status")).toHaveTextContent("Forest, 3 of 4");
    await userEvent.click(next);
    await expect.element(page.getByRole("status")).toHaveTextContent("Dunes, 4 of 4");
    await expect.element(next).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(page.getByRole("button", { name: "Previous item" }));
    await expect.element(page.getByRole("status")).toHaveTextContent("Forest, 3 of 4");
  },
);

test("clicking an item with reduced motion activates it and scrolls to it", async () => {
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(() => setReducedMotion(""));
  await setReducedMotion("reduce");
  const activated = vi.fn<(id: string) => void>();
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel
        label="Destinations"
        itemWidth={180}
        itemHeight={160}
        items={items.map(({ id, label, content }) => ({
          id,
          label,
          content,
          onClick: () => activated(id),
        }))}
      />
    </div>,
  );

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const coast = page.getByRole("button", { name: "Coast" });
  const { left, top } = coast.element().getBoundingClientRect();
  await userEvent.pointer({ coords: { x: left + 20, y: top + 80 }, keys: "[MouseLeft>]" });
  await expect.element(coast).toHaveFocus();
  expect(coast.element().getBoundingClientRect().left).toBeCloseTo(left, 1);
  await userEvent.pointer("[/MouseLeft]");

  expect(activated).toHaveBeenCalledExactlyOnceWith("coast");
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 4");
  expect(coast.element().getBoundingClientRect().left).toBeLessThan(left);
});

test("clicking an item scrolls to it when an earlier press only focused it", async () => {
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" itemWidth={180} itemHeight={160} items={items} />
    </div>,
  );

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const coast = page.getByRole("button", { name: "Coast" });
  const { left, top } = coast.element().getBoundingClientRect();
  const coords = { x: left + 20, y: top + 80 };
  await userEvent.pointer({ coords, keys: "[MouseMiddle]" });
  await expect.element(coast).toHaveFocus();
  expect(coast.element().getBoundingClientRect().left).toBeCloseTo(left, 1);

  await userEvent.pointer({ coords, keys: "[MouseLeft]" });
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 4");
  expect(coast.element().getBoundingClientRect().left).toBeLessThan(left);
});

test("dragging an item does not activate it", async () => {
  const openLake = vi.fn<() => void>();
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel
        label="Destinations"
        variant="hero"
        itemHeight={160}
        items={[
          { id: "lake", label: "Lake", content: "Lake", onClick: openLake },
          { id: "coast", label: "Coast", content: "Coast", onClick: () => {} },
          { id: "forest", label: "Forest", content: "Forest", onClick: () => {} },
        ]}
      />
    </div>,
  );

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const lake = page.getByRole("button", { name: "Lake" }).element();
  const bounds = lake.getBoundingClientRect();
  const start = { x: bounds.left + bounds.width * 0.75, y: bounds.top + 80 };
  const end = { x: start.x - 100, y: start.y };
  await userEvent.pointer([
    { coords: start, keys: "[MouseLeft>]" },
    { coords: end },
    { keys: "[/MouseLeft]" },
  ]);
  expect(openLake).not.toHaveBeenCalled();
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 3");
});

test("dragging a link scrolls the carousel without opening it", async () => {
  const openLake = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel
        label="Destinations"
        variant="hero"
        itemHeight={160}
        items={[
          {
            id: "lake",
            label: "Lake",
            content: "Lake",
            href: "https://example.com/lake",
            onClick: openLake,
          },
          { id: "coast", label: "Coast", content: "Coast", onClick: () => {} },
          { id: "forest", label: "Forest", content: "Forest", onClick: () => {} },
        ]}
      />
    </div>,
  );

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const bounds = page.getByRole("link", { name: "Lake" }).element().getBoundingClientRect();
  const start = { x: bounds.left + bounds.width * 0.75, y: bounds.top + 80 };
  await userEvent.pointer([
    { coords: start, keys: "[MouseLeft>]" },
    { coords: { x: start.x - 4, y: start.y } },
    { coords: { x: start.x - 10, y: start.y } },
    { coords: { x: start.x - 120, y: start.y } },
    { keys: "[/MouseLeft]" },
  ]);
  expect(openLake).not.toHaveBeenCalled();
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 3");
});

test("releasing outside the carousel does not start a drag on later hover", async () => {
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel label="Destinations" items={items} itemWidth={180} itemHeight={160} />
    </div>,
  );

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const carousel = page.getByRole("region", { name: "Destinations" }).element();
  const bounds = carousel.getBoundingClientRect();
  const lake = page.getByRole("button", { name: "Lake" }).element();
  const start = { x: bounds.right - 3, y: bounds.top + 80 };
  await userEvent.pointer([
    { coords: start, keys: "[MouseLeft>]" },
    { coords: { x: bounds.right + 1, y: start.y } },
    { keys: "[/MouseLeft]" },
  ]);
  const leftBeforeHover = lake.getBoundingClientRect().left;
  await userEvent.pointer({ coords: { x: bounds.right - 60, y: start.y } });
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  expect(lake.getBoundingClientRect().left).toBeCloseTo(leftBeforeHover, 1);
});

test.each([
  { variant: "multi-browse", name: "multi-browse" },
  { variant: "uncontained", name: "uncontained" },
] as const)("$name dragging announces the item reached", async ({ variant }) => {
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel
        label="Destinations"
        variant={variant}
        items={items}
        itemWidth={180}
        itemHeight={160}
      />
    </div>,
  );

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const bounds = page.getByRole("button", { name: "Lake" }).element().getBoundingClientRect();
  const start = { x: bounds.left + bounds.width * 0.75, y: bounds.top + 80 };
  const end = { x: start.x - 110, y: start.y };
  await userEvent.pointer([
    { coords: start, keys: "[MouseLeft>]" },
    { coords: end },
    { keys: "[/MouseLeft]" },
  ]);
  await expect.element(page.getByRole("status")).toHaveTextContent("Coast, 2 of 4");
  await expect
    .element(page.getByRole("button", { name: "Previous item" }))
    .toHaveAttribute("aria-disabled", "false");
});

test("an item's caption remains visible while dragging resizes it", async () => {
  await page.render(
    <div style={{ width: 320 }}>
      <Carousel
        label="Destinations"
        itemWidth={180}
        itemHeight={160}
        items={[
          { id: "lake", label: "Lake", content: <span>Lake caption</span>, onClick: () => {} },
          { id: "coast", label: "Coast", content: "Coast", onClick: () => {} },
          { id: "forest", label: "Forest", content: "Forest", onClick: () => {} },
        ]}
      />
    </div>,
  );

  await expect
    .element(page.getByRole("button", { name: "Next item" }))
    .toHaveAttribute("aria-disabled", "false");
  const lake = page.getByRole("button", { name: "Lake" }).element();
  const bounds = lake.getBoundingClientRect();
  const start = { x: bounds.left + bounds.width * 0.75, y: bounds.top + 80 };
  const end = { x: start.x - 40, y: start.y };
  await userEvent.pointer({ coords: start, keys: "[MouseLeft>]" });
  await userEvent.pointer({ coords: end });
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  await expect.element(page.getByText("Lake caption")).toBeVisible();
  await userEvent.pointer("[/MouseLeft]");
});

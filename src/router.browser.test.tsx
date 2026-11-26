import {
  createMemoryHistory,
  Link,
  RouterProvider,
  useLocation,
  type RootRouteOptions,
} from "@tanstack/react-router";
import { Fragment, type PropsWithChildren } from "react";
import { afterEach, expect, onTestFinished, test, vi, type MockInstance } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { getRouter } from "./router";

afterEach(() => {
  vi.restoreAllMocks();
});

interface NavigationTestLayoutProps extends PropsWithChildren {
  showHeading: boolean;
}

function NavigationTestLayout({ children, showHeading }: NavigationTestLayoutProps) {
  const pathname = useLocation({ select: (location) => location.pathname });
  return (
    <>
      <nav aria-label="Primary">
        <Link to="/">Home</Link>
        <Link to="/statistics/$tab" params={{ tab: "overview" }}>
          Statistics
        </Link>
        <Link to="/$tab" params={{ tab: "keyboards" }}>
          Explore
        </Link>
        <Link to="/" hash="details">
          Home details
        </Link>
      </nav>
      <main aria-label="Page content">
        {showHeading && <h1>{pathname}</h1>}
        {children}
        <p id="details">Upcoming plans</p>
      </main>
    </>
  );
}

function createNavigationRouter(showHeading = true) {
  const router = getRouter();
  const rootOptions: typeof router.routeTree.options & Pick<RootRouteOptions, "shellComponent"> =
    router.routeTree.options;
  const shellComponent = rootOptions.shellComponent;
  // The browser runner already owns html/head/body.
  rootOptions.shellComponent = Fragment;
  onTestFinished(() => {
    rootOptions.shellComponent = shellComponent;
  });

  const history = createMemoryHistory({ initialEntries: ["/"] });
  router.update({
    ...router.options,
    history,
    scrollRestoration: false,
    InnerWrap: ({ children }) => (
      <NavigationTestLayout showHeading={showHeading}>{children}</NavigationTestLayout>
    ),
  });
  return router;
}

async function finishViewTransition(
  startViewTransition: MockInstance<Document["startViewTransition"]>,
) {
  const result = startViewTransition.mock.results.at(-1);
  if (result?.type === "return") await result.value.finished;
}

test("global view transitions preserve native navigation, history and destination focus", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  const home = page.getByRole("heading", { name: "/", exact: true });
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await expect.element(home).not.toHaveFocus();
  await finishViewTransition(startViewTransition);
  startViewTransition.mockClear();

  await page.getByRole("link", { name: "Statistics", exact: true }).click();
  const statistics = page.getByRole("heading", { name: "/statistics/overview", exact: true });
  await expect.element(page.getByText('Hello "/statistics/"!')).toBeVisible();
  await expect.element(statistics).toHaveFocus();
  expect(startViewTransition).toHaveBeenCalledOnce();
  await finishViewTransition(startViewTransition);

  router.history.back();
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await expect.element(home).toHaveFocus();
  await finishViewTransition(startViewTransition);
  router.history.forward();
  await expect.element(page.getByText('Hello "/statistics/"!')).toBeVisible();
  await expect.element(statistics).toHaveFocus();
  expect(startViewTransition).toHaveBeenCalledTimes(3);
  await finishViewTransition(startViewTransition);
});

test("hash navigation preserves focus and an animation opt-out still focuses the new page", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await finishViewTransition(startViewTransition);
  const details = page.getByRole("link", { name: "Home details" });
  await details.click();
  await expect.element(details).toHaveFocus();
  await expect.poll(() => router.state.location.hash).toBe("details");
  await finishViewTransition(startViewTransition);
  startViewTransition.mockClear();

  await router.navigate({
    to: "/statistics/$tab",
    params: { tab: "overview" },
    viewTransition: false,
  });
  await expect
    .element(page.getByRole("heading", { name: "/statistics/overview", exact: true }))
    .toHaveFocus();
  expect(startViewTransition).not.toHaveBeenCalled();
});

test("rapid navigation can supersede an unfinished transition without unhandled rejections", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await finishViewTransition(startViewTransition);

  await router.navigate({ to: "/statistics/$tab", params: { tab: "overview" } });
  await router.navigate({ to: "/$tab", params: { tab: "keyboards" } });
  await router.navigate({ to: "/" });

  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "/", exact: true })).toHaveFocus();
  await finishViewTransition(startViewTransition);
});

test("unsupported browsers navigate normally and focus main when there is no heading", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(document, "startViewTransition");
  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    value: undefined,
  });
  try {
    const router = createNavigationRouter(false);
    await page.render(<RouterProvider router={router} />);
    await expect.element(page.getByText('Hello "/"!')).toBeVisible();
    await page.getByRole("link", { name: "Explore", exact: true }).click();
    await expect.element(page.getByText('Hello "/explore/"!')).toBeVisible();
    await expect.element(page.getByRole("main", { name: "Page content" })).toHaveFocus();
  } finally {
    if (descriptor) Object.defineProperty(document, "startViewTransition", descriptor);
    else Reflect.deleteProperty(document, "startViewTransition");
  }
});

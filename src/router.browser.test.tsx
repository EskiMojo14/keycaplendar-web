import {
  createMemoryHistory,
  getRouteApi,
  Link,
  RouterProvider,
  useLocation,
  type RootRouteOptions,
} from "@tanstack/react-router";
import { Fragment, type PropsWithChildren } from "react";
import { afterEach, expect, onTestFinished, test, vi, type MockInstance } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";

import { getRouter } from "./router";

const statisticsRouteApi = getRouteApi("/statistics/$tab");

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
        <Link to="/{-$tab}">Home</Link>
        <Link to="/statistics/$tab" params={{ tab: "summary" }}>
          Statistics
        </Link>
        <Link to="/{-$tab}" hash="details">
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

function NavigationTabTestLayout({ children }: PropsWithChildren) {
  const tab = statisticsRouteApi.useMatch({
    shouldThrow: false,
    select: (match) => match.params.tab,
  });
  return (
    <main>
      <TabNav aria-label="Statistics views" panelId="statistics-content">
        <InternalLinkTab to="/statistics/$tab" params={{ tab: "summary" }}>
          Summary
        </InternalLinkTab>
        <InternalLinkTab to="/statistics/$tab" params={{ tab: "timelines" }}>
          Timelines
        </InternalLinkTab>
        <InternalLinkTab to="/statistics/$tab" params={{ tab: "vendors" }} disabled>
          Vendors
        </InternalLinkTab>
      </TabNav>
      <TabPanels id="statistics-content">
        <h1>{tab ? `/statistics/${tab}` : "Loading statistics"}</h1>
        {children}
      </TabPanels>
    </main>
  );
}

function createNavigationRouter(showHeading = true, tabs = false) {
  const router = getRouter();
  const rootOptions: typeof router.routeTree.options & Pick<RootRouteOptions, "shellComponent"> =
    router.routeTree.options;
  const shellComponent = rootOptions.shellComponent;
  // The browser runner already owns html/head/body.
  rootOptions.shellComponent = Fragment;
  onTestFinished(() => {
    rootOptions.shellComponent = shellComponent;
  });

  const history = createMemoryHistory({ initialEntries: [tabs ? "/statistics/summary" : "/"] });
  router.update({
    ...router.options,
    history,
    scrollRestoration: false,
    InnerWrap: tabs
      ? NavigationTabTestLayout
      : ({ children }) => (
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

test("pathname changes focus the destination heading without moving initial focus", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  const home = page.getByRole("heading", { name: "/", exact: true });
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await expect.element(home).not.toHaveFocus();
  await finishViewTransition(startViewTransition);

  await page.getByRole("link", { name: "Statistics", exact: true }).click();
  const statistics = page.getByRole("heading", { name: "/statistics/summary", exact: true });
  await expect.element(page.getByText('Hello "/statistics/$tab"!')).toBeVisible();
  await expect.element(statistics).toHaveFocus();
  await finishViewTransition(startViewTransition);
});

test("hash updates preserve the focused control", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await finishViewTransition(startViewTransition);
  const details = page.getByRole("link", { name: "Home details" });
  await details.click();
  await expect.poll(() => router.state.location.hash).toBe("details");
  await finishViewTransition(startViewTransition);
  await expect.element(details).toHaveFocus();
});

test("rapid navigation can supersede an unfinished transition without unhandled rejections", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await finishViewTransition(startViewTransition);

  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await router.navigate({ to: "/statistics/$tab", params: { tab: "timelines" } });
  await router.navigate({ to: "/{-$tab}" });

  await expect.element(page.getByText('Hello "/"!')).toBeVisible();
  await finishViewTransition(startViewTransition);
});

test("pathname changes focus main when the destination has no heading", async () => {
  const router = createNavigationRouter(false);
  router.update({ ...router.options, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText('Hello "/"!')).toBeVisible();

  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect.element(page.getByRole("main", { name: "Page content" })).toHaveFocus();
});

test("a failed route loader shows the global error and retry loads the page", async () => {
  const router = createNavigationRouter(false, true);
  router.update({ ...router.options, defaultViewTransition: false });
  const route = router.routesById["/statistics/$tab"];
  const originalLoader = route.options.loader;
  let fail = true;
  route.options.loader = () => {
    if (fail) throw new Error("Private loader details");
    return undefined;
  };
  onTestFinished(() => {
    route.options.loader = originalLoader;
  });

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect.element(page.getByText("Private loader details")).not.toBeInTheDocument();

  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();

  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByText("summary", { exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("heading", { name: "Something went wrong" }))
    .not.toBeInTheDocument();
});

test("retry recovers from a route render error", async () => {
  const router = createNavigationRouter(false, true);
  router.update({ ...router.options, defaultViewTransition: false });
  const route = router.routesById["/statistics/$tab"];
  const originalComponent = route.options.component;
  let fail = true;
  route.options.component = () => {
    if (fail) throw new Error("Render failed");
    return <p>Page recovered</p>;
  };
  onTestFinished(() => {
    route.options.component = originalComponent;
  });

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  fail = false;
  page.getByRole("button", { name: "Try again" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("Page recovered")).toBeVisible();
});

test("the root route uses the same error view and can recover", async () => {
  const router = createNavigationRouter(false, true);
  router.update({ ...router.options, defaultViewTransition: false });
  const originalLoader = router.routeTree.options.loader;
  let fail = true;
  router.routeTree.options.loader = () => {
    if (fail) throw new Error("Root load failed");
    return undefined;
  };
  onTestFinished(() => {
    router.routeTree.options.loader = originalLoader;
  });

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByText("summary", { exact: true })).toBeVisible();
});

test("navigation tabs select directional panel transitions for links and browser history", async () => {
  const transitions = vi.spyOn(document, "startViewTransition");
  const panels = vi.spyOn(Element.prototype, "startViewTransition");
  const router = createNavigationRouter(true, true);
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText('Hello "/statistics/$tab"!')).toBeVisible();
  await finishViewTransition(transitions);
  await page.getByRole("link", { name: "Timelines", exact: true }).click();
  await expect.element(page.getByRole("heading", { name: "/statistics/timelines" })).toHaveFocus();
  const forward = panels.mock.results.at(-1);
  expect(forward?.value.types.has("tabs-forward")).toBe(true);
  expect(forward?.value.types.has("tabs-navigation")).toBe(true);
  await finishViewTransition(panels);
  router.history.back();
  await expect.element(page.getByRole("heading", { name: "/statistics/summary" })).toHaveFocus();
  const backward = panels.mock.results.at(-1);
  expect(backward?.value.types.has("tabs-backward")).toBe(true);
  await finishViewTransition(panels);
});

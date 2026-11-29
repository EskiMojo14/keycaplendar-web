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

import { Fab } from "#/shared/components/buttons/fab";
import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";

import { getRouter } from "./router";
import { RootLayout } from "./routes/__root";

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
  const beforeLoad = rootOptions.beforeLoad;
  // The browser runner already owns html/head/body.
  rootOptions.shellComponent = Fragment;
  // The browser test server does not host Start server functions.
  rootOptions.beforeLoad = async () => ({ signedIn: false });
  onTestFinished(() => {
    rootOptions.shellComponent = shellComponent;
    rootOptions.beforeLoad = beforeLoad;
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

test("the router provides its Redux store through router context", () => {
  const router = getRouter();

  expect(router.options.context.store).toBeDefined();
});

test("pathname changes focus the destination heading without moving initial focus", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  const home = page.getByRole("heading", { name: "/", exact: true });
  await expect.element(page.getByText("calendar", { exact: true })).toBeVisible();
  await expect.element(home).not.toHaveFocus();
  await finishViewTransition(startViewTransition);

  await page.getByRole("link", { name: "Statistics", exact: true }).click();
  const statistics = page.getByRole("heading", { name: "/statistics/summary", exact: true });
  await expect.element(page.getByText("summary", { exact: true })).toBeVisible();
  await expect.element(statistics).toHaveFocus();
  await finishViewTransition(startViewTransition);
});

test("hash updates preserve the focused control", async () => {
  const startViewTransition = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText("calendar", { exact: true })).toBeVisible();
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
  await expect.element(page.getByText("calendar", { exact: true })).toBeVisible();
  await finishViewTransition(startViewTransition);

  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await router.navigate({ to: "/statistics/$tab", params: { tab: "timelines" } });
  await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });

  await expect.element(page.getByText("calendar", { exact: true })).toBeVisible();
  await finishViewTransition(startViewTransition);
});

test("pathname changes focus main when the destination has no heading", async () => {
  const router = createNavigationRouter(false);
  router.update({ ...router.options, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByText("calendar", { exact: true })).toBeVisible();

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
    return { slowPromise: Promise.resolve() };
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
  await expect.element(page.getByText("summary", { exact: true })).toBeVisible();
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

test("the shell shows each route's app bar and keeps navigation tabs connected to their content", async () => {
  const documentTransitions = vi.spyOn(document, "startViewTransition");
  const transitions = vi.spyOn(Element.prototype, "startViewTransition");
  const router = createNavigationRouter();
  const mySetsRoute = router.routesById["/(signed-in)/my-sets/$tab"];
  const beforeLoad = mySetsRoute.options.beforeLoad;
  // The browser test server does not host Start server functions.
  mySetsRoute.options.beforeLoad = undefined;
  onTestFinished(() => {
    mySetsRoute.options.beforeLoad = beforeLoad;
  });
  router.update({ ...router.options, InnerWrap: RootLayout });
  await page.render(<RouterProvider router={router} />);

  await expect.element(page.getByRole("heading", { name: "KeycapLendar", level: 1 })).toBeVisible();
  const exploreTabs = page.getByRole("navigation", { name: "Explore views" });
  await expect
    .element(exploreTabs.getByRole("link", { name: "Calendar" }))
    .toHaveAttribute("aria-current", "page");
  await finishViewTransition(documentTransitions);
  await router.navigate({ to: "/{-$tab}", params: { tab: "live" } });
  await expect.element(page.getByText("live", { exact: true })).toBeVisible();
  const forward = transitions.mock.results.at(-1);
  expect(forward?.value.types.has("tabs-forward")).toBe(true);

  await finishViewTransition(transitions);
  router.history.back();
  await expect.element(page.getByText("calendar", { exact: true })).toBeVisible();
  const backward = transitions.mock.results.at(-1);
  expect(backward?.value.types.has("tabs-backward")).toBe(true);
  await finishViewTransition(transitions);

  await router.navigate({
    to: "/statistics/$tab",
    params: { tab: "summary" },
    viewTransition: false,
  });
  await expect.element(page.getByRole("heading", { name: "Statistics", level: 1 })).toBeVisible();
  await expect.element(page.getByRole("navigation", { name: "Statistics views" })).toBeVisible();
  await expect.element(exploreTabs).not.toBeInTheDocument();

  await router.navigate({
    to: "/my-sets/$tab",
    params: { tab: "favorites" },
    viewTransition: false,
  });
  await expect.element(page.getByRole("heading", { name: "My Sets", level: 1 })).toBeVisible();
  await expect.element(page.getByRole("navigation", { name: "Personal set views" })).toBeVisible();
});

test("route app bar navigation and actions are interactive and change with the route", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const route = router.routesById["/(explore)/{-$tab}"];
  const originalStaticData = route.options.staticData;
  const navigateBack = vi.fn<() => void>();
  const openSearch = vi.fn<() => void>();

  route.options.staticData = {
    ...originalStaticData,
    appBar: {
      title: "Explore",
      tabs: originalStaticData?.appBar?.tabs,
      navigation: <button onClick={navigateBack}>Go back</button>,
      actions: (
        <>
          <button onClick={openSearch}>Search</button>
          <button>Filter</button>
        </>
      ),
    },
  };
  onTestFinished(() => {
    route.options.staticData = originalStaticData;
  });

  await page.render(<RouterProvider router={router} />);
  const navigation = page.getByRole("button", { name: "Go back" });
  const action = page.getByRole("button", { name: "Search" });
  await expect.element(page.getByRole("navigation", { name: "Explore views" })).toBeVisible();
  await expect.element(page.getByRole("link", { name: "Account" })).toBeVisible();
  navigation.element().focus();
  await userEvent.keyboard("{Enter}");
  expect(navigateBack).toHaveBeenCalledOnce();
  await userEvent.tab();
  await expect.element(action).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(openSearch).toHaveBeenCalledOnce();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Filter" })).toHaveFocus();

  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect.element(page.getByRole("heading", { name: "Statistics" })).toBeVisible();
  await expect.element(page.getByRole("link", { name: "Account" })).toBeVisible();
  await expect.element(navigation).not.toBeInTheDocument();
  await expect.element(action).not.toBeInTheDocument();
});

test("signed-out navigation hides My Sets and opens sign-in from Account", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);

  await expect.element(page.getByRole("link", { name: "My Sets" })).not.toBeInTheDocument();
  await page.getByRole("link", { name: "Account" }).click();
  await expect.element(page.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible();
});

test("route FABs change with navigation and disappear on an unknown page", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const explore = router.routesById["/(explore)/{-$tab}"];
  const statistics = router.routesById["/statistics/$tab"];
  const originalExplore = explore.options.staticData;
  const originalStatistics = statistics.options.staticData;
  const create = vi.fn<() => void>();
  explore.options.staticData = {
    ...originalExplore,
    fab: <Fab aria-label="Create set" icon={<MdSymbol>add</MdSymbol>} onClick={create} />,
  };
  statistics.options.staticData = {
    ...originalStatistics,
    fab: <Fab aria-label="Edit statistics" icon={<MdSymbol>edit</MdSymbol>} />,
  };
  onTestFinished(() => {
    explore.options.staticData = originalExplore;
    statistics.options.staticData = originalStatistics;
  });

  await page.render(<RouterProvider router={router} />);
  const createFab = page.getByRole("button", { name: "Create set" });
  await createFab.click();
  expect(create).toHaveBeenCalledOnce();
  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect.element(createFab).not.toBeInTheDocument();
  const editFab = page.getByRole("button", { name: "Edit statistics" });
  await expect.element(editFab).toBeVisible();
  router.history.push("/not/a/real/page");
  await expect.element(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect.element(editFab).not.toBeInTheDocument();
});

test("the shell does not show a matched route's app bar for an unknown page", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "KeycapLendar", level: 1 })).toBeVisible();

  router.history.push("/not/a/real/page");
  await expect
    .element(page.getByRole("heading", { name: "Page not found", level: 1 }))
    .toBeVisible();
  await expect
    .element(page.getByRole("heading", { name: "KeycapLendar", level: 1 }))
    .not.toBeInTheDocument();
});

test("the shell restores the route app bar after a loader error is retried", async () => {
  const router = createNavigationRouter(false, true);
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const route = router.routesById["/statistics/$tab"];
  const originalLoader = route.options.loader;
  let fail = true;
  route.options.loader = () => {
    if (fail) throw new Error("Statistics failed to load");
    return { slowPromise: Promise.resolve() };
  };
  onTestFinished(() => {
    route.options.loader = originalLoader;
  });

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect
    .element(page.getByRole("heading", { name: "Statistics", level: 1 }))
    .not.toBeInTheDocument();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByRole("heading", { name: "Statistics", level: 1 })).toBeVisible();
});

test("the shell gives the error fallback the page heading when a route fails to render", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const route = router.routesById["/statistics/$tab"];
  const originalComponent = route.options.component;
  const originalStaticData = route.options.staticData;
  route.options.staticData = {
    ...originalStaticData,
    fab: <Fab aria-label="Edit statistics" icon={<MdSymbol>edit</MdSymbol>} />,
  };
  let fail = true;
  route.options.component = () => {
    if (fail) throw new Error("Statistics failed to render");
    return <p>Page recovered</p>;
  };
  onTestFinished(() => {
    route.options.component = originalComponent;
    route.options.staticData = originalStaticData;
  });

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "KeycapLendar", level: 1 })).toBeVisible();
  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect
    .element(page.getByRole("heading", { name: "Something went wrong", level: 1 }))
    .toBeVisible();
  await expect
    .element(page.getByRole("heading", { name: "Something went wrong", level: 1 }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("heading", { name: "Statistics", level: 1 }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Edit statistics" }))
    .not.toBeInTheDocument();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByRole("heading", { name: "Statistics", level: 1 })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Edit statistics" })).toBeVisible();
});

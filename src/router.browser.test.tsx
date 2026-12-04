import {
  createMemoryHistory,
  getRouteApi,
  HeadContent,
  Link,
  rootRouteId,
  RouterProvider,
  useLocation,
  type RootRouteOptions,
} from "@tanstack/react-router";
import { Fragment, type PropsWithChildren } from "react";
import {
  afterEach,
  describe,
  expect,
  it,
  onTestFinished,
  test,
  vi,
  type MockInstance,
} from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";
import type { ThemePreference } from "#/shared/constants/preferences";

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
  const loader = rootOptions.loader;
  // The browser runner already owns html/head/body.
  rootOptions.shellComponent = Fragment;
  // The browser test server does not host Start server functions.
  rootOptions.beforeLoad = async () => ({ account: null });
  rootOptions.loader = async () => ({
    theme: "system",
    contrast: "system",
    density: "medium",
    seedColor: null,
  });
  onTestFinished(() => {
    rootOptions.shellComponent = shellComponent;
    rootOptions.beforeLoad = beforeLoad;
    rootOptions.loader = loader;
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

function MetadataTestLayout({ children }: PropsWithChildren) {
  return (
    <>
      <HeadContent />
      {children}
    </>
  );
}

describe("root color-scheme metadata", () => {
  it("reflects the system default and updates when the root loader refreshes", async () => {
    const router = createNavigationRouter();
    let theme: ThemePreference = "system";
    router.routeTree.options.loader = () => ({
      theme,
      contrast: "system",
      density: "medium",
      seedColor: null,
    });
    router.update({
      ...router.options,
      InnerWrap: MetadataTestLayout,
      defaultViewTransition: false,
    });

    await page.render(<RouterProvider router={router} />);
    // The initial route commit can complete after the render helper returns.
    await expect.element(page.getByText("calendar", { exact: true })).toBeVisible();
    const { head } = document;
    const selector = 'meta[name="color-scheme"]';
    const colorScheme = () => head.querySelector(selector)?.getAttribute("content");
    await expect.poll(colorScheme).toBe("light dark");

    theme = "dark";
    await router.invalidate({ filter: (match) => match.id === rootRouteId, sync: true });

    await expect.poll(colorScheme).toBe("dark");
    expect(head.querySelectorAll(selector)).toHaveLength(1);
  });
});

test("page and social metadata update on navigation without duplicate tags", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: MetadataTestLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await expect.poll(() => document.title).toBe("Keycap Calendar | Keycaplendar");

  await router.navigate({ to: "/statistics/$tab", params: { tab: "vendors" } });
  await expect.poll(() => document.title).toBe("Keycap Vendor Statistics | Keycaplendar");
  const canonical = document.head.querySelectorAll('link[rel="canonical"]');
  expect(canonical).toHaveLength(1);
  const vendorsUrl = "https://keycaplendar.eskimojo.dev/statistics/vendors";
  expect(canonical[0]?.getAttribute("href")).toBe(vendorsUrl);
  expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(
    vendorsUrl,
  );
  expect(document.head.querySelector('meta[name="twitter:url"]')?.getAttribute("content")).toBe(
    vendorsUrl,
  );
  const logoUrl = "https://keycaplendar.eskimojo.dev/logo512.png";
  expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(
    logoUrl,
  );
  expect(document.head.querySelector('meta[name="twitter:image"]')?.getAttribute("content")).toBe(
    logoUrl,
  );
  expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
  expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
    "Explore keycap group buy statistics by vendor.",
  );
  expect(document.head.querySelectorAll('meta[property="og:title"]')).toHaveLength(1);
  expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(
    document.title,
  );
  expect(document.head.querySelector('meta[name="twitter:title"]')?.getAttribute("content")).toBe(
    document.title,
  );

  await router.navigate({ to: "/{-$tab}", params: { tab: "calendar" } });
  await expect.poll(() => document.title).toBe("Keycap Calendar | Keycaplendar");
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://keycaplendar.eskimojo.dev/",
  );
  expect(document.head.querySelector('meta[name="twitter:url"]')?.getAttribute("content")).toBe(
    "https://keycaplendar.eskimojo.dev/",
  );
  expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
    "Explore the keycap calendar for upcoming group buys and release dates.",
  );
});

test("sign-in metadata is not indexable and public navigation restores indexing", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: MetadataTestLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await router.navigate({ to: "/sign-in", search: { error: "callback" } });
  await expect.poll(() => document.title).toBe("Sign in | Keycaplendar");
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://keycaplendar.eskimojo.dev/sign-in",
  );
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
    "noindex, follow",
  );
  await router.navigate({ to: "/{-$tab}", params: { tab: "live" } });
  await expect.poll(() => document.title).toBe("Live Keycap Group Buys | Keycaplendar");
  expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(1);
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
    "index, follow",
  );
});

test("personal set views use tab-specific metadata without exposing account data", async () => {
  const router = createNavigationRouter();
  const signedIn = router.routesById["/_signed-in"];
  const beforeLoad = signedIn.options.beforeLoad;
  // The browser test server does not host the signed-in guard's server function.
  signedIn.options.beforeLoad = async () => undefined;
  onTestFinished(() => {
    signedIn.options.beforeLoad = beforeLoad;
  });
  router.update({ ...router.options, InnerWrap: MetadataTestLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await router.navigate({ to: "/my-sets/$tab", params: { tab: "favorites" } });
  await expect.poll(() => document.title).toBe("Favourite Keycap Sets | Keycaplendar");
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
    "noindex, follow",
  );
  await router.navigate({ to: "/my-sets/$tab", params: { tab: "hidden" } });
  await expect.poll(() => document.title).toBe("Hidden Keycap Sets | Keycaplendar");
  expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
    "View and manage the keycap sets you have hidden on Keycaplendar.",
  );
});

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

test("clicking the current link does not start a view transition", async () => {
  using transitions = vi.spyOn(document, "startViewTransition");
  const router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("heading", { name: "Calendar is coming soon" }))
    .toBeVisible();
  await finishViewTransition(transitions);
  transitions.mockClear();

  const resolved = new Promise<void>((resolve) => {
    const unsubscribe = router.subscribe("onResolved", () => {
      unsubscribe();
      resolve();
    });
  });
  const home = page.getByRole("link", { name: "Home", exact: true });
  await home.click();
  await resolved;

  expect(transitions).not.toHaveBeenCalled();
  await expect.element(home).toHaveFocus();

  await page.getByRole("link", { name: "Home details" }).click();
  await expect.poll(() => router.state.location.hash).toBe("details");
  expect(transitions).toHaveBeenCalledOnce();
  await finishViewTransition(transitions);
  transitions.mockClear();

  await page.getByRole("link", { name: "Statistics", exact: true }).click();
  await expect.element(page.getByRole("heading", { name: "/statistics/summary" })).toHaveFocus();
  expect(transitions).toHaveBeenCalledOnce();
  await finishViewTransition(transitions);
});

test("hash updates preserve the focused control", async () => {
  using startViewTransition = vi.spyOn(document, "startViewTransition");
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
  using startViewTransition = vi.spyOn(document, "startViewTransition");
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
  using transitions = vi.spyOn(document, "startViewTransition");
  using panels = vi.spyOn(Element.prototype, "startViewTransition");
  const router = createNavigationRouter(true, true);
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "/statistics/summary" })).toBeVisible();
  await finishViewTransition(transitions);
  transitions.mockClear();
  panels.mockClear();
  const resolved = new Promise<void>((resolve) => {
    const unsubscribe = router.subscribe("onResolved", () => {
      unsubscribe();
      resolve();
    });
  });
  await page.getByRole("link", { name: "Summary", exact: true }).click();
  await resolved;
  expect(transitions).not.toHaveBeenCalled();
  expect(panels).not.toHaveBeenCalled();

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
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Preferences" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Account" })).toHaveFocus();

  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect.element(page.getByRole("heading", { name: "Statistics" })).toBeVisible();
  await expect.element(page.getByRole("link", { name: "Account" })).toBeVisible();
  await expect.element(navigation).not.toBeInTheDocument();
  await expect.element(action).not.toBeInTheDocument();
});

test("search route saves committed queries and offers removable history", async () => {
  const historyKey = "keycaplendar.search-history";
  localStorage.removeItem(historyKey);
  onTestFinished(() => localStorage.removeItem(historyKey));
  const router = createNavigationRouter();
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/search?query=123"] }),
    InnerWrap: RootLayout,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await expect.element(input).toHaveValue("123");
  await userEvent.fill(input, "Botanical");
  await expect.poll(() => router.state.location.search.query).toBe("Botanical");
  expect(localStorage.getItem(historyKey)).toBeNull();
  await userEvent.keyboard("{Enter}");
  expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toEqual(["Botanical"]);

  await userEvent.fill(input, "botanical");
  await userEvent.keyboard("{Enter}");
  expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toEqual(["botanical"]);
  await userEvent.fill(input, "Peach");
  await expect
    .poll(() => localStorage.getItem(historyKey), { timeout: 4000 })
    .toBe(JSON.stringify(["Peach", "botanical"]));

  await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
  await router.navigate({ to: "/search", search: { query: undefined } });
  await userEvent.click(input);
  await expect.element(page.getByRole("button", { name: "Peach", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove Peach from suggestions" }).click();
  expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toEqual(["botanical"]);
  await page.getByRole("button", { name: "botanical", exact: true }).click();
  await expect.element(input).toHaveValue("botanical");
  await expect.poll(() => router.state.location.search.query).toBe("botanical");
});

test("search route does not save an IME confirmation as a search", async () => {
  const historyKey = "keycaplendar.search-history";
  localStorage.removeItem(historyKey);
  onTestFinished(() => localStorage.removeItem(historyKey));
  const router = createNavigationRouter();
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/search"] }),
    InnerWrap: RootLayout,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await userEvent.type(input, "Peach");
  await expect.element(input).toHaveValue("Peach");
  await expect.poll(() => router.state.location.search.query).toBe("Peach");
  input
    .element()
    .dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }),
    );
  input
    .element()
    // Safari can report 229 for the composition-confirming Enter key.
    // oxlint-disable-next-line typescript/no-deprecated
    .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true }));
  expect(localStorage.getItem(historyKey)).toBeNull();
  await userEvent.keyboard("{Enter}");
  expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toEqual(["Peach"]);
});

test("search route keeps only the eight most recent saved searches", async () => {
  const historyKey = "keycaplendar.search-history";
  localStorage.setItem(
    historyKey,
    JSON.stringify(["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]),
  );
  onTestFinished(() => localStorage.removeItem(historyKey));
  const router = createNavigationRouter();
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/search"] }),
    InnerWrap: RootLayout,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await input.click();
  await expect.element(page.getByRole("button", { name: "Eight", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Nine", exact: true }))
    .not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toHaveLength(8);
  await userEvent.fill(input, "New search");
  await userEvent.keyboard("{Enter}");
  expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toEqual([
    "New search",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
  ]);
});

test("search route restores browser navigation without saving the abandoned draft", async () => {
  const historyKey = "keycaplendar.search-history";
  localStorage.removeItem(historyKey);
  onTestFinished(() => localStorage.removeItem(historyKey));
  const router = createNavigationRouter();
  router.update({
    ...router.options,
    history: createMemoryHistory({
      initialEntries: ["/search?query=Peach", "/search?query=Cherry"],
    }),
    InnerWrap: RootLayout,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await expect.element(input).toHaveValue("Cherry");
  await userEvent.fill(input, "Unfinished");
  router.history.back();
  await expect.element(input).toHaveValue("Peach");
  await new Promise((resolve) => setTimeout(resolve, 2200));
  expect(localStorage.getItem(historyKey)).toBeNull();
});

test("search route reports when history cannot be saved", async () => {
  using storage = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Storage is unavailable");
  });
  using error = vi.spyOn(console, "error").mockImplementation(() => {});
  const router = createNavigationRouter();
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/search"] }),
    InnerWrap: RootLayout,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await userEvent.fill(input, "Peach");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByText("Search history could not be saved or loaded on this device."))
    .toBeVisible();
  expect(storage).toHaveBeenCalled();
  expect(error).toHaveBeenCalled();
});

test("set routes show a placeholder sort action with app bar tooltips", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const signedIn = router.routesById["/_signed-in"];
  const beforeLoad = signedIn.options.beforeLoad;
  signedIn.options.beforeLoad = async () => {};
  onTestFinished(() => {
    signedIn.options.beforeLoad = beforeLoad;
  });
  await page.render(<RouterProvider router={router} />);
  const sort = page.getByRole("banner").getByRole("button", { name: "Sort", exact: true });
  await expect.element(sort).toBeVisible();
  await sort.click();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Preferences" })).toHaveFocus();
  await expect.element(page.getByRole("tooltip", { name: "Preferences" })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Account" })).toHaveFocus();
  await expect.element(page.getByRole("tooltip", { name: "Account" })).toBeVisible();

  await router.navigate({ to: "/my-sets/$tab", params: { tab: "favorites" } });
  await expect.element(sort).toBeVisible();
  await sort.click();
  await expect.element(page.getByRole("tooltip", { name: "Sort" })).toBeVisible();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect.element(sort).not.toBeInTheDocument();
});

test("the search route shows an editable search bar in place of its app bar title", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);

  await router.navigate({ to: "/search" });
  const banner = page.getByRole("banner");
  const search = banner.getByRole("searchbox", { name: "Search keysets" });
  await expect.element(search).toBeVisible();
  await expect.element(banner.getByRole("heading")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("heading", { name: "Find your next favourite keyset", level: 1 }))
    .toBeVisible();
  await expect
    .element(page.getByText("Enter a keyset name in the search bar above."))
    .toBeVisible();
  await search.fill("Peach");
  await expect.element(search).toHaveValue("Peach");
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Clear search" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Sort", exact: true })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Preferences" })).toHaveFocus();

  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect.element(page.getByRole("heading", { name: "Statistics" })).toBeVisible();
  await expect.element(search).not.toBeInTheDocument();
});

test("the search route shows a no-results state for a query and restores the prompt when cleared", async () => {
  const router = createNavigationRouter();
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/search?query=Peach"] }),
    InnerWrap: RootLayout,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);

  const search = page.getByRole("searchbox", { name: "Search keysets" });
  await expect.element(search).toHaveValue("Peach");
  await expect.element(page.getByRole("heading", { name: "No keysets found" })).toBeVisible();
  await expect.element(page.getByText("Try a different search.")).toBeVisible();

  await userEvent.fill(search, "   ");
  await expect
    .element(page.getByRole("heading", { name: "Find your next favourite keyset" }))
    .toBeVisible();
  await userEvent.fill(search, "Cherry");
  await expect.element(page.getByRole("heading", { name: "No keysets found" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect
    .element(page.getByRole("heading", { name: "Find your next favourite keyset" }))
    .toBeVisible();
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
    fabProps: { "aria-label": "Create set", icon: <MdSymbol>add</MdSymbol>, onClick: create },
  };
  statistics.options.staticData = {
    ...originalStatistics,
    fabProps: { "aria-label": "Edit statistics", icon: <MdSymbol>edit</MdSymbol> },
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

test("a route can clear an inherited FAB", async () => {
  const router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const root = router.routeTree;
  const statistics = router.routesById["/statistics/$tab"];
  const originalRoot = root.options.staticData;
  const originalStatistics = statistics.options.staticData;
  root.options.staticData = {
    ...originalRoot,
    fabProps: { "aria-label": "Create set", icon: <MdSymbol>add</MdSymbol> },
  };
  statistics.options.staticData = { ...originalStatistics, fabProps: null };
  onTestFinished(() => {
    root.options.staticData = originalRoot;
    statistics.options.staticData = originalStatistics;
  });

  await page.render(<RouterProvider router={router} />);
  const fab = page.getByRole("button", { name: "Create set" });
  await expect.element(fab).toBeVisible();
  await router.navigate({ to: "/statistics/$tab", params: { tab: "summary" } });
  await expect.element(fab).not.toBeInTheDocument();
  await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
  await expect.element(fab).toBeVisible();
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
    fabProps: { "aria-label": "Edit statistics", icon: <MdSymbol>edit</MdSymbol> },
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

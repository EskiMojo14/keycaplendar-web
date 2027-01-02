import {
  createMemoryHistory,
  HeadContent,
  Link,
  rootRouteId,
  RouterProvider,
  useLocation,
  useRouterState,
  type RootRouteOptions,
} from "@tanstack/react-router";
import { http, HttpResponse } from "msw";
import { Fragment, type PropsWithChildren } from "react";
import { toCrossJSONAsync } from "seroval";
import { network } from "virtual:msw";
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

import { Fab } from "#/shared/components/buttons/fab";
import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";
import type { ThemePreference } from "#/shared/constants/preferences";
import type { Role } from "#/shared/lib/auth/account";
import { useFakeTimers } from "#test/common/fake-timers";
import { testAccount } from "#test/common/fixtures/account";
import { katLich } from "#test/common/fixtures/keysets";

import { getRouter } from "./router";
import { RootLayout } from "./routes/__root";
import { metadata as statisticsMetadata } from "./routes/statistics/-copy";
import { getUnseenUpdates } from "./routes/updates/-seen";

import "./routes/_signed-in/manage/keysets/-components/form/index.css";
import "./shared/components/navigation-rail/index.css";

const authenticatedAccount = testAccount();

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
      <header>
        <h1>KeycapLendar</h1>
      </header>
      <nav aria-label="Primary">
        <Link to="/{-$tab}">Home</Link>
        <Link to="/statistics/summary">Statistics</Link>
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
  // The resolved location changes when navigation commits, unlike the location.
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname });
  return (
    <main>
      <TabNav aria-label="Statistics views" panelId="statistics-content">
        <InternalLinkTab to="/statistics/summary">Summary</InternalLinkTab>
        <InternalLinkTab to="/statistics/timelines">Timelines</InternalLinkTab>
        <InternalLinkTab to="/statistics/vendors" disabled>
          Vendors
        </InternalLinkTab>
      </TabNav>
      <TabPanels id="statistics-content">
        <h1>{pathname ?? "Loading statistics"}</h1>
        {children}
      </TabPanels>
    </main>
  );
}

function createNavigationRouter(showHeading = true, tabs = false) {
  network.use(http.post("*/rest/v1/rpc/keyset_results", () => HttpResponse.json([])));
  const router = getRouter();
  // Route options are shared between routers, so stubs are undone when the router is disposed.
  const stubs = new DisposableStack();
  const rootOptions: typeof router.routeTree.options & Pick<RootRouteOptions, "shellComponent"> =
    router.routeTree.options;
  // The browser runner already owns html/head/body.
  stubs.use(stubOption(rootOptions, "shellComponent", Fragment));
  // The browser test server does not host Start server functions.
  stubs.use(stubOption(rootOptions, "beforeLoad", async () => ({ account: null })));
  const loader = stubOption(rootOptions, "loader", async () => ({
    preferences: {
      theme: "system",
      contrast: "system",
      density: "medium",
      view: "card",
      seedColor: null,
    },
    utcDate: "2026-12-21",
  }));
  stubs.use(loader);
  router.options.context.queryClient.setQueryData(getUnseenUpdates().queryKey, 0);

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
  return Object.assign(router, { stubs, [Symbol.dispose]: () => stubs.dispose() });
}

/** Replaces a route option, including one the route doesn't set, until it is disposed. */
function stubOption<Options extends object, Key extends keyof Options & string>(
  options: Options,
  key: Key,
  value: Options[Key],
) {
  const stub = new DisposableStack();
  // vi.spyOn can't relate a generic key to its property; `value` still has the option's type.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const target = options as Record<string, unknown>;
  if (!Object.hasOwn(target, key)) {
    // vi.spyOn can only replace a property that exists.
    Object.defineProperty(target, key, { configurable: true, writable: true, value: undefined });
    stub.defer(() => Reflect.deleteProperty(target, key));
  }
  stub.use(vi.spyOn(target, key, "get").mockReturnValue(value));
  return stub;
}

/** Signs the router in as the test account, with the given roles. */
function signIn(router: ReturnType<typeof getRouter>, roles: Iterable<Role> = []) {
  return stubOption(router.routesById["/_signed-in"].options, "beforeLoad", () => ({
    account: { ...authenticatedAccount, roles: new Set(roles) },
  }));
}

function MetadataTestLayout({ children }: PropsWithChildren) {
  return (
    <>
      <HeadContent />
      {children}
    </>
  );
}

test("preloads the selected Explore results before navigation", async () => {
  const requests: Array<unknown> = [];
  using router = createNavigationRouter();
  network.use(
    http.post("*/rest/v1/rpc/keyset_results", async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json([]);
    }),
  );
  router.update({
    ...router.options,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
    .toBeVisible();
  requests.length = 0;

  const destination = {
    to: "/{-$tab}" as const,
    params: { tab: "archive" as const },
    search: { profiles: ["Cherry"], excludeVendors: true as const },
  };
  // Browser preloads start the results query without waiting for it.
  await router.preloadRoute(destination);
  await expect.poll(() => requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    p_tab: "archive",
    p_sort_by: "name",
    p_sort_dir: "asc",
    p_group_by: "profile",
    p_profiles: ["Cherry"],
    p_exclude_vendors: true,
  });

  await router.navigate(destination);
  await expect.element(page.getByRole("heading", { name: "No matching sets" })).toBeVisible();
  expect(requests).toHaveLength(1);
});

describe("root color-scheme metadata", () => {
  it("reflects the system default and updates when the root loader refreshes", async () => {
    using router = createNavigationRouter();
    let theme: ThemePreference = "system";
    router.stubs.use(
      stubOption(router.routeTree.options, "loader", () => ({
        preferences: {
          theme,
          contrast: "system",
          density: "medium",
          view: "card",
          seedColor: null,
        },
        utcDate: "2026-12-21",
      })),
    );
    router.update({
      ...router.options,
      InnerWrap: MetadataTestLayout,
      defaultViewTransition: false,
    });

    await page.render(<RouterProvider router={router} />);
    // The initial route commit can complete after the render helper returns.
    await expect
      .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
      .toBeVisible();
    const { head } = document;
    const selector = 'meta[name="color-scheme"]';
    const colorScheme = () => head.querySelector(selector)?.getAttribute("content");
    await expect.poll(colorScheme).toBe("light dark");

    theme = "dark";
    await router.invalidate({ filter: (match) => match.id === rootRouteId, sync: true });

    await expect.poll(colorScheme).toBe("dark");
  });
});

test("page metadata replaces the root's fallback tags", async () => {
  using router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: MetadataTestLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await expect.poll(() => document.title).toBe("Keycap Calendar | KeycapLendar");
  // The calendar is also the home page, so both share one canonical URL.
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://keycaplendar.eskimojo.dev/",
  );

  await router.navigate({ to: "/statistics/vendors" });
  await expect.poll(() => document.title).toBe("Keycap Vendor Statistics | KeycapLendar");
  const vendorsUrl = "https://keycaplendar.eskimojo.dev/statistics/vendors";
  const canonical = document.head.querySelectorAll('link[rel="canonical"]');
  expect(canonical).toHaveLength(1);
  expect(canonical[0]?.getAttribute("href")).toBe(vendorsUrl);
  expect(document.head.querySelector('meta[name="twitter:url"]')?.getAttribute("content")).toBe(
    vendorsUrl,
  );
  const description = document.head.querySelectorAll('meta[name="description"]');
  expect(description).toHaveLength(1);
  expect(description[0]?.getAttribute("content")).toBe(statisticsMetadata.vendors.description);
  const ogTitle = document.head.querySelectorAll('meta[property="og:title"]');
  expect(ogTitle).toHaveLength(1);
  expect(ogTitle[0]?.getAttribute("content")).toBe(document.title);
});

test("sign-in metadata is not indexable", async () => {
  using router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: MetadataTestLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await router.navigate({ to: "/sign-in", search: { error: "callback" } });
  await expect.poll(() => document.title).toBe("Sign in | KeycapLendar");
  const robots = document.head.querySelectorAll('meta[name="robots"]');
  expect(robots).toHaveLength(1);
  expect(robots[0]?.getAttribute("content")).toBe("noindex, follow");
});

test("personal set views use tab-specific metadata without exposing account data", async () => {
  using router = createNavigationRouter();
  // Authentication is covered by E2E tests; preserve the narrowed context here.
  router.stubs.use(signIn(router));
  router.update({ ...router.options, InnerWrap: MetadataTestLayout, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await router.navigate({ to: "/my-sets/$tab", params: { tab: "favorites" } });
  await expect.poll(() => document.title).toBe("Favourite Keycap Sets | KeycapLendar");
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
    "noindex, follow",
  );
  await router.navigate({ to: "/my-sets/$tab", params: { tab: "hidden" } });
  await expect.poll(() => document.title).toBe("Hidden Keycap Sets | KeycapLendar");
  expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
    "View and manage the keycap sets you have hidden on KeycapLendar.",
  );
});

async function finishViewTransition(
  startViewTransition: MockInstance<Document["startViewTransition"]>,
) {
  const result = startViewTransition.mock.results.at(-1);
  if (result?.type === "return") await result.value.finished;
}

test("clicking the current link does not start a view transition", async () => {
  using transitions = vi.spyOn(document, "startViewTransition");
  using router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
    .toBeVisible();
  await finishViewTransition(transitions);
  transitions.mockClear();

  const resolved = Promise.withResolvers<void>();
  const unsubscribe = router.subscribe("onResolved", () => {
    unsubscribe();
    resolved.resolve();
  });
  const home = page.getByRole("link", { name: "Home", exact: true });
  await home.click();
  await resolved.promise;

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

test("navigation holds running CSS transitions only while a view transition starts", async () => {
  using startViewTransition = vi.spyOn(document, "startViewTransition");
  using router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
    .toBeVisible();
  await finishViewTransition(startViewTransition);

  const element = document.body.appendChild(document.createElement("div"));
  onTestFinished(() => element.remove());
  element.style.transition = "opacity 60s linear";
  // Resolve the starting style, so the change below transitions from it.
  expect(getComputedStyle(element).opacity).toBe("1");
  element.style.opacity = "0";
  const [transition] = element.getAnimations();
  if (!transition) throw new Error("Expected a running CSS transition.");
  using pause = vi.spyOn(transition, "pause");

  await router.navigate({
    to: "/statistics/summary",
    viewTransition: false,
  });
  expect(pause).not.toHaveBeenCalled();

  await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
  await finishViewTransition(startViewTransition);
  expect(pause).toHaveBeenCalledOnce();
  expect(transition.playState).toBe("running");
});

test("hash updates preserve the focused control", async () => {
  using startViewTransition = vi.spyOn(document, "startViewTransition");
  using router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
    .toBeVisible();
  await finishViewTransition(startViewTransition);
  const details = page.getByRole("link", { name: "Home details" });
  await details.click();
  await expect.poll(() => router.state.location.hash).toBe("details");
  await finishViewTransition(startViewTransition);
  await expect.element(details).toHaveFocus();
});

test("rapid navigation can supersede an unfinished transition without unhandled rejections", async () => {
  using startViewTransition = vi.spyOn(document, "startViewTransition");
  using router = createNavigationRouter();
  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
    .toBeVisible();
  await finishViewTransition(startViewTransition);

  await router.navigate({ to: "/statistics/summary" });
  await router.navigate({ to: "/statistics/timelines" });
  await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });

  await expect
    .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
    .toBeVisible();
  await finishViewTransition(startViewTransition);
});

test("pathname changes focus main when the destination has no heading", async () => {
  using router = createNavigationRouter(false);
  router.update({ ...router.options, defaultViewTransition: false });
  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("heading", { name: "No current or upcoming sets" }))
    .toBeVisible();

  await router.navigate({ to: "/statistics/summary" });
  await expect.element(page.getByRole("main", { name: "Page content" })).toHaveFocus();
});

test("a failed route loader shows the global error and retry loads the page", async () => {
  using router = createNavigationRouter(false, true);
  router.update({ ...router.options, defaultViewTransition: false });
  const route = router.routesById["/statistics/summary/"];
  let fail = true;
  router.stubs.use(
    stubOption(route.options, "loader", () => {
      if (fail) throw new Error("Private loader details");
      return { slowPromise: Promise.resolve() };
    }),
  );
  router.stubs.use(stubOption(route.options, "component", () => <p>Summary loaded</p>));

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect.element(page.getByText("Private loader details")).not.toBeInTheDocument();

  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();

  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByText("Summary loaded")).toBeVisible();
  await expect
    .element(page.getByRole("heading", { name: "Something went wrong" }))
    .not.toBeInTheDocument();
});

test("retry recovers from a route render error", async () => {
  using router = createNavigationRouter(false, true);
  router.update({ ...router.options, defaultViewTransition: false });
  const route = router.routesById["/statistics/summary/"];
  let fail = true;
  router.stubs.use(
    stubOption(route.options, "component", () => {
      if (fail) throw new Error("Render failed");
      return <p>Page recovered</p>;
    }),
  );

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  fail = false;
  page.getByRole("button", { name: "Try again" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("Page recovered")).toBeVisible();
});

test("the root route uses the same error view and can recover", async () => {
  using router = createNavigationRouter(false, true);
  router.update({ ...router.options, defaultViewTransition: false });
  let fail = true;
  router.stubs.use(
    stubOption(router.routeTree.options, "loader", () => {
      if (fail) throw new Error("Root load failed");
      return undefined;
    }),
  );
  const summary = router.routesById["/statistics/summary/"];
  router.stubs.use(stubOption(summary.options, "component", () => <p>Summary loaded</p>));

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByText("Summary loaded")).toBeVisible();
});

test("navigation tabs select directional panel transitions for links and browser history", async () => {
  using transitions = vi.spyOn(document, "startViewTransition");
  using panels = vi.spyOn(Element.prototype, "startViewTransition");
  using router = createNavigationRouter(true, true);
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "/statistics/summary" })).toBeVisible();
  await finishViewTransition(transitions);
  transitions.mockClear();
  panels.mockClear();
  const resolved = Promise.withResolvers<void>();
  const unsubscribe = router.subscribe("onResolved", () => {
    unsubscribe();
    resolved.resolve();
  });
  await page.getByRole("link", { name: "Summary", exact: true }).click();
  await resolved.promise;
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

test("Manage navigation transitions follow hierarchy and browser history", async () => {
  using transitions = vi.spyOn(document, "startViewTransition");
  network.use(
    http.post("*/rest/v1/rpc/admin_users", () => HttpResponse.json([])),
    http.post("*/rest/v1/rpc/admin_designer_options", () => HttpResponse.json([])),
    http.get("*/rest/v1/profiles", () => HttpResponse.json([])),
    http.get("*/rest/v1/vendors", () => HttpResponse.json([])),
    http.get("*/rest/v1/manufacturers", () => HttpResponse.json([])),
    http.get("*/rest/v1/materials", () => HttpResponse.json([])),
    http.get("*/rest/v1/colors", () => HttpResponse.json([])),
    http.get("*/rest/v1/color_systems", () => HttpResponse.json([])),
    http.get("*/rest/v1/regions", () => HttpResponse.json([])),
    http.post("*/rest/v1/rpc/designer_management_list", () => HttpResponse.json([])),
  );
  using router = createNavigationRouter();
  router.stubs.use(signIn(router, ["admin"]));
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/manage"] }),
  });
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("link", { name: "Users", exact: true })).toBeVisible();
  await finishViewTransition(transitions);
  transitions.mockClear();

  await router.navigate({ to: "/manage/users" });
  await expect.poll(() => router.stores.resolvedLocation.get()?.pathname).toBe("/manage/users");
  expect(transitions.mock.results.at(-1)?.value.types.has("manage-forward")).toBe(true);
  await finishViewTransition(transitions);

  router.history.back();
  await expect.element(page.getByRole("link", { name: "Users", exact: true })).toBeVisible();
  expect(transitions.mock.results.at(-1)?.value.types.has("manage-backward")).toBe(true);
  await finishViewTransition(transitions);

  await router.navigate({ to: "/manage/keysets/create", viewTransition: false });
  await expect.element(page.getByRole("textbox", { name: "Colourway" })).toBeVisible();
  expect(transitions).toHaveBeenCalledTimes(2);

  await router.navigate({ to: "/manage", viewTransition: { types: ["custom-transition"] } });
  const custom = transitions.mock.results.at(-1);
  expect(custom?.value.types.has("custom-transition")).toBe(true);
  expect(custom?.value.types.has("manage-backward")).toBe(false);
  await finishViewTransition(transitions);
});

const reviewKeyset = {
  id: "kat-lich",
  profile: "KAT",
  non_default_material: null,
  colorway: "Lich",
  revision: null,
  thumbnail: "",
};

function reviewIssue({ id, reason, vendor }: { id: number; reason: string; vendor?: string }) {
  return {
    id,
    reason,
    details: null,
    created_at: "2026-12-22T00:00:00Z",
    vendor_name: vendor ?? null,
    designer_name: null,
    keyset: vendor ? null : reviewKeyset,
    listing: null,
  };
}

interface ReviewQueueOptions {
  issues: ReadonlyArray<ReturnType<typeof reviewIssue>>;
  initialEntry?: string;
  /** Answers each dismissal. The issues stay in the queue until it settles. */
  onDismiss?: (ids: ReadonlyArray<number>) => Promise<void> | void;
}

/** Renders the review queue for an editor, serving issues until they are dismissed. */
async function renderReviewQueue({
  issues,
  initialEntry = "/manage/review",
  onDismiss,
}: ReviewQueueOptions) {
  let remaining = [...issues];
  network.use(
    http.get("*/rest/v1/catalog_review_issues", () => HttpResponse.json(remaining)),
    http.delete("*/rest/v1/catalog_review_issues", async ({ request }) => {
      const filter = new URL(request.url).searchParams.get("id") ?? "";
      const ids = (/^in\.\((.*)\)$/.exec(filter)?.[1] ?? "").split(",").map(Number);
      await onDismiss?.(ids);
      const deleted = remaining.filter((issue) => ids.includes(issue.id));
      remaining = remaining.filter((issue) => !ids.includes(issue.id));
      return HttpResponse.json(deleted.map(({ id }) => ({ id })));
    }),
  );
  // The caller disposes the router.
  const router = createNavigationRouter();
  router.stubs.use(signIn(router, ["editor"]));
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });
  await page.render(<RouterProvider router={router} />);
  return router;
}

test("review navigation marks detail and filter changes and moves through Manage", async () => {
  using transitions = vi.spyOn(document, "startViewTransition");
  using router = await renderReviewQueue({
    issues: [
      reviewIssue({ id: 1, reason: "legacy_invalid_date" }),
      reviewIssue({ id: 2, reason: "legacy_name_variants", vendor: "NovelKeys" }),
    ],
  });
  await expect.element(page.getByRole("link", { name: "KAT Lich" })).toBeVisible();
  await finishViewTransition(transitions);
  transitions.mockClear();

  const typesOfLast = () => [...(transitions.mock.results.at(-1)?.value.types ?? [])];

  await router.navigate({
    to: "/manage/review/$type/$id",
    params: { type: "keyset", id: "kat-lich" },
  });
  await expect.element(page.getByRole("heading", { name: "Unreadable date" })).toBeVisible();
  expect(typesOfLast()).toEqual(["manage-forward", "review-detail"]);
  await finishViewTransition(transitions);

  await router.navigate({
    to: "/manage/review/$type/$id",
    params: { type: "vendor", id: "NovelKeys" },
  });
  await expect
    .element(page.getByRole("heading", { name: "Name spelt several ways" }))
    .toBeVisible();
  expect(typesOfLast()).toEqual(["review-detail"]);
  await finishViewTransition(transitions);

  router.history.back();
  await expect.element(page.getByRole("heading", { name: "Unreadable date" })).toBeVisible();
  await finishViewTransition(transitions);
  router.history.back();
  await expect
    .element(page.getByRole("heading", { name: "Choose something to review" }))
    .toBeVisible();
  expect(typesOfLast()).toEqual(["manage-backward", "review-detail"]);
  await finishViewTransition(transitions);

  await userEvent.click(
    page.getByRole("group", { name: "Filter by type" }).getByRole("button", { name: "Vendors" }),
  );
  await expect.element(page.getByRole("link", { name: "KAT Lich" })).not.toBeInTheDocument();
  expect(typesOfLast()).toEqual(["review-filter"]);
});

test("review filters toggled in quick succession both apply", async () => {
  using router = await renderReviewQueue({
    issues: [
      reviewIssue({ id: 1, reason: "legacy_invalid_date" }),
      reviewIssue({ id: 2, reason: "legacy_name_variants", vendor: "NovelKeys" }),
    ],
  });
  const filters = page.getByRole("group", { name: "Filter by type" });
  await expect.element(page.getByRole("link", { name: "KAT Lich" })).toBeVisible();

  // Both clicks land before the first navigation commits.
  filters
    .getByRole("button", { name: "Keysets" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  filters
    .getByRole("button", { name: "Vendors" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));

  await expect.poll(() => router.state.location.search).toEqual({ types: ["keyset", "vendor"] });
  await expect.element(page.getByRole("link", { name: "KAT Lich" })).toBeVisible();
  await expect.element(page.getByRole("link", { name: "NovelKeys" })).toBeVisible();
});

test("dismissing an issue again while its dismissal is pending sends nothing more", async () => {
  using consoleError = vi.spyOn(console, "error");
  const dismissals: Array<ReadonlyArray<number>> = [];
  const firstDismissal = Promise.withResolvers<void>();
  using cleanup = new DisposableStack();
  // Disabling the network mock waits for held requests, so a failure must release this one too.
  cleanup.defer(() => firstDismissal.resolve());
  cleanup.use(
    await renderReviewQueue({
      initialEntry: "/manage/review/keyset/kat-lich",
      issues: [
        reviewIssue({ id: 1, reason: "legacy_invalid_date" }),
        reviewIssue({ id: 2, reason: "legacy_thumbnail_unavailable" }),
        reviewIssue({ id: 3, reason: "legacy_name_variants" }),
      ],
      onDismiss: (ids) => {
        dismissals.push(ids);
        return dismissals.length === 1 ? firstDismissal.promise : undefined;
      },
    }),
  );
  const dismissDate = page.getByRole("button", { name: "Dismiss Unreadable date" });
  await dismissDate.click();
  await expect.element(dismissDate).toHaveAttribute("aria-busy", "true");

  // Dismiss all only sends the issues not already on their way out.
  await page.getByRole("button", { name: "Dismiss all" }).click();
  await expect.poll(() => dismissals).toEqual([[1], [2, 3]]);
  await expect.element(dismissDate).toHaveAttribute("aria-busy", "true");
  // The pending button is aria-disabled, which Playwright refuses to click.
  dismissDate.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));

  firstDismissal.resolve();
  await expect.element(page.getByRole("heading", { name: "Nothing to review here" })).toBeVisible();
  expect(dismissals).toEqual([[1], [2, 3]]);
  expect(consoleError).not.toHaveBeenCalledWith(
    "Could not dismiss review issues",
    expect.anything(),
  );
});

test("dismissing the last subject from its detail shows the empty queue in the list", async () => {
  using cleanup = new DisposableStack();
  cleanup.use(
    await renderReviewQueue({
      initialEntry: "/manage/review/keyset/kat-lich",
      issues: [reviewIssue({ id: 1, reason: "legacy_invalid_date" })],
    }),
  );
  await page.getByRole("button", { name: "Dismiss Unreadable date" }).click();

  await expect
    .element(page.getByRole("heading", { name: "Nothing to review", exact: true }))
    .toBeVisible();
  await expect
    .element(page.getByRole("heading", { name: "Nothing of this type" }))
    .not.toBeInTheDocument();
});

test("keyset editor routes submit new and existing form values", async () => {
  await page.viewport(1024, 800);
  const submissions: Array<FormData> = [];
  const editorKeyset = {
    ...katLich,
    keyset_colors: [
      { system_name: "Example", color_code: "Blue", is_primary: true, is_accent: false },
    ],
    listings: [
      {
        listing_id: 42,
        vendor_name: "Example Vendor",
        regions: null,
        url: null,
        gb_end: null,
        eta: null,
        eta_precision: null,
        ship_date: null,
        ship_date_precision: null,
      },
    ],
    kit_prices: [{ id: 7, name: "Base", amount: 99, currency: "GBP", listing_id: 42 }],
    status_override: "canceled",
    sales_images: [
      { id: 11, url: "https://example.com/round-1.png", third_party: true },
      { id: 12, url: "https://example.com/round-2.png", third_party: false },
    ],
    gb_launch: "2020-01-01",
    gb_launch_precision: "month",
    eta: "2022-07-01",
    eta_precision: "quarter",
    original_eta: "2021-01-01",
    original_eta_precision: "year",
    ship_date: "2021-04-01",
    ship_date_precision: "month",
  };
  network.use(
    http.post("*/manage/keysets/thumbnail-candidates", () =>
      HttpResponse.json(["#123456", "#654321"]),
    ),
    http.get("*/rest/v1/profiles", () => HttpResponse.json([{ name: "KAT" }])),
    http.get("*/rest/v1/vendors", () => HttpResponse.json([])),
    http.get("*/rest/v1/manufacturers", () => HttpResponse.json([])),
    http.get("*/rest/v1/materials", () => HttpResponse.json([])),
    http.get("*/rest/v1/colors", () =>
      HttpResponse.json([
        { system_name: "Example", code: "Blue", hex: "#123456", created_at: "2026-01-01" },
      ]),
    ),
    http.get("*/rest/v1/color_systems", () => HttpResponse.json([])),
    // The editor's review issues sheet loads in the background; a failure there would take the
    // snackbar the failed save reports in.
    http.get("*/rest/v1/catalog_review_issues", () => HttpResponse.json([])),
    http.get("*/rest/v1/regions", () => HttpResponse.json([])),
    http.get("*/rest/v1/keysets", () => HttpResponse.json([editorKeyset])),
    http.post("*/rest/v1/rpc/designer_management_list", () =>
      HttpResponse.json([{ username: "eskimojo" }, { username: "Alice" }]),
    ),
    http.post("*/_serverFn/*", async ({ request }) => {
      submissions.push(await request.formData());
      const body = await toCrossJSONAsync({ error: new Error("Save failed") });
      return HttpResponse.json(body, { headers: { "x-tss-serialized": "true" } });
    }),
  );
  using router = createNavigationRouter();
  // The failed saves are logged.
  router.stubs.use(vi.spyOn(console, "error").mockImplementation(() => {}));
  router.stubs.use(signIn(router, ["editor"]));
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/manage/keysets/create"] }),
    InnerWrap: RootLayout,
    defaultViewTransition: false,
  });
  await page.render(<RouterProvider router={router} />);

  const save = page.getByRole("toolbar", { name: "Edit history" }).getByRole("button", {
    name: "Save keyset",
  });
  await expect.element(save).toBeVisible();
  await expect.element(page.getByRole("link", { name: "Explore", exact: true })).toBeVisible();
  await page.viewport(390, 800);
  await expect
    .element(page.getByRole("link", { name: "Explore", exact: true }))
    .not.toBeInTheDocument();
  await expect.element(save).toBeVisible();
  await page.viewport(1024, 800);
  await expect.element(page.getByRole("link", { name: "Explore", exact: true })).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Create vendor" }));
  await expect.element(page.getByRole("dialog", { name: "Create vendor" })).toBeVisible();
  await router.navigate({ to: "/manage", viewTransition: false });
  await router.navigate({ to: "/manage/keysets/create", viewTransition: false });
  await expect.element(page.getByRole("dialog", { name: "Create vendor" })).not.toBeInTheDocument();
  await userEvent.click(page.getByRole("combobox", { name: "Profile" }));
  await userEvent.click(page.getByRole("option", { name: "KAT" }));
  await userEvent.fill(page.getByRole("textbox", { name: "Colourway" }), "  New set  ");
  await userEvent.click(page.getByRole("combobox", { name: "Designers" }));
  await userEvent.click(page.getByRole("option", { name: "Alice" }));
  await userEvent.keyboard("{Escape}");
  await userEvent.fill(page.getByRole("textbox", { name: "IC date" }), "31/10/2019");
  await userEvent.fill(page.getByRole("textbox", { name: "Details link" }), "https://example.com");
  await userEvent.click(
    page.getByRole("group", { name: "Keyset image source" }).getByRole("button", { name: "URL" }),
  );
  await userEvent.fill(
    page.getByRole("textbox", { name: "Keyset image" }),
    "https://example.com/keyset.png",
  );
  await userEvent.fill(page.getByRole("textbox", { name: "Notes" }), "   ");
  await userEvent.click(save);
  await expect.poll(() => submissions.length).toBe(1);
  const created = submissions[0];
  if (!created) throw new Error("Missing create submission");
  expect(created.get("thumbnail")).toBe("https://example.com/keyset.png");
  expect(created.getAll("supplemental_images")).toEqual([]);
  expect(created.getAll("sales_images")).toEqual([]);
  const createdFields = created.get("fields");
  if (typeof createdFields !== "string") throw new Error("Missing create fields");
  expect(JSON.parse(createdFields)).toMatchObject({
    profile: "KAT",
    colorway: "New set",
    revision: null,
    designers: ["Alice"],
    ic_date: "2019-10-31",
    details: "https://example.com",
    seed_color: "#123456",
    keyset_colors: [],
    listings: [],
    kit_prices: [],
    sales_images: [],
    status_override: null,
    gb_launch: null,
    gb_launch_precision: "day",
    gb_end: null,
    eta: null,
    eta_precision: null,
    original_eta: null,
    original_eta_precision: null,
    shipped: null,
    ship_date: null,
    ship_date_precision: null,
    notes: null,
  });
  await expect
    .element(page.getByText("Could not save the keyset. Try saving again."))
    .toBeVisible();
  await expect.element(page.getByRole("textbox", { name: "Colourway" })).toHaveValue("  New set  ");

  await router.navigate({ to: "/manage/keysets/edit/$id", params: { id: katLich.id } });
  await page.viewport(390, 800);
  await expect
    .element(page.getByRole("link", { name: "Explore", exact: true }))
    .not.toBeInTheDocument();
  await expect.element(save).toBeVisible();
  await page.viewport(1024, 800);
  await expect.element(page.getByRole("link", { name: "Explore", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("combobox", { name: "Profile" }))
    .toHaveValue(katLich.profile);
  await expect
    .element(page.getByRole("textbox", { name: "Colourway" }))
    .toHaveValue(katLich.colorway);
  await expect
    .element(
      page
        .getByRole("list", { name: "Colours" })
        .getByRole("button", { name: "Remove Example Blue" }),
    )
    .toBeVisible();
  await expect.element(page.getByRole("combobox", { name: "Designers" })).toHaveValue("eskimojo");
  await expect.element(page.getByRole("textbox", { name: "IC date" })).toHaveValue("31/10/2019");
  await expect
    .element(page.getByRole("combobox", { name: "Status override" }))
    .toHaveValue("Cancelled");
  await expect
    .element(page.getByRole("textbox", { name: "Keyset image" }))
    .toHaveValue(katLich.thumbnail);
  const salesImages = page.getByRole("list", { name: "Sales images" }).getByRole("listitem");
  await expect.element(salesImages.nth(0).getByText("round-1.png", { exact: true })).toBeVisible();
  await expect.element(salesImages.nth(0).getByText("Third party")).toBeVisible();
  await expect.element(salesImages.nth(1).getByText("round-2.png", { exact: true })).toBeVisible();
  const gbStart = page.getByRole("group", { name: "Start" });
  await expect.element(gbStart.getByRole("combobox", { name: "Month" })).toHaveValue("January");
  await expect.element(gbStart.getByRole("textbox", { name: "Year" })).toHaveValue("2020");
  await expect.element(page.getByRole("textbox", { name: "End" })).toHaveValue("31/01/2020");
  await expect.element(page.getByRole("radio", { name: "Shipped", exact: true })).toBeChecked();
  const shipDate = page.getByRole("group", { name: "Ship date", exact: true }).first();
  await expect.element(shipDate.getByRole("combobox", { name: "Month" })).toHaveValue("April");
  await expect.element(shipDate.getByRole("textbox", { name: "Year" })).toHaveValue("2021");
  await expect
    .element(page.getByRole("textbox", { name: "Details link" }))
    .toHaveValue(katLich.details);
  await expect.element(page.getByRole("textbox", { name: "Notes" })).toHaveValue(katLich.notes);
  await expect.element(save).toBeVisible();
  await userEvent.fill(page.getByRole("textbox", { name: "Revision" }), " R2 ");
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => submissions.length).toBe(2);
  const edited = submissions[1];
  if (!edited) throw new Error("Missing edit submission");
  expect(edited.get("id")).toBe(katLich.id);
  expect(edited.get("thumbnail")).toBe(katLich.thumbnail);
  expect(edited.getAll("supplemental_images")).toEqual(katLich.supplemental_images);
  expect(edited.getAll("sales_images")).toEqual(
    editorKeyset.sales_images.map((image) => image.url),
  );
  const editedFields = edited.get("fields");
  if (typeof editedFields !== "string") throw new Error("Missing edit fields");
  expect(JSON.parse(editedFields)).toMatchObject({
    profile: "KAT",
    colorway: "Lich",
    revision: "R2",
    designers: ["eskimojo"],
    ic_date: katLich.ic_date,
    details: katLich.details,
    seed_color: katLich.seed_color,
    keyset_colors: editorKeyset.keyset_colors,
    listings: editorKeyset.listings,
    kit_prices: [{ id: 7, name: "Base", amount: 99, currency: "GBP", listing_ref: "saved:42" }],
    sales_images: [
      { id: 11, third_party: true },
      { id: 12, third_party: false },
    ],
    status_override: "canceled",
    gb_launch: editorKeyset.gb_launch,
    gb_launch_precision: editorKeyset.gb_launch_precision,
    gb_end: katLich.gb_end,
    eta: editorKeyset.eta,
    eta_precision: editorKeyset.eta_precision,
    original_eta: editorKeyset.original_eta,
    original_eta_precision: editorKeyset.original_eta_precision,
    shipped: true,
    ship_date: editorKeyset.ship_date,
    ship_date_precision: editorKeyset.ship_date_precision,
    notes: katLich.notes,
  });
  await expect
    .element(page.getByText("Could not save the keyset. Try saving again."))
    .toBeVisible();
});

test("search-only navigation crossfades the tab panel alone", async () => {
  using transitions = vi.spyOn(document, "startViewTransition");
  using panels = vi.spyOn(Element.prototype, "startViewTransition");
  using router = createNavigationRouter(true, true);
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "/statistics/summary" })).toBeVisible();
  await finishViewTransition(transitions);
  transitions.mockClear();

  router.history.push("/statistics/summary?view=filtered");
  await vi.waitFor(() => {
    expect(router.stores.resolvedLocation.get()?.href).toContain("?view=filtered");
  });
  expect(panels).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ types: ["tabs-crossfade"] }),
  );
  expect(transitions).not.toHaveBeenCalled();
  await panels.mock.results.at(-1)?.value.finished;

  // Leaving it again goes back to the first view, so its old search params don't count.
  router.history.push("/statistics/summary");
  await vi.waitFor(() => {
    expect(router.stores.resolvedLocation.get()?.href).not.toContain("?view=filtered");
  });
  expect(panels).toHaveBeenCalledTimes(2);
  expect(transitions).not.toHaveBeenCalled();
  await panels.mock.results.at(-1)?.value.finished;
});

test("tab transitions ignore links on another origin", async () => {
  using transitions = vi.spyOn(document, "startViewTransition");
  using panels = vi.spyOn(Element.prototype, "startViewTransition");
  using router = createNavigationRouter(true, true);
  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "/statistics/summary" })).toBeVisible();
  await finishViewTransition(transitions);
  panels.mockClear();

  const timelines = page.getByRole("link", { name: "Timelines", exact: true }).element();
  timelines.setAttribute("href", "https://example.com/statistics/timelines");
  router.history.push("/statistics/timelines?view=filtered");
  await expect.element(page.getByRole("heading", { name: "/statistics/timelines" })).toBeVisible();
  expect(panels).not.toHaveBeenCalled();
  await finishViewTransition(transitions);
});

test("route app bar navigation and actions are interactive and change with the route", async () => {
  using router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const route = router.routesById["/(keysets)/(explore)/{-$tab}"];
  const originalStaticData = route.options.staticData;
  const navigateBack = vi.fn<() => void>();
  const openSearch = vi.fn<() => void>();

  router.stubs.use(
    stubOption(route.options, "staticData", {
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
    }),
  );

  await page.render(<RouterProvider router={router} />);
  const navigation = page.getByRole("button", { name: "Go back" });
  const action = page.getByRole("button", { name: "Search" });
  await expect.element(page.getByRole("navigation", { name: "Explore views" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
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
  await expect.element(page.getByRole("button", { name: "Settings" })).toHaveFocus();

  await router.navigate({ to: "/statistics/summary" });
  await expect.element(page.getByRole("heading", { name: "Statistics" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
  await expect.element(navigation).not.toBeInTheDocument();
  await expect.element(action).not.toBeInTheDocument();
});

test("search route saves committed queries and offers removable history", async () => {
  network.use(http.post("*/rest/v1/rpc/search_keysets", () => HttpResponse.json([])));
  const historyKey = "keycaplendar.search-history";
  localStorage.removeItem(historyKey);
  onTestFinished(() => localStorage.removeItem(historyKey));
  using router = createNavigationRouter();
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
  {
    using fakeTimers = useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    let inputTime: number | undefined;
    input
      .element()
      .addEventListener("input", () => (inputTime = performance.now()), { once: true });
    await userEvent.fill(input, "Peach");
    if (inputTime === undefined) throw new Error("The search input event did not fire.");
    const elapsed = performance.now() - inputTime;
    expect(elapsed).toBeLessThan(2000);
    // Polling can advance the fake clock while the interaction is in flight, so account for
    // elapsed time and check the boundary without yielding to other asynchronous work.
    fakeTimers.advanceTimersByTime(1999 - elapsed);
    expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toEqual(["botanical"]);
    fakeTimers.advanceTimersByTime(1);
    expect(JSON.parse(localStorage.getItem(historyKey) ?? "null")).toEqual(["Peach", "botanical"]);
  }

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
  using router = createNavigationRouter();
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
  using router = createNavigationRouter();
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

test("search route reports when history cannot be saved", async () => {
  using router = createNavigationRouter();
  router.stubs.use(
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage is unavailable");
    }),
  );
  router.stubs.use(vi.spyOn(console, "error").mockImplementation(() => {}));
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
});

test("personal set routes show a placeholder sort action with app bar tooltips", async () => {
  using router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  router.stubs.use(signIn(router));
  await page.render(<RouterProvider router={router} />);
  await router.navigate({ to: "/my-sets/$tab", params: { tab: "favorites" } });
  const sort = page.getByRole("banner").getByRole("button", { name: "Sort", exact: true });
  await expect.element(sort).toBeVisible();
  await sort.click();
  await expect.element(page.getByRole("tooltip", { name: "Sort" })).toBeVisible();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Updates" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Settings" })).toHaveFocus();
  await expect.element(page.getByRole("tooltip", { name: "Settings" })).toBeVisible();

  await router.navigate({ to: "/statistics/summary" });
  await expect.element(sort).not.toBeInTheDocument();
});

test("route FABs change with navigation and disappear on an unknown page", async () => {
  using router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const explore = router.routesById["/(keysets)/(explore)/{-$tab}"];
  const statistics = router.routesById["/statistics/summary/"];
  const create = vi.fn<() => void>();
  router.stubs.use(
    stubOption(explore.options, "staticData", {
      ...explore.options.staticData,
      fab: <Fab tooltip="Create set" icon={<MdSymbol>add</MdSymbol>} onClick={create} />,
    }),
  );
  router.stubs.use(
    stubOption(statistics.options, "staticData", {
      ...statistics.options.staticData,
      fab: <Fab tooltip="Edit statistics" icon={<MdSymbol>edit</MdSymbol>} />,
    }),
  );

  await page.render(<RouterProvider router={router} />);
  const createFab = page.getByRole("button", { name: "Create set" });
  await createFab.click();
  expect(create).toHaveBeenCalledOnce();
  await router.navigate({ to: "/statistics/summary" });
  await expect.element(createFab).not.toBeInTheDocument();
  const editFab = page.getByRole("button", { name: "Edit statistics" });
  await expect.element(editFab).toBeVisible();
  router.history.push("/not/a/real/page");
  await expect.element(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect.element(editFab).not.toBeInTheDocument();
});

test("a route can clear an inherited FAB", async () => {
  using router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const root = router.routeTree;
  const statistics = router.routesById["/statistics/summary/"];
  router.stubs.use(
    stubOption(root.options, "staticData", {
      ...root.options.staticData,
      fab: <Fab tooltip="Create set" icon={<MdSymbol>add</MdSymbol>} />,
    }),
  );
  router.stubs.use(
    stubOption(statistics.options, "staticData", {
      ...statistics.options.staticData,
      fab: null,
    }),
  );

  await page.render(<RouterProvider router={router} />);
  const fab = page.getByRole("button", { name: "Create set" });
  await expect.element(fab).toBeVisible();
  await router.navigate({ to: "/statistics/summary" });
  await expect.element(fab).not.toBeInTheDocument();
  await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
  await expect.element(fab).toBeVisible();
});

test("the shell restores the route app bar after a loader error is retried", async () => {
  using router = createNavigationRouter(false, true);
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const route = router.routesById["/statistics/summary/"];
  let fail = true;
  router.stubs.use(
    stubOption(route.options, "loader", () => {
      if (fail) throw new Error("Statistics failed to load");
      return { slowPromise: Promise.resolve() };
    }),
  );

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
  using router = createNavigationRouter();
  router.update({ ...router.options, InnerWrap: RootLayout, defaultViewTransition: false });
  const route = router.routesById["/statistics/summary/"];
  router.stubs.use(
    stubOption(route.options, "staticData", {
      ...route.options.staticData,
      fab: <Fab tooltip="Edit statistics" icon={<MdSymbol>edit</MdSymbol>} />,
    }),
  );
  let fail = true;
  router.stubs.use(
    stubOption(route.options, "component", () => {
      if (fail) throw new Error("Statistics failed to render");
      return <p>Page recovered</p>;
    }),
  );

  await page.render(<RouterProvider router={router} />);
  await expect.element(page.getByRole("heading", { name: "KeycapLendar", level: 1 })).toBeVisible();
  await router.navigate({ to: "/statistics/summary" });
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

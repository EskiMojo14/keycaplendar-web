import { TanStackDevtools } from "@tanstack/react-devtools";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools";
import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
  useMatches,
  useRouter,
} from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import NotFoundIllustration from "#/shared/assets/404.svg?react";
import { Button, InternalLinkButton } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { Footer } from "#/shared/components/footer";
import { LoadingPlaceholder } from "#/shared/components/loading-indicator";
import {
  InternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { SnackbarHost } from "#/shared/components/snackbar";
import { symbolsUrl, MdSymbol } from "#/shared/components/symbol/index.tsx";
import { TopAppBar } from "#/shared/components/top-app-bar";
import { loadBrowserPolyfills } from "#/shared/lib/browser-polyfills";
import type { AppStore } from "#/shared/store";
import { defaultTab } from "#/utils/route";

import { tabsSchema as exploreTabsSchema } from "./(explore)/-constants";
import { tabsSchema as mySetsTabsSchema } from "./(signed-in)/my-sets/-constants";
import { tabsSchema as statisticsTabsSchema } from "./statistics/-constants";

import appCss from "#/shared/styles/index.css?url";

await loadBrowserPolyfills();

const rootFallbackBem = BEMHelper("root-fallback");

interface MyRouterContext {
  queryClient: QueryClient;
  store: AppStore;
}

interface RouteAppBarData {
  title: ReactNode;
  subtitle?: string;
  navigation?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    appBar?: RouteAppBarData;
    fab?: ReactNode;
  }
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Keycaplendar",
      },
      {
        name: "text-scale",
        content: "scale",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "/favicon.ico",
        type: "image/x-icon",
        sizes: "16x16 32x32 48x48 64x64 128x128 256x256",
      },
      {
        rel: "icon",
        href: "/logo512.png",
        type: "image/png",
        sizes: "512x512",
      },
      {
        rel: "icon",
        href: "/logo192.png",
        type: "image/png",
        sizes: "192x192",
      },
      {
        rel: "icon",
        href: "/logo.svg",
        type: "image/svg+xml",
        sizes: "any",
      },
      {
        rel: "apple-touch-icon",
        href: "/logo192.png",
        sizes: "192x192",
      },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Courgette&family=Merriweather:ital,opsz,wdth,wght@0,18..144,87..112,300..900;1,18..144,87..112,300..900&family=Signika:wght,GRAD@300..700,-30..0&display=swap",
      },
      {
        rel: "stylesheet",
        href: symbolsUrl,
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  errorComponent: RootError,
  notFoundComponent: RootNotFound,
  pendingComponent: RootPending,
  shellComponent: RootDocument,
});

function RootError({ reset }: ErrorComponentProps) {
  const router = useRouter();

  function retry() {
    void router.invalidate().then(reset, (error: unknown) => {
      console.error("Could not retry the page.", error);
    });
  }

  return (
    <div {...rootFallbackBem()}>
      <EmptyState
        icon={<MdSymbol>error</MdSymbol>}
        title="Something went wrong"
        headingLevel={1}
        supporting={<span role="alert">We couldn't load this page. Please try again.</span>}
        action={
          <Button color="outlined" onClick={retry}>
            Try again
          </Button>
        }
      />
    </div>
  );
}

function RootNotFound() {
  return (
    <div {...rootFallbackBem({ modifiers: ["not-found"] })}>
      <EmptyState
        icon={<NotFoundIllustration focusable="false" />}
        title="Page not found"
        headingLevel={1}
        supporting="The page you're looking for doesn't exist or has moved."
        action={
          <InternalLinkButton to="/{-$tab}" params={{ tab: undefined }} color="outlined">
            Go home
          </InternalLinkButton>
        }
      />
    </div>
  );
}

function RootPending() {
  return <LoadingPlaceholder label="Loading page" />;
}

const optionalExploreTab = v.optional(exploreTabsSchema);

function RouteAppBar({ appBar }: { appBar: RouteAppBarData | undefined }) {
  const barRef = useRef<HTMLElement>(null);
  const hasAppBar = !!appBar;

  useEffect(() => {
    if (!hasAppBar) return undefined;
    const bar = barRef.current;
    const scroller = bar?.parentElement;
    if (!bar || !scroller) return undefined;

    const updateSize = () => {
      scroller.style.setProperty("--app-bar-block-size", `${bar.getBoundingClientRect().height}px`);
    };
    const observer = new ResizeObserver(updateSize);
    observer.observe(bar);
    updateSize();
    return () => {
      observer.disconnect();
      scroller.style.removeProperty("--app-bar-block-size");
    };
  }, [hasAppBar]);

  if (!appBar) return null;
  return (
    <TopAppBar
      ref={barRef}
      title={appBar.title}
      subtitle={appBar.subtitle}
      navigation={appBar.navigation}
      actions={appBar.actions}
      tabs={appBar.tabs}
    />
  );
}

export function RootLayout({ children }: { children: ReactNode }) {
  const { appBar, fab } = useMatches({
    select: (matches) => {
      if (
        matches.some((match) => {
          // Fuzzy not-found matches can retain successful status while rendering the root fallback.
          // oxlint-disable-next-line eslint/no-underscore-dangle
          return match.status === "error" || match.status === "notFound" || match._notFound;
        })
      ) {
        return { appBar: undefined, fab: undefined };
      }
      return {
        appBar: matches.findLast((match) => match.staticData.appBar)?.staticData.appBar,
        fab: matches.findLast((match) => match.staticData.fab !== undefined)?.staticData.fab,
      };
    },
  });

  return (
    <NavigationRailLayout
      header={<RouteAppBar appBar={appBar} />}
      footer={<Footer />}
      navigation={
        <NavigationRail fab={fab}>
          <InternalLinkNavigationItem
            icon={<MdSymbol>explore</MdSymbol>}
            to="/{-$tab}"
            params={({ tab }) => ({ tab: defaultTab(optionalExploreTab, tab, undefined) })}
          >
            Explore
          </InternalLinkNavigationItem>
          <InternalLinkNavigationItem
            icon={<MdSymbol>bookmark</MdSymbol>}
            to="/my-sets/$tab"
            params={({ tab }) => ({
              tab: defaultTab(mySetsTabsSchema, tab, mySetsTabsSchema.options[0]),
            })}
          >
            My Sets
          </InternalLinkNavigationItem>
          <InternalLinkNavigationItem
            icon={<MdSymbol>bar_chart</MdSymbol>}
            to="/statistics/$tab"
            params={({ tab }) => ({
              tab: defaultTab(statisticsTabsSchema, tab, statisticsTabsSchema.options[0]),
            })}
          >
            Statistics
          </InternalLinkNavigationItem>
        </NavigationRail>
      }
    >
      {children}
      <SnackbarHost />
    </NavigationRailLayout>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <RootLayout>{children}</RootLayout>
        <TanStackDevtools
          config={{
            position: "bottom-left",
            hideUntilHover: true,
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
            {
              name: "Tanstack Query",
              render: <ReactQueryDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}

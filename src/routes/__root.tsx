import { materialShape } from "@kyralabs/m3e-shapes";
import { TanStackDevtools } from "@tanstack/react-devtools";
import { useMutation } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools";
import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
  useHydrated,
  useLocation,
  useMatches,
  useRouter,
} from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { lazy, Suspense, useCallback, useEffect, useId, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { Avatar } from "#/shared/components/avatar";
import { BannerHost } from "#/shared/components/banner";
import { Button, InternalLinkButton } from "#/shared/components/buttons/button";
import { InternalLinkFab } from "#/shared/components/buttons/fab";
import { IconButton, InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { ConfirmProvider } from "#/shared/components/confirm";
import { EmptyState } from "#/shared/components/empty-state";
import { Footer } from "#/shared/components/footer";
import { LoadingPlaceholder } from "#/shared/components/loading-indicator";
import { Menu, MenuGroup, MenuItem } from "#/shared/components/menu";
import {
  InternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import {
  BarChartNavigationIcon,
  ExploreNavigationIcon,
  ManageNavigationIcon,
  MySetsNavigationIcon,
  SearchNavigationIcon,
} from "#/shared/components/navigation-rail/icons";
import {
  useTheme,
  useContrast,
  useDensity,
  useView,
  useSeedColor,
  useSeedColorPreview,
} from "#/shared/components/prefs/context";
import { PreferencesAction } from "#/shared/components/prefs/dialog";
import {
  ThemeProvider,
  ContrastProvider,
  DensityProvider,
  SeedColorProvider,
  SeedColorPreviewProvider,
  SoundProvider,
  HapticsProvider,
  ViewProvider,
} from "#/shared/components/prefs/provider";
import { usePreviewPalette } from "#/shared/components/prefs/use-preview-palette";
import { SnackbarHost } from "#/shared/components/snackbar";
import { symbolsUrl, MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import {
  themePreference,
  contrastPreference,
  densityPreference,
  viewPreference,
  seedColorPreference,
  soundPreference,
  hapticsPreference,
} from "#/shared/constants/preferences";
import { getCurrentAccount } from "#/shared/lib/auth";
import { canEditKeysets, editorRoles, getAccount } from "#/shared/lib/auth/account";
import type { Account, AccountSource } from "#/shared/lib/auth/account";
import { loadBrowserPolyfills } from "#/shared/lib/browser-polyfills";
import { sharedEnv } from "#/shared/lib/env";
import { pageMetadata } from "#/shared/lib/metadata";
import { getPreferences } from "#/shared/lib/preferences";
import { queryWithBackgroundRefresh } from "#/shared/lib/query";
import { showSnackbar } from "#/shared/lib/snackbar";
import { currentUtcDate, RenderUtcDateContext } from "#/shared/lib/utc-today";
import type { AppStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { promiseAllKeyed } from "#/utils";
import { defaultTab } from "#/utils/route";
import type { AppSupabaseClient } from "#types/supabase";

import { tabsSchema as exploreTabsSchema } from "./(keysets)/(explore)/-constants";
import { DeleteAccountDialog } from "./-components/delete-account-dialog";
import * as deleteAccountCopy from "./-components/delete-account-dialog/copy";
import { ProfileDialog } from "./-components/profile-dialog";
import { useProfileResetNotice } from "./-components/profile-dialog/use-profile-reset-notice";
import * as copy from "./-copy";
import { tabsSchema as mySetsTabsSchema } from "./_signed-in/my-sets/-constants";
import { tabs as statisticsTabs } from "./statistics/-constants";

import appCss from "#/shared/styles/index.css?url";

await loadBrowserPolyfills();

const rootFallbackBem = BEMHelper("root-fallback");
const accountMenuBem = BEMHelper("account-menu");
const addKeysetFab = (
  <InternalLinkFab
    to="/manage/keysets/create"
    tooltip={copy.navigation.addKeyset}
    icon={<MdSymbol>add</MdSymbol>}
    color="tertiary-container"
    size="medium"
  />
);

interface MyRouterContext {
  queryClient: QueryClient;
  store: AppStore;
  supabase: AppSupabaseClient;
}

interface RouteAppBarData {
  title?: ReactNode;
  subtitle?: string;
  navigation?: ReactNode;
  search?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    appBar?: RouteAppBarData;
    fab?: ReactElement | null;
    hideMobileNavigation?: boolean;
    contentWidth?: "default" | "wide";
    /** Counts this route's children as one page, so moving between them keeps modals open. */
    singlePage?: boolean;
  }
}

// oxlint-disable-next-line project/no-direct-runtime-env
if (import.meta.env.DEV && !sharedEnv.VITE_E2E) {
  // Import mocking only in development, so production bundles leave out MSW and its dependencies.
  const { runtime, mocks } = await promiseAllKeyed({
    runtime: import("virtual:msw"),
    mocks: import("#test/common/msw"),
  });
  const { network } = runtime;
  const { bypassLocalRequests, devAppUrls, enableMsw } = mocks;
  const appUrls =
    typeof window === "undefined" ? devAppUrls : [...devAppUrls, window.location.href];

  network.configure({
    onUnhandledFrame: bypassLocalRequests(appUrls),
  });

  await enableMsw();
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  // Every navigation reads these, so stale copies refresh in the background; see `setupRootRefresh`.
  beforeLoad: async ({ context: { queryClient } }) => ({
    account: await queryWithBackgroundRefresh(queryClient, getCurrentAccount()),
  }),
  loader: async ({ context }) => ({
    preferences: await queryWithBackgroundRefresh(
      context.queryClient,
      getPreferences(context.account?.id ?? null),
    ),
    // Hydration reuses the server's date, which can differ from the browser's after caching.
    utcDate: currentUtcDate(),
  }),
  head: ({ loaderData }) => {
    const metadata = pageMetadata({ description: copy.pageDescription });
    const theme = loaderData?.preferences?.theme ?? themePreference.defaultValue;
    return {
      ...metadata,
      meta: [
        {
          charSet: "utf-8",
        },
        {
          name: "color-scheme",
          content: theme === "system" ? "light dark" : theme,
        },
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1",
        },
        ...metadata.meta,
        {
          name: "text-scale",
          content: "scale",
        },
      ],
      links: [
        ...metadata.links,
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
          href: "https://fonts.googleapis.com/css2?family=Courgette&family=Merriweather:ital,opsz,wght@0,18..144,300..900;1,18..144,300..900&family=Signika:wght,GRAD@300..700,-30..0&display=swap",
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
    };
  },
  errorComponent: RootError,
  notFoundComponent: RootNotFound,
  pendingComponent: RootPending,
  shellComponent: RootDocument,
});

// The artwork is over 100 kB, so load it only on pages that are not found.
const NotFoundIllustration = lazy(() => import("#/shared/assets/404.svg?react"));
const errorBackdrop = materialShape("SoftBurst");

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
        backdropColor="error-container"
        backdrop={errorBackdrop}
        title={copy.fallback.error.title}
        headingLevel={1}
        supporting={<span role="alert">{copy.fallback.error.message}</span>}
        action={
          <Button color="outlined" onClick={retry}>
            {copy.fallback.error.retry}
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
        icon={
          <Suspense fallback={null}>
            <NotFoundIllustration focusable="false" />
          </Suspense>
        }
        title={copy.fallback.notFound.title}
        headingLevel={1}
        supporting={copy.fallback.notFound.message}
        action={
          <InternalLinkButton to="/{-$tab}" params={{ tab: undefined }} color="outlined">
            {copy.fallback.notFound.goHome}
          </InternalLinkButton>
        }
      />
    </div>
  );
}

function RootPending() {
  return <LoadingPlaceholder label={copy.fallback.loading} />;
}

const optionalExploreTab = v.optional(exploreTabsSchema);

interface RouteAppBarProps {
  appBar: RouteAppBarData | undefined;
  account: Account | null;
  accountLoading: boolean;
  palette: string | undefined;
}

function RouteAppBar({ appBar, account, accountLoading, palette }: RouteAppBarProps) {
  const barRef = useCallback((bar: HTMLElement | null) => {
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
  }, []);

  if (!appBar) return null;
  return (
    <TopAppBar
      ref={barRef}
      data-palette={palette}
      title={appBar.title}
      subtitle={appBar.subtitle}
      navigation={appBar.navigation}
      search={appBar.search}
      actions={
        <>
          {appBar.actions}
          <PreferencesAction />
          {accountLoading ? (
            <IconButton
              {...accountMenuBem({ element: "action" })}
              color="standard"
              tooltip={copy.account.label}
              tooltipOpts={{ placement: "bottom" }}
              icon={<MdSymbol>account_circle</MdSymbol>}
              loading
            />
          ) : (
            <AccountAction account={account} />
          )}
        </>
      }
      tabs={appBar.tabs}
    />
  );
}

function AccountAction({ account }: { account: Account | null }) {
  const router = useRouter();
  const { supabase, queryClient } = router.options.context;
  const dispatch = useAppDispatch();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const identityId = useId();
  useProfileResetNotice({ account, onEdit: () => setProfileDialogOpen(true) });

  async function returnHome() {
    try {
      queryClient.removeQueries({ queryKey: getCurrentAccount().queryKey });
      queryClient.removeQueries({ queryKey: getPreferences().queryKey });
      await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
      await router.invalidate();
    } catch (navigationError) {
      console.error("Could not refresh navigation after leaving the account.", navigationError);
      window.location.assign("/");
    }
  }

  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    },
    onSuccess: () => returnHome(),
    onError: (error) => {
      console.error("Could not sign out.", error);
      dispatch(
        showSnackbar({
          message: copy.account.signOutError,
          duration: null,
          sound: "error",
        }),
      );
    },
  });

  async function finishAccountDeletion() {
    setDeleteDialogOpen(false);
    // The server already cleared the session cookies; this clears the browser client's
    // in-memory session and notifies auth listeners.
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) console.warn("Could not clear the deleted account's session.", signOutError);
    dispatch(showSnackbar({ message: deleteAccountCopy.deleteAccount.deleted }));
    await returnHome();
  }

  if (!account) {
    return (
      <InternalLinkIconButton
        {...accountMenuBem({ element: "action" })}
        to="/sign-in"
        color="standard"
        tooltip={copy.account.label}
        tooltipOpts={{ placement: "bottom" }}
        icon={<MdSymbol>account_circle</MdSymbol>}
      />
    );
  }

  return (
    <>
      <Menu
        align="end"
        // The trigger is a render prop, not a component type.
        // oxlint-disable-next-line react/no-unstable-nested-components
        trigger={(props) => (
          <IconButton
            {...props}
            {...accountMenuBem({ element: "action", extra: props.className })}
            color="standard"
            tooltip={copy.account.label}
            tooltipOpts={{ placement: "bottom" }}
            icon={
              <Avatar
                name={account.name}
                src={account.avatarUrl}
                color={account.metadata.avatar_color}
                size="small"
              />
            }
            loading={signOut.isPending}
          />
        )}
      >
        <MenuGroup aria-labelledby={identityId}>
          <div {...accountMenuBem({ element: "identity" })} id={identityId}>
            <div {...accountMenuBem({ element: "name" })}>{account.name}</div>
            {account.email && <div {...accountMenuBem({ element: "email" })}>{account.email}</div>}
          </div>
          <MenuItem
            icon={<MdSymbol>logout</MdSymbol>}
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            {copy.account.signOut}
          </MenuItem>
        </MenuGroup>
        <MenuGroup aria-label={copy.account.manageGroup}>
          <MenuItem
            icon={<MdSymbol>edit</MdSymbol>}
            aria-haspopup="dialog"
            disabled={signOut.isPending}
            onClick={() => setProfileDialogOpen(true)}
          >
            {copy.account.editProfile}
          </MenuItem>
          <MenuItem
            {...accountMenuBem({ element: "delete" })}
            icon={<MdSymbol>person_remove</MdSymbol>}
            aria-haspopup="dialog"
            disabled={signOut.isPending}
            onClick={() => setDeleteDialogOpen(true)}
          >
            {copy.account.deleteAccount}
          </MenuItem>
        </MenuGroup>
      </Menu>
      <ProfileDialog
        account={account}
        open={profileDialogOpen}
        onClose={() => setProfileDialogOpen(false)}
        onSaved={() => router.invalidate()}
      />
      <DeleteAccountDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onDeleted={() => void finishAccountDeletion()}
      />
    </>
  );
}

export function RootLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { supabase, queryClient } = router.options.context;
  const [sessionAccount, setSessionAccount] = useState<AccountSource | null | undefined>(undefined);
  const { appBar, fab, palette, initialAccount, hideMobileNavigation, contentWidth } = useMatches({
    select: (matches) => {
      const accountFromServer = matches[0]?.context.account ?? null;
      if (
        matches.some((match) => {
          // Fuzzy not-found matches can retain successful status while rendering the root fallback.
          // oxlint-disable-next-line eslint/no-underscore-dangle
          return match.status === "error" || match.status === "notFound" || match._notFound;
        })
      ) {
        return {
          appBar: undefined,
          fab: null,
          palette: undefined,
          initialAccount: accountFromServer,
          hideMobileNavigation: false,
          contentWidth: undefined,
        };
      }
      const mergedAppBar = matches.reduce<RouteAppBarData | undefined>((previous, match) => {
        const next = match.staticData.appBar;
        if (!next) return previous;
        return { ...previous, ...next };
      }, undefined);
      const routePalette = matches.reduce<string | undefined>((previous, match) => {
        const data = match.loaderData;
        if (!data || typeof data !== "object" || !("routePalette" in data)) return previous;
        return typeof data.routePalette === "string" ? data.routePalette : undefined;
      }, undefined);
      return {
        appBar: mergedAppBar,
        fab: matches.findLast((match) => match.staticData.fab !== undefined)?.staticData.fab,
        palette: routePalette,
        initialAccount: accountFromServer,
        hideMobileNavigation: matches.some(
          (match) => match.status === "success" && match.staticData.hideMobileNavigation,
        ),
        contentWidth: matches.findLast((match) => match.staticData.contentWidth !== undefined)
          ?.staticData.contentWidth,
      };
    },
  });
  const account =
    sessionAccount === undefined
      ? initialAccount
      : sessionAccount && initialAccount?.id === sessionAccount.id
        ? {
            ...getAccount({ ...sessionAccount, metadata: initialAccount.metadata }),
            metadata: initialAccount.metadata,
            roles: initialAccount.roles,
          }
        : null;
  const accountLoading = Boolean(sessionAccount && sessionAccount.id !== initialAccount?.id);
  // Returning to Statistics keeps the current view, as the other tabbed destinations do.
  const statisticsTab =
    useLocation({
      select: ({ pathname }) => statisticsTabs.find((tab) => pathname === `/statistics/${tab}`),
    }) ?? statisticsTabs[0];

  useEffect(() => {
    let currentUserId = initialAccount?.id;
    let refreshTimer: number | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user;
      const sessionChanged = user?.id !== currentUserId;
      currentUserId = user?.id;
      setSessionAccount(
        user ? { id: user.id, email: user.email, userMetadata: user.user_metadata } : null,
      );
      if (
        !sessionChanged &&
        event !== "SIGNED_OUT" &&
        event !== "USER_UPDATED" &&
        event !== "TOKEN_REFRESHED"
      )
        return;

      // Removing a query also cancels its in-flight read before another identity can use it.
      queryClient.removeQueries({ queryKey: getCurrentAccount().queryKey });
      if (sessionChanged || event === "SIGNED_OUT") {
        queryClient.removeQueries({ queryKey: getPreferences().queryKey });
      }
      window.clearTimeout(refreshTimer);
      async function refreshAccount() {
        const path = router.state.location.pathname;
        if (
          !user &&
          (path.startsWith("/my-sets/") || path === "/manage" || path.startsWith("/manage/"))
        ) {
          await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
        }
        await router.invalidate();
      }
      refreshTimer = window.setTimeout(() => {
        void refreshAccount().catch((error: unknown) => {
          console.error("Could not refresh the account.", error);
          window.location.reload();
        });
      }, 0);
    });
    return () => {
      window.clearTimeout(refreshTimer);
      data.subscription.unsubscribe();
    };
  }, [router, supabase, queryClient, initialAccount?.id]);

  return (
    <NavigationRailLayout
      data-palette={palette}
      contentWidth={contentWidth}
      header={
        <>
          <RouteAppBar
            appBar={appBar}
            account={account}
            accountLoading={accountLoading}
            palette={palette}
          />
          <BannerHost />
        </>
      }
      footer={<Footer data-palette={palette} />}
      navigation={
        <NavigationRail
          fab={fab === undefined && canEditKeysets(account) ? addKeysetFab : fab}
          hideOnMobile={hideMobileNavigation}
        >
          <InternalLinkNavigationItem
            icon={<ExploreNavigationIcon />}
            to="/{-$tab}"
            params={({ tab }) => ({ tab: defaultTab(optionalExploreTab, tab, undefined) })}
          >
            {copy.navigation.explore}
          </InternalLinkNavigationItem>
          <InternalLinkNavigationItem to="/search" icon={<SearchNavigationIcon />}>
            {copy.navigation.search}
          </InternalLinkNavigationItem>
          {account && (
            <InternalLinkNavigationItem
              icon={<MySetsNavigationIcon />}
              to="/my-sets/$tab"
              params={({ tab }) => ({
                tab: defaultTab(mySetsTabsSchema, tab, mySetsTabsSchema.options[0]),
              })}
            >
              {copy.navigation.mySets}
            </InternalLinkNavigationItem>
          )}
          <InternalLinkNavigationItem
            icon={<BarChartNavigationIcon />}
            to={`/statistics/${statisticsTab}`}
          >
            {copy.navigation.statistics}
          </InternalLinkNavigationItem>
          {account && !account.roles.isDisjointFrom(editorRoles) && (
            <InternalLinkNavigationItem to="/manage" icon={<ManageNavigationIcon />}>
              {copy.navigation.manage}
            </InternalLinkNavigationItem>
          )}
        </NavigationRail>
      }
    >
      {children}
      <SnackbarHost />
    </NavigationRailLayout>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  // The root error view renders without loader data.
  const loaderData = Route.useLoaderData();
  const preferences = loaderData?.preferences;
  return (
    <RenderUtcDateContext value={loaderData?.utcDate}>
      <SeedColorPreviewProvider>
        <ThemeProvider value={preferences?.theme ?? themePreference.defaultValue}>
          <ContrastProvider value={preferences?.contrast ?? contrastPreference.defaultValue}>
            <DensityProvider value={preferences?.density ?? densityPreference.defaultValue}>
              <ViewProvider value={preferences?.view ?? viewPreference.defaultValue}>
                <SeedColorProvider
                  value={{
                    seedColor: preferences?.seedColor ?? seedColorPreference.defaultValue,
                    accentColor: preferences?.accentColor ?? null,
                  }}
                >
                  <SoundProvider value={preferences?.sound ?? soundPreference.defaultValue}>
                    <HapticsProvider value={preferences?.haptics ?? hapticsPreference.defaultValue}>
                      <PreferenceDocument>{children}</PreferenceDocument>
                    </HapticsProvider>
                  </SoundProvider>
                </SeedColorProvider>
              </ViewProvider>
            </DensityProvider>
          </ContrastProvider>
        </ThemeProvider>
      </SeedColorPreviewProvider>
    </RenderUtcDateContext>
  );
}

function PreferenceDocument({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const { contrast } = useContrast();
  const { density } = useDensity();
  const { view } = useView();
  const { seedColor, accentColor } = useSeedColor();
  const { previewColor } = useSeedColorPreview();
  const hydrated = useHydrated();
  const primaryHex = seedColor?.slice(1);
  const accentHex = accentColor?.slice(1);
  const savedPalette = primaryHex && accentHex ? `${primaryHex}.${accentHex}` : primaryHex;
  const savedPaletteHref = primaryHex
    ? accentHex
      ? `/palettes/v1/${primaryHex}/${accentHex}.css`
      : `/palettes/v1/${primaryHex}.css`
    : undefined;
  const savedHarmonizedHref = primaryHex && `/harmonized-colors/v1/${primaryHex}.css`;
  const preview = usePreviewPalette(previewColor);
  const palette = preview?.palette ?? savedPalette;
  return (
    <html
      lang="en"
      data-theme={theme}
      data-contrast={contrast}
      data-density={density}
      data-view={view}
      // Lets end-to-end tests wait until React handles links and other controls.
      data-hydrated={hydrated ? "" : undefined}
    >
      <head>
        <HeadContent />
        {savedPaletteHref && <link rel="stylesheet" href={savedPaletteHref} />}
        {savedHarmonizedHref && <link rel="stylesheet" href={savedHarmonizedHref} />}
        {preview && <style>{preview.stylesheet}</style>}
        {preview?.harmonizedStylesheet && <style>{preview.harmonizedStylesheet}</style>}
      </head>
      <body data-palette={palette}>
        <ConfirmProvider>
          <RootLayout>{children}</RootLayout>
        </ConfirmProvider>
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

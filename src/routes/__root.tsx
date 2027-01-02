import { materialShape } from "@kyralabs/m3e-shapes";
import { TanStackDevtools } from "@tanstack/react-devtools";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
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
import { Fragment, lazy, Suspense, useCallback, useEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { BannerHost } from "#/shared/components/banner";
import { Button, InternalLinkButton } from "#/shared/components/buttons/button";
import { InternalLinkFab } from "#/shared/components/buttons/fab";
import { ConfirmProvider } from "#/shared/components/confirm";
import { EmptyState } from "#/shared/components/empty-state";
import { Footer } from "#/shared/components/footer";
import { lazyDialog } from "#/shared/components/lazy-dialog";
import { LoadingPlaceholder } from "#/shared/components/loading-indicator";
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
import { PaneFallback } from "#/shared/components/pane/pane";
import {
  useTheme,
  useColorStyle,
  useContrast,
  useDensity,
  useView,
  useSeedColor,
  useSeedColorPreview,
} from "#/shared/components/prefs/context";
import {
  ThemeProvider,
  ContrastProvider,
  ColorStyleProvider,
  DensityProvider,
  SeedColorProvider,
  SeedColorPreviewProvider,
  SoundProvider,
  HapticsProvider,
  ViewProvider,
} from "#/shared/components/prefs/provider";
import { sitePalette } from "#/shared/components/prefs/site-palette";
import { usePreviewPalette } from "#/shared/components/prefs/use-preview-palette";
import { PressableStyle } from "#/shared/components/pressable-style";
import { SnackbarHost } from "#/shared/components/snackbar";
import { symbolsUrl, MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import {
  themePreference,
  contrastPreference,
  colorStylePreference,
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
import { isSeedPalette, paletteLink, type SeedPalette } from "#/shared/lib/palette/palette-link";
import { getPreferences } from "#/shared/lib/preferences";
import { queryWithBackgroundRefresh } from "#/shared/lib/query";
import { showSnackbar, snackbarsCleared } from "#/shared/lib/snackbar";
import { currentUtcDate, RenderUtcDateContext } from "#/shared/lib/utc-today";
import type { AppStore } from "#/shared/store";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, selectModalOpen } from "#/shared/store/ui";
import { promiseAllKeyed } from "#/utils";
import { defaultTab } from "#/utils/route";
import type { AppSupabaseClient } from "#types/supabase";

import { tabsSchema as exploreTabsSchema } from "./(keysets)/(explore)/-constants";
import { AccountMenu } from "./-components/account-menu";
import * as accountMenuCopy from "./-components/account-menu/copy";
import * as deleteAccountCopy from "./-components/delete-account-dialog/copy";
import { useProfileResetNotice } from "./-components/profile-dialog/use-profile-reset-notice";
import { UpdatesLink } from "./-components/updates-link";
import * as copy from "./-copy";
import { tabsSchema as mySetsTabsSchema } from "./_signed-in/my-sets/-constants";
import { tabs as statisticsTabs } from "./statistics/-constants";
import { getUnseenUpdates, loadUnseenUpdates } from "./updates/-seen";

import appCss from "#/shared/styles/index.css?url";

await loadBrowserPolyfills();

const ProfileDialog = lazyDialog(async () => {
  const dialog = await import("./-components/profile-dialog");
  return dialog.ProfileDialog;
});
const DeleteAccountDialog = lazyDialog(async () => {
  const dialog = await import("./-components/delete-account-dialog");
  return dialog.DeleteAccountDialog;
});

const rootFallbackBem = BEMHelper("root-fallback");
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
  /** Links to Updates. Only for top-level pages, so others stay focused on their task. */
  updatesLink?: boolean;
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    appBar?: RouteAppBarData;
    fab?: ReactElement | null;
    hideMobileNavigation?: boolean;
    contentWidth?: "default" | "wide";
    /** The page is a `Pane`, which holds its own main region and footer. */
    pane?: boolean;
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
  loader: async ({ context }) => {
    const { preferences } = await promiseAllKeyed({
      preferences: queryWithBackgroundRefresh(
        context.queryClient,
        getPreferences(context.account?.id ?? null),
      ),
      unseenUpdates: loadUnseenUpdates(context.queryClient),
    });
    return {
      preferences,
      // Hydration reuses the server's date, which can differ from the browser's after caching.
      utcDate: currentUtcDate(),
    };
  },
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
          href: "https://fonts.googleapis.com/css2?family=Courgette&family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,100..900,100,1;1,9..144,100..900,100,1&family=Signika:wght,GRAD@300..700,-30..0&display=swap",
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
    <PaneFallback>
      <div {...rootFallbackBem()}>
        <EmptyState
          icon={<MdSymbol>error</MdSymbol>}
          backdropColor="error-container"
          backdrop={errorBackdrop}
          title={copy.fallback.error.title}
          headingLevel={1}
          supporting={<span role="alert">{copy.fallback.error.message}</span>}
          action={
            <Button color="outlined" size="medium" onClick={retry}>
              {copy.fallback.error.retry}
            </Button>
          }
        />
      </div>
    </PaneFallback>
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
          <InternalLinkButton
            to="/{-$tab}"
            params={{ tab: undefined }}
            color="outlined"
            size="medium"
          >
            {copy.fallback.notFound.goHome}
          </InternalLinkButton>
        }
      />
    </div>
  );
}

function RootPending() {
  return (
    <PaneFallback>
      <LoadingPlaceholder label={copy.fallback.loading} />
    </PaneFallback>
  );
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
          {appBar.updatesLink && <UpdatesAction />}
          <AccountAction account={account} accountLoading={accountLoading} />
        </>
      }
      tabs={appBar.tabs}
    />
  );
}

function UpdatesAction() {
  const { data: unseen } = useSuspenseQuery(getUnseenUpdates());
  return <UpdatesLink unseen={unseen} />;
}

interface AccountActionProps {
  account: Account | null;
  accountLoading: boolean;
}

interface OpenAccountDialog {
  name: "profile" | "delete";
  accountId: string;
}

function AccountAction({ account, accountLoading }: AccountActionProps) {
  const router = useRouter();
  const { supabase, queryClient } = router.options.context;
  const dispatch = useAppDispatch();
  const [openDialog, setOpenDialog] = useState<OpenAccountDialog | null>(null);
  // Other pages can also ask for the profile dialog.
  const profileRequested = useAppSelector((state) => selectModalOpen(state, "accountProfile"));
  const [dialogLoading, setDialogLoading] = useState(false);
  // Forget the dialog once its account leaves, so it cannot reopen if that account signs back in.
  if (openDialog && openDialog.accountId !== account?.id) setOpenDialog(null);
  useProfileResetNotice({
    account,
    onShow: () => ProfileDialog.preload(),
    onEdit: () => {
      showDialog("profile");
      return ProfileDialog.load();
    },
  });

  function showDialog(name: OpenAccountDialog["name"]) {
    if (account) setOpenDialog({ name, accountId: account.id });
  }

  function isDialogOpen(name: OpenAccountDialog["name"]) {
    return openDialog?.name === name && openDialog.accountId === account?.id;
  }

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
          message: accountMenuCopy.signOutError,
          duration: null,
          sound: "error",
        }),
      );
    },
  });

  async function finishAccountDeletion() {
    setOpenDialog(null);
    // The server already cleared the session cookies; this clears the browser client's
    // in-memory session and notifies auth listeners.
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) console.warn("Could not clear the deleted account's session.", signOutError);
    dispatch(showSnackbar({ message: deleteAccountCopy.deleteAccount.deleted }));
    await returnHome();
  }

  return (
    <>
      <AccountMenu
        account={account}
        accountLoading={accountLoading}
        signingOut={signOut.isPending}
        dialogLoading={dialogLoading}
        onPrepare={() => {
          if (!account) return;
          ProfileDialog.preload();
          DeleteAccountDialog.preload();
        }}
        onEditProfile={() => showDialog("profile")}
        onSignOut={() => signOut.mutate()}
        onDeleteAccount={() => showDialog("delete")}
      />
      {account && (
        <Fragment key={account.id}>
          <ProfileDialog
            account={account}
            open={isDialogOpen("profile") || profileRequested}
            onClose={() => {
              setOpenDialog(null);
              dispatch(modalClosed("accountProfile"));
            }}
            onLoadingChange={setDialogLoading}
            onSaved={() => router.invalidate()}
          />
          <DeleteAccountDialog
            open={isDialogOpen("delete")}
            onClose={() => setOpenDialog(null)}
            onLoadingChange={setDialogLoading}
            onDeleted={() => void finishAccountDeletion()}
          />
        </Fragment>
      )}
    </>
  );
}

/** The session as the browser client last reported it. */
type BrowserSession =
  | { status: "unknown" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: AccountSource };

interface SessionAccount {
  account: Account | null;
  /** Whether the browser has signed in to an account that the server has yet to return. */
  loading: boolean;
}

/** Combines the browser's session with the account the server rendered, which has its profile. */
function resolveSessionAccount(
  session: BrowserSession,
  serverAccount: Account | null,
): SessionAccount {
  if (session.status === "unknown") return { account: serverAccount, loading: false };
  if (session.status === "signed-out") return { account: null, loading: false };
  if (serverAccount?.id !== session.user.id) return { account: null, loading: true };
  const { metadata, roles } = serverAccount;
  const account = { ...getAccount({ ...session.user, metadata }), metadata, roles };
  return { account, loading: false };
}

export function RootLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { supabase, queryClient } = router.options.context;
  const dispatch = useAppDispatch();
  const [session, setSession] = useState<BrowserSession>({ status: "unknown" });
  const { colorStyle } = useColorStyle();
  const { appBar, fab, routePalette, initialAccount, hideMobileNavigation, contentWidth, pane } =
    useMatches({
      select: (matches) => {
        // Fuzzy not-found matches can retain successful status while rendering the root fallback.
        const isNotFound = matches.some(
          // oxlint-disable-next-line eslint/no-underscore-dangle
          (match) => match.status === "notFound" || match._notFound,
        );
        // A pending or failed page shows a fallback instead of its pane. The root's not-found page
        // replaces every pane, though the matches below it can stay successful.
        const isPane =
          !isNotFound &&
          matches.some((match) => match.status === "success" && match.staticData.pane === true);
        const accountFromServer = matches[0]?.context.account ?? null;
        if (isNotFound || matches.some((match) => match.status === "error")) {
          return {
            appBar: undefined,
            fab: null,
            routePalette: undefined,
            initialAccount: accountFromServer,
            hideMobileNavigation: false,
            contentWidth: undefined,
            pane: isPane,
          };
        }
        const mergedAppBar = matches.reduce<RouteAppBarData | undefined>((previous, match) => {
          const next = match.staticData.appBar;
          if (!next) return previous;
          return { ...previous, ...next };
        }, undefined);
        const matchedPalette = matches.reduce<SeedPalette | undefined>((previous, match) => {
          const data = match.loaderData;
          if (!data || typeof data !== "object" || !("routePalette" in data)) return previous;
          return isSeedPalette(data.routePalette) ? data.routePalette : undefined;
        }, undefined);
        return {
          appBar: mergedAppBar,
          fab: matches.findLast((match) => match.staticData.fab !== undefined)?.staticData.fab,
          routePalette: matchedPalette,
          initialAccount: accountFromServer,
          hideMobileNavigation: matches.some(
            (match) => match.status === "success" && match.staticData.hideMobileNavigation,
          ),
          contentWidth: matches.findLast((match) => match.staticData.contentWidth !== undefined)
            ?.staticData.contentWidth,
          pane: isPane,
        };
      },
    });
  const palette = routePalette && paletteLink({ ...routePalette, style: colorStyle }).selector;
  const { account, loading: accountLoading } = resolveSessionAccount(session, initialAccount);
  // Returning to Statistics keeps the current view, as the other tabbed destinations do.
  const statisticsTab =
    useLocation({
      select: ({ pathname }) => statisticsTabs.find((tab) => pathname === `/statistics/${tab}`),
    }) ?? statisticsTabs[0];
  // My Sets links to the current tab, so that its item stays marked as current.
  const viewingCollections = useLocation({
    select: ({ pathname }) => pathname.startsWith("/my-sets/collections"),
  });

  useEffect(() => {
    let currentUserId = initialAccount?.id;
    let refreshTimer: number | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const user = nextSession?.user;
      const sessionChanged = user?.id !== currentUserId;
      // Messages can name the previous account's private data, and their actions are for that account.
      if (sessionChanged && currentUserId !== undefined) dispatch(snackbarsCleared());
      currentUserId = user?.id;
      setSession(
        user
          ? {
              status: "signed-in",
              user: { id: user.id, email: user.email, userMetadata: user.user_metadata },
            }
          : { status: "signed-out" },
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
  }, [router, supabase, queryClient, dispatch, initialAccount?.id]);

  return (
    <NavigationRailLayout
      data-palette={palette}
      contentWidth={contentWidth}
      pane={pane}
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
          {account &&
            (viewingCollections ? (
              <InternalLinkNavigationItem icon={<MySetsNavigationIcon />} to="/my-sets/collections">
                {copy.navigation.mySets}
              </InternalLinkNavigationItem>
            ) : (
              <InternalLinkNavigationItem
                icon={<MySetsNavigationIcon />}
                to="/my-sets/$tab"
                params={({ tab }) => ({
                  tab: defaultTab(mySetsTabsSchema, tab, mySetsTabsSchema.options[0]),
                })}
              >
                {copy.navigation.mySets}
              </InternalLinkNavigationItem>
            ))}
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
              <ColorStyleProvider
                value={preferences?.colorStyle ?? colorStylePreference.defaultValue}
              >
                <ViewProvider value={preferences?.view ?? viewPreference.defaultValue}>
                  <SeedColorProvider
                    value={{
                      seedColor: preferences?.seedColor ?? seedColorPreference.defaultValue,
                      accentColor: preferences?.accentColor ?? null,
                      preservePrimaryChroma: preferences?.preservePrimaryChroma ?? false,
                    }}
                  >
                    <SoundProvider value={preferences?.sound ?? soundPreference.defaultValue}>
                      <HapticsProvider
                        value={preferences?.haptics ?? hapticsPreference.defaultValue}
                      >
                        <PreferenceDocument>{children}</PreferenceDocument>
                      </HapticsProvider>
                    </SoundProvider>
                  </SeedColorProvider>
                </ViewProvider>
              </ColorStyleProvider>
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
  const { seedColor, accentColor, preservePrimaryChroma } = useSeedColor();
  const { colorStyle } = useColorStyle();
  const { previewColor } = useSeedColorPreview();
  const hydrated = useHydrated();
  const savedPalette = sitePalette({ seedColor, accentColor, preservePrimaryChroma, colorStyle });
  const preview = usePreviewPalette(previewColor, colorStyle);
  const palette = preview?.palette ?? savedPalette?.selector;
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
        <PressableStyle />
        <HeadContent />
        {savedPalette && <link rel="stylesheet" href={savedPalette.href} />}
        {savedPalette && <link rel="stylesheet" href={savedPalette.harmonizedHref} />}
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

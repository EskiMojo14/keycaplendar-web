import { noop } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useOptimistic, useTransition } from "react";
import * as v from "valibot";

import {
  defaultKeysetGrouping,
  keysetGroupingOptions,
  keysetGroupingSchema,
  migrateKeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortBySchema, keysetSortOptions } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { paneScrollId } from "#/shared/components/pane";
import { PaneFooter } from "#/shared/components/pane/footer";
import { SortModal } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";
import { keysetPalette } from "#/shared/lib/keysets";
import { pageMetadata } from "#/shared/lib/metadata";
import { getQueryDataForRender } from "#/shared/lib/query";
import { sortParamsEntries } from "#/shared/lib/sort";
import { parseParams } from "#/utils/route";

import { MySetsResults } from "./-components/results";
import { tabsSchema } from "./-constants";
import * as copy from "./-copy";
import { savedSetsOptions } from "./-queries";

import resultsStyles from "#/routes/(keysets)/-components/keyset-results/index.css?url";
import tabTransitionStyles from "./-tab-transitions.css?url";

const paramsSchema = v.object({
  tab: tabsSchema,
});
const parseMySetsParams = parseParams(paramsSchema);
const panelId = "my-sets-tab-content";
const searchSchema = v.looseObject({
  ...sortParamsEntries(v.optional(v.fallback(keysetSortBySchema, "name"), "name")),
  groupBy: v.fallback(v.optional(keysetGroupingSchema), undefined),
});

export const Route = createFileRoute("/_signed-in/my-sets/$tab")({
  params: {
    parse: (params) => parseMySetsParams(params),
  },
  validateSearch: v.pipe(v.looseObject({}), v.transform(migrateKeysetGrouping), searchSchema),
  search: { middlewares: [stripSearchParams(v.getDefaults(searchSchema))] },
  loaderDeps: ({ search }) => ({
    sortBy: search.sortBy,
    sortDir: search.sortDir,
    groupBy: search.groupBy ?? defaultKeysetGrouping(search.sortBy),
  }),
  loader: async ({
    context: { queryClient, supabase, account },
    params: { tab },
    deps: { sortBy, sortDir, groupBy },
    preload,
  }) => {
    const options = savedSetsOptions({
      supabase,
      accountId: account.id,
      category: tab,
      sort: { sortBy, sortDir },
      groupBy,
    });
    // Navigations adopt in-flight preloads, so browser loads must not wait for results.
    // The results boundary shows its loading indicator instead of keeping the previous tab visible.
    if (typeof window !== "undefined" && preload) {
      void queryClient.infiniteQuery({ ...options, staleTime: "static" }).catch(noop);
    }
    const keysets =
      typeof window !== "undefined"
        ? getQueryDataForRender(queryClient, options.queryKey)
        : await queryClient.infiniteQuery({ ...options, staleTime: "static" }).catch(noop);
    const palettes = new Set(
      keysets?.pages.flatMap((page) =>
        page.entries.flatMap(({ keyset }) => {
          const palette = keysetPalette(keyset);
          return palette ? [palette.href] : [];
        }),
      ),
    );
    return { palettes: [...palettes] };
  },
  head: ({ params: { tab }, loaderData }) => {
    const metadata = pageMetadata({
      ...copy.metadata[tab],
      canonicalPath: `/my-sets/${tab}`,
      noIndex: true,
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: resultsStyles },
        { rel: "stylesheet", href: tabTransitionStyles },
        ...(loaderData?.palettes.map((palette) => ({
          rel: "stylesheet",
          href: palette,
          precedence: "palette",
        })) ?? []),
      ],
    };
  },
  staticData: {
    contentWidth: "wide",
    appBar: {
      title: copy.title,
      actions: <MySetsSort />,
      tabs: <MySetsTabs />,
      updatesLink: true,
    },
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function MySetsTabs() {
  const search = Route.useSearch();
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/my-sets/$tab"
          params={{ tab: option }}
          search={search}
          data-icon-motion={option === "favorites" ? "favorites" : undefined}
          icon={<MdSymbol registered>{copy.tabs.tab[option].icon}</MdSymbol>}
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function MySetsSort() {
  const { sortBy, sortDir, groupBy = defaultKeysetGrouping(sortBy) } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [, startTransition] = useTransition();
  const [selection, setSelection] = useOptimistic({ sortBy, sortDir, groupBy });
  return (
    <SortModal
      {...selection}
      label={sortCopy.sortLabel}
      sortByLabel={sortCopy.sort.sortBy}
      orderLabel={sortCopy.sort.order}
      options={keysetSortOptions}
      modified={
        selection.sortBy !== "name" ||
        selection.sortDir !== "asc" ||
        selection.groupBy !== "profile"
      }
      grouping={{
        label: sortCopy.grouping.label,
        value: selection.groupBy,
        options: keysetGroupingOptions,
        onChange: (next) => {
          void navigate({
            search: (previous) => ({ ...previous, groupBy: next }),
            replace: true,
            resetScroll: false,
            viewTransition: false,
          }).catch((error: unknown) => console.error("Could not update grouping.", error));
        },
      }}
      onChange={(next) =>
        startTransition(async () => {
          setSelection({
            ...next,
            groupBy: sortBy === next.sortBy ? groupBy : defaultKeysetGrouping(next.sortBy),
          });
          try {
            await navigate({
              search: (previous) => ({
                ...previous,
                ...next,
                groupBy: previous.sortBy === next.sortBy ? previous.groupBy : undefined,
              }),
              replace: true,
              resetScroll: false,
              viewTransition: false,
            });
          } catch (error) {
            console.error("Could not update the sort order.", error);
          }
        })
      }
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab } = Route.useParams();
  const { sortBy, sortDir, groupBy = defaultKeysetGrouping(sortBy) } = Route.useSearch();
  const { account, supabase } = Route.useRouteContext();
  return (
    <TabPanels
      id={panelId}
      className="my-sets-panels pane"
      data-scroll-restoration-id={paneScrollId}
      footer={<PaneFooter />}
    >
      {/* Tab-specific identity prevents shared cards from moving between panels. */}
      <MySetsResults
        key={tab}
        tab={tab}
        accountId={account.id}
        supabase={supabase}
        sort={{ sortBy, sortDir }}
        groupBy={groupBy}
      />
    </TabPanels>
  );
}

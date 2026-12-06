import { useDebouncer } from "@tanstack/react-pacer";
import { noop } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import * as v from "valibot";

import { UserList } from "#/routes/_signed-in/admin/users/-components/list/index.tsx";
import {
  adminDesignerOptions,
  adminUsersOptions,
} from "#/routes/_signed-in/admin/users/-components/list/queries";
import { SearchBar } from "#/shared/components/search/search-bar/index.tsx";
import { pageMetadata } from "#/shared/lib/metadata";
import { sortParamsEntries } from "#/shared/lib/sort.ts";
import { ensureSetSchema } from "#/shared/lib/valibot";

import { UsersFilter } from "./-components/filter/index.tsx";
import { UsersSort } from "./-components/sort/index.tsx";
import { roleSchema, sortBySchema, sortOrderDefaults } from "./-constants";
import * as copy from "./-copy";

import userStyles from "./index.css?url";

const searchSchema = v.object({
  query: v.optional(v.string()),
  filter: v.optional(ensureSetSchema(roleSchema)),
  ...sortParamsEntries(
    v.optional(sortBySchema, "last_sign_in_at"),
    sortOrderDefaults["last_sign_in_at"],
  ),
});

export const Route = createFileRoute("/_signed-in/admin/users/")({
  validateSearch: searchSchema,
  search: {
    middlewares: [stripSearchParams(v.getDefaults(searchSchema))],
  },
  loaderDeps: ({ search: { query = "", filter, sortBy, sortDir } }) => ({
    query,
    roles: [...(filter ?? [])].toSorted(),
    sortBy,
    sortDir,
  }),
  loader: async ({ context: { account, queryClient, supabase }, deps }) => {
    if (!account?.roles.includes("admin")) return;
    await Promise.all([
      queryClient
        .infiniteQuery({
          ...adminUsersOptions(supabase, { ...deps, accountId: account.id }),
          staleTime: "static",
        })
        .catch(noop),
      queryClient
        .query({ ...adminDesignerOptions(supabase, account.id), staleTime: "static" })
        .catch(noop),
    ]);
  },
  staticData: {
    appBar: {
      title: null,
      search: <UsersSearchBar />,
      actions: <UsersSort />,
    },
  },
  head: () => {
    const metadata = pageMetadata({
      ...copy.metadata,
      canonicalPath: "/admin/users",
      noIndex: true,
    });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: userStyles }],
    };
  },
  component: UsersPage,
});

// oxlint-disable-next-line react/only-export-components
function UsersSearchBar() {
  const { query = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);
  const searchRequest = useRef(0);
  const lastWrittenQuery = useRef<string | null>(null);
  const search = useDebouncer(
    (nextQuery: string, request: number) => {
      lastWrittenQuery.current = nextQuery;
      void navigate({
        search: (previous) => ({
          ...previous,
          query: nextQuery || undefined,
        }),
        replace: true,
        resetScroll: false,
        viewTransition: { types: ["admin-users-list"] },
      })
        .catch((error: unknown) => {
          if (lastWrittenQuery.current === nextQuery) lastWrittenQuery.current = null;
          console.error("Could not update the search query.", error);
        })
        .finally(() => {
          if (request === searchRequest.current) setPendingQuery(null);
        });
    },
    { wait: 300 },
  );

  useEffect(() => {
    if (query === lastWrittenQuery.current) {
      lastWrittenQuery.current = null;
      return;
    }
    search.cancel();
    searchRequest.current++;
    setPendingQuery(null);
  }, [query, search]);

  return (
    <SearchBar
      label={copy.searchLabel}
      value={pendingQuery ?? query}
      onChange={(event) => {
        const nextQuery = event.currentTarget.value;
        const request = ++searchRequest.current;
        setPendingQuery(nextQuery);
        search.maybeExecute(nextQuery, request);
      }}
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function UsersPage() {
  return (
    <>
      <UsersFilter />
      <UserList />
    </>
  );
}

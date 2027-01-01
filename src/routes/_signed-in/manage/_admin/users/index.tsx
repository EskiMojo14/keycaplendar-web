import { noop } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";

import { UserList } from "#/routes/_signed-in/manage/_admin/users/-components/list";
import {
  adminDesignerOptions,
  adminUsersOptions,
  normalizeUserListFilters,
} from "#/routes/_signed-in/manage/_admin/users/-components/list/queries";
import { SearchBar } from "#/shared/components/search/search-bar";
import { useSearchDraft } from "#/shared/components/search/use-search-draft";
import { roleSchema } from "#/shared/lib/auth/account";
import { pageMetadata } from "#/shared/lib/metadata";
import { sortParamsEntries } from "#/shared/lib/sort";

import { UsersFilter } from "./-components/filter";
import { UsersSort } from "./-components/sort";
import { sortBySchema, sortOrderDefaults } from "./-constants";
import * as copy from "./-copy";
import { ensureSetSchema } from "./-ensure-set-schema";

import userStyles from "./index.css?url";

const searchSchema = v.object({
  query: v.optional(v.string()),
  filter: v.optional(ensureSetSchema(roleSchema)),
  ...sortParamsEntries(
    v.optional(sortBySchema, "last_sign_in_at"),
    sortOrderDefaults["last_sign_in_at"],
  ),
});

export const Route = createFileRoute("/_signed-in/manage/_admin/users/")({
  validateSearch: searchSchema,
  search: {
    middlewares: [stripSearchParams(v.getDefaults(searchSchema))],
  },
  loaderDeps: ({ search }) => normalizeUserListFilters(search),
  loader: async ({ context: { account, queryClient, supabase }, deps }) => {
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
      canonicalPath: "/manage/users",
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
  const { draft, changeDraft } = useSearchDraft({
    query,
    writeQuery: (value) =>
      navigate({
        search: (previous) => ({ ...previous, query: value || undefined }),
        replace: true,
        resetScroll: false,
        viewTransition: { types: ["admin-users-list"] },
      }),
  });

  return (
    <SearchBar
      label={copy.searchLabel}
      value={draft}
      onChange={(event) => changeDraft(event.currentTarget.value)}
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

import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";

import { EmptyState } from "#/shared/components/empty-state";
import { SearchBar } from "#/shared/components/search/search-bar/index.tsx";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { sortParamsEntries } from "#/shared/lib/sort.ts";
import { ensureSetSchema } from "#/shared/lib/valibot";

import { UsersFilter } from "./-components/filter/index.tsx";
import { UsersSort } from "./-components/sort/index.tsx";
import { roleSchema, sortBySchema, sortOrderDefaults } from "./-constants";
import * as copy from "./-copy";

import userStyles from "./index.css?url";

const usersBackdrop = materialShape("Pentagon");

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
  return (
    <SearchBar
      label={copy.searchLabel}
      value={query}
      onChange={(event) =>
        void navigate({
          search: (previous) => ({
            ...previous,
            query: event.target.value || undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: { types: ["admin-users-list"] },
        }).catch((error: unknown) => {
          console.error("Could not update the search query.", error);
        })
      }
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function UsersPage() {
  return (
    <>
      <UsersFilter />
      <EmptyState
        backdrop={usersBackdrop}
        icon={<MdSymbol>group_off</MdSymbol>}
        title={copy.emptyState.title}
        supporting={copy.emptyState.description}
      />
    </>
  );
}

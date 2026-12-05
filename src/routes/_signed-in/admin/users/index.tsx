import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { IconButton } from "#/shared/components/buttons/icon-button/index.tsx";
import { EmptyState } from "#/shared/components/empty-state";
import { SearchBar } from "#/shared/components/search/search-bar/index.tsx";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

const usersBackdrop = materialShape("Pentagon");

const searchSchema = v.object({
  query: v.optional(v.string()),
});

export const Route = createFileRoute("/_signed-in/admin/users/")({
  validateSearch: searchSchema,
  staticData: {
    appBar: {
      title: null,
      search: <UsersSearchBar />,
      actions: (
        <IconButton
          type="button"
          aria-label={copy.sortLabel}
          tooltip={copy.sortLabel}
          tooltipOpts={{ placement: "bottom" }}
          color="standard"
          icon={<MdSymbol>sort</MdSymbol>}
        />
      ),
    },
  },
  head: () =>
    pageMetadata({
      ...copy.metadata,
      canonicalPath: "/admin/users",
      noIndex: true,
    }),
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
          search: (previous) => ({ ...previous, query: event.target.value || undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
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
    <EmptyState
      backdrop={usersBackdrop}
      icon={<MdSymbol>group</MdSymbol>}
      title={copy.title}
      supporting={copy.comingSoon}
    />
  );
}

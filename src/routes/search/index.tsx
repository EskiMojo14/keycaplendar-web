import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { SearchBar } from "#/shared/components/search-bar";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

export const Route = createFileRoute("/search/")({
  head: () => pageMetadata({ ...copy.metadata, canonicalPath: "/search" }),
  staticData: {
    appBar: {
      search: <SearchBar label={copy.searchLabel} />,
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
  component: SearchPage,
});

const searchBackdrop = materialShape("Bun");

// oxlint-disable-next-line react/only-export-components
function SearchPage() {
  return (
    <EmptyState
      backdrop={searchBackdrop}
      icon={<MdSymbol>search</MdSymbol>}
      title={copy.comingSoon}
      headingLevel={1}
    />
  );
}

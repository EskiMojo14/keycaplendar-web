import { createFileRoute } from "@tanstack/react-router";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { SearchBar } from "#/shared/components/search/search-bar";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";
import { SearchEmptyState } from "./-empty-state";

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
  component: SearchEmptyState,
});

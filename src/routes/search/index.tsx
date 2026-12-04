import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

export const Route = createFileRoute("/search/")({
  head: () => pageMetadata({ ...copy.metadata, canonicalPath: "/search" }),
  staticData: { appBar: { title: copy.title } },
  component: SearchPage,
});

const searchBackdrop = materialShape("Cookie4Sided");

// oxlint-disable-next-line react/only-export-components
function SearchPage() {
  return (
    <EmptyState
      backdrop={searchBackdrop}
      icon={<MdSymbol>search</MdSymbol>}
      title={copy.comingSoon}
    />
  );
}

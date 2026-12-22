import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./-copy";

const backdrop = materialShape("Cookie9Sided");

export const Route = createFileRoute("/_signed-in/manage/review/")({
  component: NoSelection,
});

// oxlint-disable-next-line react/only-export-components
function NoSelection() {
  return (
    <EmptyState
      backdrop={backdrop}
      icon={<MdSymbol>rate_review</MdSymbol>}
      title={copy.noSelection.title}
      supporting={copy.noSelection.supporting}
    />
  );
}

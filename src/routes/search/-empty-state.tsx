import { materialShape } from "@kyralabs/m3e-shapes";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./-copy";

const searchBackdrop = materialShape("Bun");

export function SearchEmptyState() {
  return (
    <EmptyState
      backdrop={searchBackdrop}
      icon={<MdSymbol>search</MdSymbol>}
      title={copy.emptyState.title}
      supporting={copy.emptyState.supporting}
      headingLevel={1}
    />
  );
}

import { materialShape } from "@kyralabs/m3e-shapes";

import * as copy from "#/routes/(keysets)/search/-copy";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";

const searchBackdrop = materialShape("Bun");

interface SearchEmptyStateProps {
  query?: string;
}

export function SearchEmptyState({ query }: SearchEmptyStateProps) {
  if (query?.trim()) {
    return (
      <EmptyState
        icon={<img src="/empty.svg" alt="" width={176} height={176} />}
        title={copy.noResults.title}
        supporting={copy.noResults.supporting}
        headingLevel={1}
        style={{ "--empty-state-icon-size": 176 }}
      />
    );
  }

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

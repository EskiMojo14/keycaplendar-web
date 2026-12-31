import { materialShape } from "@kyralabs/m3e-shapes";

import * as copy from "#/routes/(keysets)/search/-copy";
import emptyUrl from "#/shared/assets/empty.webp";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { TextPulse } from "#/shared/components/text-pulse";

const searchBackdrop = materialShape("Bun");

interface SearchEmptyStateProps {
  query?: string;
  emphasizeTitle?: boolean;
}

export function SearchEmptyState({ query, emphasizeTitle = true }: SearchEmptyStateProps) {
  if (query?.trim()) {
    return (
      <EmptyState
        icon={<img src={emptyUrl} alt="" width={176} height={176} />}
        title={copy.noResults.title}
        supporting={copy.noResults.supporting}
        headingLevel={1}
        style={{ "--md-comp-empty-state-icon-size": 176 }}
      />
    );
  }

  return (
    <EmptyState
      backdrop={searchBackdrop}
      icon={<MdSymbol>search</MdSymbol>}
      title={
        emphasizeTitle ? (
          <TextPulse token="title-large" once>
            {copy.emptyState.title}
          </TextPulse>
        ) : (
          copy.emptyState.title
        )
      }
      supporting={copy.emptyState.supporting}
      headingLevel={1}
    />
  );
}

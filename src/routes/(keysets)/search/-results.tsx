import { materialShape } from "@kyralabs/m3e-shapes";
import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import BEMHelper from "react-bem-helper";

import { KeysetCard } from "#/routes/(keysets)/-components/keyset-card";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import type { createClient } from "#/shared/lib/supabase";

import * as copy from "./-copy";
import { SearchEmptyState } from "./-empty-state";
import { keysetSearchOptions, searchResultLimit } from "./-queries";

const bem = BEMHelper("search-results");
const errorBackdrop = materialShape("Bun");

interface SearchResultsProps {
  query: string;
  supabase: ReturnType<typeof createClient>;
}

export function SearchResults({ query, supabase }: SearchResultsProps) {
  const searchTerm = query.trim();
  const results = useQuery(keysetSearchOptions(supabase, searchTerm, searchResultLimit));
  const headingId = useId();

  if (!searchTerm) return <SearchEmptyState />;

  if (results.isLoading || (results.isPending && results.fetchStatus === "paused")) {
    return (
      <div {...bem("loading")}>
        <LoadingIndicator label={copy.results.loading} />
      </div>
    );
  }

  const retry = (
    <Button color="outlined" disabled={results.isFetching} onClick={() => void results.refetch()}>
      {copy.results.retry}
    </Button>
  );

  if (results.isLoadingError) {
    return (
      <EmptyState
        backdrop={errorBackdrop}
        icon={<MdSymbol>error</MdSymbol>}
        title={copy.results.errorTitle}
        supporting={<span role="alert">{copy.results.errorDescription}</span>}
        action={retry}
        headingLevel={1}
      />
    );
  }

  return (
    <div {...bem()}>
      {results.isRefetching && (
        <LoadingIndicator
          label={copy.results.updating}
          style={{ "--loading-indicator-size": "24px" }}
        />
      )}
      {results.isRefetchError && (
        <div {...bem("error")} role="alert">
          <p>{copy.results.refreshError}</p>
          {retry}
        </div>
      )}
      {results.data?.length ? (
        <section aria-labelledby={headingId}>
          <h1 id={headingId} {...bem("heading")}>
            {copy.results.title}
          </h1>
          <output {...bem("summary")}>{copy.results.summary(results.data.length)}</output>
          <ol {...bem("grid")}>
            {results.data.map((keyset) => (
              <li key={keyset.id}>
                <KeysetCard keyset={keyset} />
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <SearchEmptyState query={searchTerm} />
      )}
    </div>
  );
}

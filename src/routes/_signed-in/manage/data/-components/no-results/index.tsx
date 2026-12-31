import * as copy from "#/routes/_signed-in/manage/data/-copy";
import emptyUrl from "#/shared/assets/empty.webp";
import { EmptyState } from "#/shared/components/empty-state";

export function DataNoResults() {
  return (
    <EmptyState
      icon={<img src={emptyUrl} alt="" width={176} height={176} />}
      title={copy.noResultsTitle}
      supporting={copy.noResultsDescription}
      style={{ "--md-comp-empty-state-icon-size": 176 }}
    />
  );
}

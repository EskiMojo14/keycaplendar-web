import * as copy from "#/routes/_signed-in/manage/data/-copy";
import { EmptyState } from "#/shared/components/empty-state";

export function DataNoResults() {
  return (
    <EmptyState
      icon={<img src="/empty.svg" alt="" width={176} height={176} />}
      title={copy.noResultsTitle}
      supporting={copy.noResultsDescription}
      style={{ "--empty-state-icon-size": 176 }}
    />
  );
}

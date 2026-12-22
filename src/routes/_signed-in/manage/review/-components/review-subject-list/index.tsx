import { useId, useState } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/review/-copy";
import type { ReviewSubject } from "#/routes/_signed-in/manage/review/-query";
import { InternalLinkListItemAction, List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const bem = BEMHelper("review-subject-list");

function SubjectLeading({ subject }: { subject: ReviewSubject }) {
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  if (subject.kind === "vendor") return <MdSymbol>storefront</MdSymbol>;
  if (subject.kind === "designer") return <MdSymbol>person</MdSymbol>;
  if (!subject.thumbnail || failedThumbnail === subject.thumbnail) {
    return (
      <span {...bem("image-placeholder")}>
        <MdSymbol aria-label={copy.unavailableThumbnail(subject.name)}>broken_image</MdSymbol>
      </span>
    );
  }
  return (
    <img
      {...bem("thumbnail")}
      src={subject.thumbnail}
      alt={copy.thumbnailAlt(subject.name)}
      loading="lazy"
      decoding="async"
      ref={(image) => {
        if (image?.complete && image.naturalWidth === 0) setFailedThumbnail(subject.thumbnail);
      }}
      onError={() => setFailedThumbnail(subject.thumbnail)}
    />
  );
}

export interface ReviewSubjectListProps {
  subjects: ReadonlyArray<ReviewSubject>;
}

/**
 * Lists the subjects waiting for review under a subheading for each type,
 * marking the one open in the detail pane.
 */
export function ReviewSubjectList({ subjects }: ReviewSubjectListProps) {
  const headingId = useId();
  const groups = Map.groupBy(subjects, (subject) => subject.kind);
  return (
    <section aria-label={copy.subjectsLabel} {...bem()}>
      {Array.from(groups, ([kind, members]) => (
        <div key={kind} {...bem("group")}>
          <h2 id={`${headingId}-${kind}`} {...bem("heading")}>
            {copy.typeFilters.types[kind]}
          </h2>
          <List variant="segmented" keyboardNavigation aria-labelledby={`${headingId}-${kind}`}>
            {members.map((subject) => (
              <ListItem
                key={subject.key}
                leading={<SubjectLeading subject={subject} />}
                supporting={copy.issueCount(subject.issues.length)}
              >
                <InternalLinkListItemAction
                  to="/manage/review/$type/$id"
                  params={{ type: subject.kind, id: subject.id }}
                  search
                >
                  {subject.name}
                </InternalLinkListItemAction>
              </ListItem>
            ))}
          </List>
        </div>
      ))}
    </section>
  );
}

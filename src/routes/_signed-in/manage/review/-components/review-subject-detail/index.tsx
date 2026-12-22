import BEMHelper from "react-bem-helper";

import { ReviewIssueList } from "#/routes/_signed-in/manage/review/-components/review-issue-list";
import * as copy from "#/routes/_signed-in/manage/review/-copy";
import type { ReviewIssue, ReviewSubject } from "#/routes/_signed-in/manage/review/-query";
import { Button, InternalLinkButton } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";

const bem = BEMHelper("review-subject-detail");

function EditLink({ subject }: { subject: ReviewSubject }) {
  const icon = <MdSymbol>edit</MdSymbol>;
  switch (subject.kind) {
    case "keyset":
      return (
        <InternalLinkButton
          color="filled"
          icon={icon}
          to="/manage/keysets/edit/$id"
          params={{ id: subject.id }}
          search={{ issues: true }}
        >
          {copy.edit.keyset}
        </InternalLinkButton>
      );
    case "vendor":
      return (
        <InternalLinkButton
          color="filled"
          icon={icon}
          to="/manage/data/vendors"
          search={{ query: subject.name }}
        >
          {copy.edit.vendor}
        </InternalLinkButton>
      );
    case "designer":
      return (
        <InternalLinkButton
          color="filled"
          icon={icon}
          to="/manage/data/designers"
          search={{ query: subject.name }}
        >
          {copy.edit.designer}
        </InternalLinkButton>
      );
  }
}

export interface ReviewSubjectDetailProps {
  subject: ReviewSubject;
  onDismiss: (issues: ReadonlyArray<ReviewIssue>) => void;
  /** Issues whose dismissal is in progress. */
  dismissing?: ReadonlySet<number>;
}

/** Shows what needs checking for one subject, with a link to where it is fixed. */
export function ReviewSubjectDetail({
  subject,
  onDismiss,
  dismissing = new Set(),
}: ReviewSubjectDetailProps) {
  return (
    <section {...bem()} aria-labelledby="review-subject-title">
      <header {...bem("header")}>
        <hgroup {...bem("heading")}>
          <p {...bem("kind")}>{copy.subjectKinds[subject.kind]}</p>
          <h2 id="review-subject-title" {...bem("title")}>
            {subject.name}
          </h2>
        </hgroup>
        <div {...bem("actions")}>
          <Button
            color="outlined"
            icon={<MdSymbol>done_all</MdSymbol>}
            loading={
              subject.issues.length > 1 && subject.issues.every((issue) => dismissing.has(issue.id))
            }
            onClick={() => onDismiss(subject.issues)}
          >
            {copy.dismiss.all}
          </Button>
          <EditLink subject={subject} />
        </div>
      </header>
      <ReviewIssueList issues={subject.issues} onDismiss={onDismiss} dismissing={dismissing} />
    </section>
  );
}

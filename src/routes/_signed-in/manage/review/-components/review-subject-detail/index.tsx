import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/review/-copy";
import type { ReviewIssue, ReviewSubject } from "#/routes/_signed-in/manage/review/-query";
import { Button, InternalLinkButton } from "#/shared/components/buttons/button";
import { Card } from "#/shared/components/card";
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
      <ul {...bem("issues")}>
        {subject.issues.map((issue) => (
          <li key={issue.id}>
            <Card variant="outlined" {...bem("issue")}>
              <h3>{copy.reason(issue.reason)}</h3>
              {issue.details && <p {...bem("details")}>{issue.details}</p>}
              <footer>
                <Button
                  color="text"
                  icon={<MdSymbol>check</MdSymbol>}
                  loading={dismissing.has(issue.id)}
                  aria-label={copy.dismiss.label(copy.reason(issue.reason))}
                  onClick={() => onDismiss([issue])}
                >
                  {copy.dismiss.action}
                </Button>
              </footer>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/review/-copy";
import type { ReviewIssue } from "#/routes/_signed-in/manage/review/-query";
import { Button } from "#/shared/components/buttons/button";
import { Card } from "#/shared/components/card";
import { MdSymbol } from "#/shared/components/symbol";

const bem = BEMHelper("review-issue-list");

export interface ReviewIssueListProps {
  issues: ReadonlyArray<ReviewIssue>;
  onDismiss: (issues: ReadonlyArray<ReviewIssue>) => void;
  /** Issues whose dismissal is in progress. */
  dismissing?: ReadonlySet<number>;
}

/** Lists review issues as cards, each with its details and a Dismiss action. */
export function ReviewIssueList({
  issues,
  onDismiss,
  dismissing = new Set(),
}: ReviewIssueListProps) {
  return (
    <ul {...bem()}>
      {issues.map((issue) => (
        <li key={issue.id}>
          <Card {...bem("issue")}>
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
  );
}

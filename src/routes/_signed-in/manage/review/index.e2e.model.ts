import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class ReviewPage extends PageObjectModel {
  url = "/manage/review";
  title = pageTitle(copy.title);
  snackbar = new Snackbar(this.page);
  subjects = this.page.getByRole("region", { name: copy.subjectsLabel });
  detail = this.page
    .getByRole("region")
    .filter({ has: this.page.getByRole("heading", { level: 2 }) });

  getTypeFilter(type: keyof typeof copy.typeFilters.types) {
    return this.page
      .getByRole("group", { name: copy.typeFilters.label })
      .getByRole("button", { name: copy.typeFilters.types[type] });
  }

  getSubject(name: string) {
    return this.subjects.getByRole("link", { name, exact: true });
  }

  getIssue(reason: string) {
    return this.page.getByRole("heading", { level: 3, name: copy.reason(reason), exact: true });
  }

  getDismissButton(reason: string) {
    return this.page.getByRole("button", { name: copy.dismiss.label(copy.reason(reason)) });
  }

  dismissAllButton = this.page.getByRole("button", { name: copy.dismiss.all });
  editKeysetLink = this.page.getByRole("link", { name: copy.edit.keyset });
  resolvedState = this.page.getByRole("heading", { name: copy.subjectResolved.title });

  getDismissedMessage(count: number) {
    return this.snackbar.getMessage(copy.dismiss.done(count));
  }

  get undoButton() {
    return this.snackbar.getAction(copy.dismiss.undo);
  }

  getIssueDetails(details: string) {
    return this.page.getByText(details, { exact: true });
  }
}

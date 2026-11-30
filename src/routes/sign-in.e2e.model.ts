import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class SignInPage extends PageObjectModel {
  url = "/sign-in";
  title = pageTitle(copy.signInMetadata.title);
  githubButton = this.page.getByRole("button", { name: "Sign in with GitHub" });
  googleButton = this.page.getByRole("button", { name: "Sign in with Google" });
  error = this.page.getByRole("alert");
}

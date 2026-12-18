import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class SignInPage extends PageObjectModel {
  url = "/sign-in";
  title = pageTitle(copy.signInMetadata.title);
  githubButton = this.page.getByRole("button", { name: "Sign in with GitHub" });
  googleButton = this.page.getByRole("button", { name: "Sign in with Google" });
  error = this.page.getByRole("alert");
  emailField = this.page.getByRole("textbox", { name: "Email" });
  emailButton = this.page.getByRole("button", { name: "Continue with email" });
  checkEmailHeading = this.page.getByRole("heading", { name: "Check your email" });
  codeField = this.page.getByRole("textbox", { name: "Sign-in code" });
  codeButton = this.page.getByRole("button", { name: "Sign in", exact: true });
  linkHeading = this.page.getByRole("heading", { name: "Finish signing in" });
  linkButton = this.page.getByRole("button", { name: "Continue", exact: true });

  async requestEmail(email: string) {
    await this.emailField.fill(email);
    await this.emailButton.click();
    await this.checkEmailHeading.waitFor();
  }
}

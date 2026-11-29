import { PageObjectModel } from "#e2e/fixtures/base";

export class SignInPage extends PageObjectModel {
  url = "/sign-in";
  title = "Keycaplendar";
  githubButton = this.page.getByRole("button", { name: "Sign in with GitHub" });
  googleButton = this.page.getByRole("button", { name: "Sign in with Google" });
  error = this.page.getByRole("alert");
}

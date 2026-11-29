import * as v from "valibot";

import { ExplorePage } from "#/routes/(explore)/{-$tab}.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect, testUserFixtures } from "#e2e/fixtures";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";

import { SignInPage } from "./sign-in.e2e.model";

const test = createTest({
  explorePage: ExplorePage,
  navigationBar: NavigationBar,
  appBar: AppBar,
  signInPage: SignInPage,
});
const userTest = test.extend(testUserFixtures);

test("signed-out visitors can open sign-in from the account action", async ({
  explorePage,
  navigationBar,
  appBar,
  signInPage,
  page,
}) => {
  await explorePage.goto();
  await expect(navigationBar.getLink("My Sets")).toBeHidden();
  await appBar.accountLink.click();
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(signInPage.githubButton).toBeVisible();
  await expect(signInPage.googleButton).toHaveCount(0);
});

test("an unsuccessful callback shows a retryable sign-in error", async ({ page, signInPage }) => {
  await page.goto("/auth/callback?error=access_denied");
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(signInPage.error).toHaveText("Sign-in failed. Please try again.");
  await expect(signInPage.githubButton).toBeVisible();
});

test("a callback without a PKCE verifier shows a retryable sign-in error", async ({
  page,
  signInPage,
}) => {
  await page.goto("/auth/callback?code=invalid");
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(signInPage.error).toHaveText("Sign-in failed. Please try again.");
  await expect(signInPage.githubButton).toBeVisible();
});

userTest(
  "GitHub sign-in completes the PKCE callback",
  async ({ page, request, testUser, signInPage, navigationBar, appBar }) => {
    const supabase = getLocalSupabase();
    const search = new URL("/api/v1/search", supabase.mailpitUrl);
    search.searchParams.set("query", `to:${testUser.email}`);

    async function findMessages() {
      const response = await request.get(search.toString());
      expect(response.ok()).toBe(true);
      const result = v.parse(
        v.object({
          messages: v.array(
            v.object({
              ID: v.string(),
              To: v.array(v.object({ Address: v.string() })),
            }),
          ),
        }),
        await response.json(),
      );
      return result.messages.filter(({ To }) =>
        To.some(({ Address }) => Address === testUser.email),
      );
    }

    try {
      await page.route(`${supabase.url}/auth/v1/authorize?**`, async (route) => {
        const authorize = new URL(route.request().url());
        expect(authorize.searchParams.get("provider")).toBe("github");
        expect(authorize.searchParams.get("redirect_to")).toBe(
          new URL("/auth/callback", page.url()).toString(),
        );
        const challenge = authorize.searchParams.get("code_challenge");
        if (!challenge) throw new Error("The GitHub authorization request has no PKCE challenge.");
        expect(authorize.searchParams.get("code_challenge_method")).toBe("s256");

        const otpUrl = new URL("/auth/v1/otp", supabase.url);
        otpUrl.searchParams.set("redirect_to", authorize.searchParams.get("redirect_to") ?? "");
        const otp = await request.post(otpUrl.toString(), {
          headers: { apikey: supabase.publishableKey },
          data: {
            email: testUser.email,
            create_user: false,
            code_challenge: challenge,
            code_challenge_method: "s256",
          },
        });
        expect(otp.ok()).toBe(true);

        await expect.poll(async () => (await findMessages()).length).toBe(1);
        const messageId = (await findMessages())[0]?.ID;
        if (!messageId) throw new Error("The test sign-in email was not received.");
        const message = await request.get(`${supabase.mailpitUrl}/api/v1/message/${messageId}`);
        expect(message.ok()).toBe(true);
        const { Text, To } = v.parse(
          v.object({
            Text: v.string(),
            To: v.array(v.object({ Address: v.string() })),
          }),
          await message.json(),
        );
        expect(To.some(({ Address }) => Address === testUser.email)).toBe(true);
        const verificationUrl = Text.match(/https?:\/\/\S+/)?.[0];
        if (!verificationUrl) throw new Error("The test sign-in email has no verification link.");
        const verification = new URL(verificationUrl);
        expect(verification.origin).toBe(supabase.url);
        expect(verification.pathname).toBe("/auth/v1/verify");
        await route.fulfill({ status: 302, headers: { location: verification.toString() } });
      });

      await signInPage.goto();
      await page.waitForLoadState("networkidle");
      await signInPage.githubButton.click();
      await expect(page).toHaveURL("/");
      await expect(navigationBar.getLink("My Sets")).toBeVisible();
      await expect(appBar.accountButton).toBeVisible();
      await page.reload();
      await expect(navigationBar.getLink("My Sets")).toBeVisible();
    } finally {
      const messageIds = (await findMessages()).map(({ ID }) => ID);
      if (messageIds.length > 0) {
        const deleted = await request.delete(`${supabase.mailpitUrl}/api/v1/messages`, {
          data: { IDs: messageIds },
        });
        expect(deleted.ok()).toBe(true);
      }
    }
  },
);

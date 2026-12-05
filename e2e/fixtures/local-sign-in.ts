import type { Page } from "@playwright/test";
import * as v from "valibot";

import { getLocalSupabase } from "./local-supabase";
import { expect } from "./test";

const verificationLink = /https?:\/\/\S+/;

interface LocalOAuthOptions {
  failFirst?: boolean;
}

export async function withLocalOAuth(
  page: Page,
  email: string,
  run: () => Promise<void>,
  options: LocalOAuthOptions = {},
) {
  const supabase = getLocalSupabase();
  const request = page.context().request;
  const search = new URL("/api/v1/search", supabase.mailpitUrl);
  search.searchParams.set("query", `to:${email}`);

  async function findMessages() {
    const response = await request.get(search.toString());
    if (!response.ok()) throw new Error("Could not search local sign-in emails.");
    const result = v.parse(
      v.object({
        messages: v.array(
          v.object({ ID: v.string(), To: v.array(v.object({ Address: v.string() })) }),
        ),
      }),
      await response.json(),
    );
    return result.messages.filter(({ To }) => To.some(({ Address }) => Address === email));
  }

  async function deleteMessages() {
    const ids = (await findMessages()).map(({ ID }) => ID);
    if (!ids.length) return;
    const deleted = await request.delete(`${supabase.mailpitUrl}/api/v1/messages`, {
      data: { IDs: ids },
    });
    if (!deleted.ok()) throw new Error("Could not delete the local sign-in emails.");
  }

  const authorizeUrl = `${supabase.url}/auth/v1/authorize?**`;
  let failAuthorization = options.failFirst ?? false;
  await page.route(authorizeUrl, async (route) => {
    const authorize = new URL(route.request().url());
    const challenge = authorize.searchParams.get("code_challenge");
    const redirect = authorize.searchParams.get("redirect_to");
    if (!challenge || !redirect) throw new Error("The sign-in request has no PKCE challenge.");
    expect(authorize.searchParams.get("provider")).toBe("github");
    expect(authorize.searchParams.get("code_challenge_method")).toBe("s256");
    expect(redirect).toBe(new URL("/auth/callback", page.url()).toString());
    if (failAuthorization) {
      failAuthorization = false;
      const callback = new URL("/auth/callback?error=access_denied", page.url());
      await route.fulfill({ status: 302, headers: { location: callback.toString() } });
      return;
    }
    const otpUrl = new URL("/auth/v1/otp", supabase.url);
    otpUrl.searchParams.set("redirect_to", redirect);
    const otp = await request.post(otpUrl.toString(), {
      headers: { apikey: supabase.publishableKey },
      data: { email, create_user: false, code_challenge: challenge, code_challenge_method: "s256" },
    });
    if (!otp.ok()) throw new Error("Could not create a local sign-in link.");
    await expect.poll(async () => (await findMessages()).length).toBe(1);
    const id = (await findMessages())[0]?.ID;
    if (!id) throw new Error("The local sign-in email was not received.");
    const message = await request.get(`${supabase.mailpitUrl}/api/v1/message/${id}`);
    if (!message.ok()) throw new Error("Could not read the local sign-in email.");
    const { Text } = v.parse(v.object({ Text: v.string() }), await message.json());
    const link = Text.match(verificationLink)?.[0];
    if (!link) throw new Error("The local sign-in email has no verification link.");
    const verification = new URL(link);
    if (verification.origin !== supabase.url || verification.pathname !== "/auth/v1/verify")
      throw new Error("The local sign-in email has an unexpected verification link.");
    await route.fulfill({ status: 302, headers: { location: verification.toString() } });
  });

  try {
    await run();
  } finally {
    await page.unroute(authorizeUrl);
    await deleteMessages();
  }
}

export async function signInWithLocalOAuth(page: Page, email: string) {
  await withLocalOAuth(page, email, async () => {
    await page.goto("/sign-in");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Sign in with GitHub" }).click();
    await expect(page).toHaveURL("/");
  });
}

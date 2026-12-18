import type { Page } from "@playwright/test";
import * as v from "valibot";

import { getLocalSupabase } from "./local-supabase";
import { expect, waitForHydration } from "./test";

const signInLink = /href="([^"]+)"/;
const signInCode = /<strong>(\d+)<\/strong>/;

export interface SignInEmail {
  /** The emailed link, which completes sign-in through the application's callback. */
  link: URL;
  /** The token hash from the emailed link. */
  tokenHash: string;
  code: string;
}

/**
 * Reads a disposable user's local sign-in emails from Mailpit. Disposing it deletes them.
 */
export function localMailbox(page: Page, email: string) {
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

  async function clear() {
    const ids = (await findMessages()).map(({ ID }) => ID);
    if (!ids.length) return;
    const deleted = await request.delete(`${supabase.mailpitUrl}/api/v1/messages`, {
      data: { IDs: ids },
    });
    if (!deleted.ok()) throw new Error("Could not delete the local sign-in emails.");
  }

  /** Waits for the only sign-in email, reads it, and deletes it so another can be awaited. */
  async function receive(): Promise<SignInEmail> {
    await expect.poll(async () => (await findMessages()).length).toBe(1);
    const id = (await findMessages())[0]?.ID;
    if (!id) throw new Error("The local sign-in email was not received.");
    const message = await request.get(`${supabase.mailpitUrl}/api/v1/message/${id}`);
    if (!message.ok()) throw new Error("Could not read the local sign-in email.");
    const { HTML } = v.parse(v.object({ HTML: v.string() }), await message.json());
    await clear();
    const href = HTML.match(signInLink)?.[1]?.replaceAll("&amp;", "&");
    const code = HTML.match(signInCode)?.[1];
    if (!href || !code) throw new Error("The local sign-in email has no link or code.");
    const link = new URL(href);
    const tokenHash = link.searchParams.get("token_hash");
    if (
      link.pathname !== "/auth/callback" ||
      !tokenHash ||
      link.searchParams.get("type") !== "email"
    )
      throw new Error("The local sign-in email has an unexpected link.");
    return { link, tokenHash, code };
  }

  return { receive, clear, [Symbol.asyncDispose]: clear };
}

interface LocalOAuthOptions {
  /** Fails the first authorization with `access_denied`, as if the person declined. */
  failFirst?: boolean;
}

/**
 * Fakes GitHub authorization for a disposable user until disposed. The sign-in page's real
 * authorization request is answered with a local email PKCE flow using the same challenge, so the
 * callback receives a code as it would from GitHub.
 */
export async function localOAuth(
  page: Page,
  email: string,
  options: LocalOAuthOptions = {},
): Promise<AsyncDisposable> {
  const supabase = getLocalSupabase();
  const request = page.context().request;
  await using stack = new AsyncDisposableStack();
  const mailbox = stack.use(localMailbox(page, email));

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
    const { tokenHash } = await mailbox.receive();
    // Auth's own verification endpoint redirects with a PKCE code, as a provider callback does.
    const verification = new URL("/auth/v1/verify", supabase.url);
    verification.searchParams.set("token", tokenHash);
    verification.searchParams.set("type", "magiclink");
    verification.searchParams.set("redirect_to", redirect);
    await route.fulfill({ status: 302, headers: { location: verification.toString() } });
  });
  stack.defer(() => page.unroute(authorizeUrl));
  return stack.move();
}

/** Signs in through the sign-in page with an emailed code, and waits for the home page. */
export async function signInWithLocalEmail(page: Page, email: string) {
  await using mailbox = localMailbox(page, email);
  await page.goto("/sign-in");
  await page.waitForLoadState("networkidle");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Continue with email" }).click();
  const { code } = await mailbox.receive();
  await page.getByRole("textbox", { name: "Sign-in code" }).fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/");
  // Signing in loads the home page as a new document, outside `goto`.
  await waitForHydration(page);
}

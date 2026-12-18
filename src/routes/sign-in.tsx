import { isAuthApiError } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import {
  getReturnDestination,
  returnDestinationCookie,
} from "#/shared/lib/auth/return-destination";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import { SignInPanel } from "./-components/sign-in-panel";
import * as copy from "./-copy";

import signInPanelCss from "./-components/sign-in-panel/index.css?url";

const searchSchema = v.object({
  error: v.optional(v.string()),
  redirect: v.optional(v.string()),
  /** An emailed link's token hash, which the person confirms before it is used. */
  tokenHash: v.optional(v.string()),
});

// OAuth returns within minutes, but an emailed link stays valid for as long as its code.
const oauthDestinationMaxAge = 600;
const emailDestinationMaxAge = 3600;

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search) => v.parse(searchSchema, search),
  head: () => {
    const metadata = pageMetadata({
      ...copy.signInMetadata,
      canonicalPath: "/sign-in",
      noIndex: true,
    });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: signInPanelCss }],
    };
  },
  staticData: { appBar: { title: copy.signIn.title } },
  component: SignIn,
});

function callback() {
  return new URL("/auth/callback", window.location.origin).toString();
}

function setDestinationCookie(value: string, maxAge: number) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${returnDestinationCookie}=${value}; Path=/auth/callback; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

// oxlint-disable-next-line react/only-export-components
function SignIn() {
  const { error: callbackError, redirect: destination, tokenHash } = Route.useSearch();
  const { supabase } = Route.useRouteContext();
  const dispatch = useAppDispatch();

  function getReturnTo() {
    // An HTTP redirect cannot see the original fragment, but the browser retains it on sign-in.
    return destination && !destination.includes("#")
      ? `${destination}${window.location.hash}`
      : destination;
  }

  /** Stores the destination for the server callback, which completes OAuth and emailed links. */
  function rememberDestination(maxAge: number) {
    const returnTo = getReturnTo();
    const value = returnTo ? encodeURIComponent(returnTo) : "";
    if (value.length > 3800) throw new Error("The sign-in return destination is too long.");
    setDestinationCookie(value, returnTo ? maxAge : 0);
  }

  function returnToDestination() {
    const currentUrl = new URL(window.location.href);
    window.location.assign(getReturnDestination(getReturnTo(), currentUrl));
  }

  return (
    <SignInPanel
      callbackError={Boolean(callbackError)}
      signInWithGithub={async () => {
        rememberDestination(oauthDestinationMaxAge);
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "github",
          options: { redirectTo: callback() },
        });
        if (error) throw error;
      }}
      sendEmail={async (email) => {
        rememberDestination(emailDestinationMaxAge);
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: callback() },
        });
        if (isAuthApiError(error) && error.code === "over_email_send_rate_limit") {
          return "rate-limited";
        }
        if (error) throw error;
        return "sent";
      }}
      verifyCode={async ({ email, code }) => {
        const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
        if (isAuthApiError(error) && error.code === "otp_expired") return false;
        if (error) throw error;
        // The code completed sign-in here, so the emailed link's destination is no longer needed.
        setDestinationCookie("", 0);
        returnToDestination();
        return true;
      }}
      verifyLink={
        tokenHash
          ? async () => {
              const { error } = await supabase.auth.verifyOtp({
                token_hash: tokenHash,
                type: "email",
              });
              if (isAuthApiError(error) && error.code === "otp_expired") return false;
              if (error) throw error;
              returnToDestination();
              return true;
            }
          : undefined
      }
      onError={(message) => {
        dispatch(showSnackbar({ message, duration: null, sound: "error" }));
      }}
    />
  );
}

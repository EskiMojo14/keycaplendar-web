import { materialShape } from "@kyralabs/m3e-shapes";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import GithubIcon from "#/shared/assets/icons/github.svg?react";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { returnDestinationCookie } from "#/shared/lib/auth/return-destination";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";

import signInCss from "./-sign-in.css?url";

const puffy = materialShape("Puffy");

const searchSchema = v.object({
  error: v.optional(v.string()),
  redirect: v.optional(v.string()),
});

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
      links: [...metadata.links, { rel: "stylesheet", href: signInCss }],
    };
  },
  staticData: { appBar: { title: copy.signIn.title } },
  component: SignIn,
});

// oxlint-disable-next-line react/only-export-components
function SignIn() {
  const { error: callbackError, redirect: destination } = Route.useSearch();
  const { supabase } = Route.useRouteContext();
  const dispatch = useAppDispatch();
  const signIn = useMutation({
    mutationFn: async () => {
      const callback = new URL("/auth/callback", window.location.origin);
      const secure = window.location.protocol === "https:" ? "; Secure" : "";
      // An HTTP redirect cannot see the original fragment, but the browser retains it on sign-in.
      const returnTo =
        destination && !destination.includes("#")
          ? `${destination}${window.location.hash}`
          : destination;
      const value = returnTo ? encodeURIComponent(returnTo) : "";
      if (value.length > 3800) throw new Error("The sign-in return destination is too long.");
      const maxAge = destination ? 600 : 0;
      document.cookie = `${returnDestinationCookie}=${value}; Path=/auth/callback; Max-Age=${maxAge}; SameSite=Lax${secure}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: { redirectTo: callback.toString() },
      });
      if (error) throw error;
    },
    onError: (error) => {
      console.error("Could not start sign-in.", error);
      dispatch(
        showSnackbar({
          message: copy.signIn.error,
          duration: null,
          sound: "error",
        }),
      );
    },
  });
  // A successful start redirects to GitHub, so stay busy until the page unloads.
  const pending = signIn.isPending || signIn.isSuccess;

  return (
    <EmptyState
      className="sign-in"
      backdrop={puffy}
      icon={<MdSymbol>account_circle</MdSymbol>}
      title={copy.signIn.title}
      headingLevel={2}
      supporting={
        <>
          <p>{copy.signIn.description}</p>
          {callbackError && <p role="alert">{copy.signIn.error}</p>}
        </>
      }
      action={
        <Button
          color="outlined"
          loading={pending}
          onClick={() => signIn.mutate()}
          icon={<GithubIcon aria-hidden="true" fill="currentColor" height="1em" width="1em" />}
        >
          {copy.signIn.github}
        </Button>
      }
    />
  );
}

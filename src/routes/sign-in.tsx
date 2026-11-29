import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import * as v from "valibot";

import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { createClient } from "#/shared/lib/supabase";

import { tabsSchema } from "./(signed-in)/my-sets/-constants";

const searchSchema = v.object({
  tab: v.fallback(tabsSchema, "favorites"),
  error: v.optional(v.string()),
});

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search) => v.parse(searchSchema, search),
  staticData: { appBar: { title: "Sign in" } },
  component: SignIn,
});

// oxlint-disable-next-line react/only-export-components
function SignIn() {
  const { tab, error: callbackError } = Route.useSearch();
  const [pending, setPending] = useState<"google" | "github" | null>(null);
  const [error, setError] = useState(false);

  async function signIn(provider: "google" | "github") {
    setPending(provider);
    setError(false);
    try {
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("tab", tab);
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callback.toString() },
      });
      if (signInError) throw signInError;
    } catch (signInError) {
      console.error("Could not start sign-in.", signInError);
      setError(true);
      setPending(null);
    }
  }

  return (
    <EmptyState
      icon={<MdSymbol>account_circle</MdSymbol>}
      title="Sign in"
      headingLevel={2}
      supporting={
        <>
          <p>Sign in or create an account to see your sets.</p>
          {(error || callbackError) && <p role="alert">Sign-in failed. Please try again.</p>}
        </>
      }
      action={
        <>
          <Button
            color="outlined"
            loading={pending === "google"}
            disabled={pending === "github"}
            onClick={() => void signIn("google")}
          >
            Sign in with Google
          </Button>
          <Button
            color="outlined"
            loading={pending === "github"}
            disabled={pending === "google"}
            onClick={() => void signIn("github")}
          >
            Sign in with GitHub
          </Button>
        </>
      }
    />
  );
}

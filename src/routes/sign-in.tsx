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
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function signIn() {
    setPending(true);
    setError(false);
    try {
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("tab", tab);
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: { redirectTo: callback.toString() },
      });
      if (signInError) throw signInError;
    } catch (signInError) {
      console.error("Could not start sign-in.", signInError);
      setError(true);
      setPending(false);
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
        <Button color="outlined" loading={pending} onClick={() => void signIn()}>
          Sign in with GitHub
        </Button>
      }
    />
  );
}

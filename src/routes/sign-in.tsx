import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import * as v from "valibot";

import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import { createClient } from "#/shared/lib/supabase";
import { useAppDispatch } from "#/shared/store/hooks";

const searchSchema = v.object({
  error: v.optional(v.string()),
});

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search) => v.parse(searchSchema, search),
  staticData: { appBar: { title: "Sign in" } },
  component: SignIn,
});

// oxlint-disable-next-line react/only-export-components
function SignIn() {
  const { error: callbackError } = Route.useSearch();
  const dispatch = useAppDispatch();
  const [pending, setPending] = useState(false);

  async function signIn() {
    setPending(true);
    try {
      const callback = new URL("/auth/callback", window.location.origin);
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: { redirectTo: callback.toString() },
      });
      if (signInError) throw signInError;
    } catch (signInError) {
      console.error("Could not start sign-in.", signInError);
      dispatch(
        showSnackbar({
          message: "Sign-in failed. Please try again.",
          duration: null,
        }),
      );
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
          {callbackError && <p role="alert">Sign-in failed. Please try again.</p>}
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

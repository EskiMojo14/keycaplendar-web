import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { createClient } from "#/shared/lib/supabase";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";

const searchSchema = v.object({
  error: v.optional(v.string()),
});

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search) => v.parse(searchSchema, search),
  head: () => pageMetadata({ ...copy.signInMetadata, canonicalPath: "/sign-in", noIndex: true }),
  staticData: { appBar: { title: copy.signIn.title } },
  component: SignIn,
});

// oxlint-disable-next-line react/only-export-components
function SignIn() {
  const { error: callbackError } = Route.useSearch();
  const dispatch = useAppDispatch();
  const signIn = useMutation({
    mutationFn: async () => {
      const callback = new URL("/auth/callback", window.location.origin);
      const { error } = await createClient().auth.signInWithOAuth({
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
        <Button color="outlined" loading={pending} onClick={() => signIn.mutate()}>
          {copy.signIn.github}
        </Button>
      }
    />
  );
}

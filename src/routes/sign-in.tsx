import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";

import signInCss from "./-sign-in.css?url";

const signInBem = BEMHelper("sign-in");
const puffy = materialShape("Puffy");
const illustrationPath = toSvgPathData(polygonToPath(puffy));

const searchSchema = v.object({
  error: v.optional(v.string()),
});

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search) => v.parse(searchSchema, search),
  head: () => {
    const metadata = pageMetadata({
      ...copy.signInMetadata,
      canonicalPath: "/sign-in",
      noIndex: true,
    });
    return { ...metadata, links: [...metadata.links, { rel: "stylesheet", href: signInCss }] };
  },
  staticData: { appBar: { title: copy.signIn.title } },
  component: SignIn,
});

// oxlint-disable-next-line react/only-export-components
function SignIn() {
  const { error: callbackError } = Route.useSearch();
  const { supabase } = Route.useRouteContext();
  const dispatch = useAppDispatch();
  const signIn = useMutation({
    mutationFn: async () => {
      const callback = new URL("/auth/callback", window.location.origin);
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
      {...signInBem()}
      style={{ "--empty-state-icon-size": 96 }}
      icon={
        <span {...signInBem({ element: "illustration" })}>
          <svg
            {...signInBem({ element: "backdrop" })}
            viewBox="0 0 1 1"
            aria-hidden="true"
            focusable="false"
          >
            <path d={illustrationPath} />
          </svg>
          <MdSymbol size={48}>account_circle</MdSymbol>
        </span>
      }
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

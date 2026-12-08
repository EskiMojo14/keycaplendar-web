import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { Wordmark } from "#/shared/components/wordmark";
import { canEditKeysets } from "#/shared/lib/auth/account";
import { pageMetadata } from "#/shared/lib/metadata";
import { savedSetMembershipOptions } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";

import { DetailActions } from "./-components/detail-actions";
import { DetailBack } from "./-components/detail-back";
import { KeysetDetail } from "./-components/keyset-detail";
import * as copy from "./-detail-copy";
import { keysetDetailOptions } from "./-detail-query";

import detailStyles from "./-components/keyset-detail/index.css?url";

export const Route = createFileRoute("/(keysets)/keysets/$id")({
  staticData: {
    hideMobileNavigationWhenSignedIn: true,
    appBar: {
      title: <Wordmark />,
      navigation: <DetailBack />,
    },
  },
  loader: async ({ context: { queryClient, supabase, account }, params: { id } }) => {
    const keyset = queryClient.query({ ...keysetDetailOptions(supabase, id), staleTime: "static" });
    const memberships = account
      ? queryClient
          .query({
            ...savedSetMembershipOptions(supabase, account.id, id),
            staleTime: "static",
          })
          .catch((error: unknown) => {
            console.error("Could not preload saved-set status.", error);
          })
      : undefined;
    const { detail } = await promiseAllKeyed({ detail: keyset, memberships });
    return detail;
  },
  head: ({ loaderData, params }) => {
    const title = loaderData ? `${loaderData.profile} ${loaderData.colorway}` : undefined;
    const metadata = pageMetadata({
      title,
      description: copy.description,
      canonicalPath: `/keysets/${encodeURIComponent(params.id)}`,
    });
    const palette = loaderData?.seed_color?.slice(1);
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: detailStyles },
        ...(palette
          ? [{ rel: "stylesheet", href: `/palettes/v1/${palette}.css`, precedence: "palette" }]
          : []),
      ],
    };
  },
  component: RouteComponent,
});

function useKeyset() {
  const { id } = Route.useParams();
  const { supabase } = Route.useRouteContext();
  const { data: keyset } = useSuspenseQuery(keysetDetailOptions(supabase, id));
  return keyset;
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const keyset = useKeyset();
  const { supabase, account } = Route.useRouteContext();
  const actions = account ? (
    <DetailActions
      keysetId={keyset.id}
      accountId={account.id}
      seedColor={keyset.seed_color}
      supabase={supabase}
      canEdit={canEditKeysets(account)}
    />
  ) : undefined;
  return <KeysetDetail keyset={keyset} actions={actions} />;
}

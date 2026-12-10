import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";

import { Wordmark } from "#/shared/components/wordmark";
import { canEditKeysets } from "#/shared/lib/auth/account";
import { applicationOrigin, pageMetadata } from "#/shared/lib/metadata";
import { savedSetMembershipOptions } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";

import { DetailActions, PublicDetailActions } from "./-components/detail-actions";
import { DetailBack } from "./-components/detail-back";
import { KeysetDetail } from "./-components/keyset-detail";
import * as copy from "./-detail-copy";
import { keysetDetailOptions } from "./-detail-query";

import detailStyles from "./-components/keyset-detail/index.css?url";

export const Route = createFileRoute("/(keysets)/keysets/$id/{-$displayName}")({
  staticData: {
    hideMobileNavigation: true,
    appBar: {
      title: <Wordmark />,
      navigation: <DetailBack />,
    },
  },
  loader: async ({ context: { queryClient, supabase, account }, params: { id, displayName } }) => {
    // Revalidate on entry so cached details cannot preserve an outdated URL name.
    const keyset = queryClient.query({ ...keysetDetailOptions(supabase, id), staleTime: 0 });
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
    const latestDisplayName = `${detail.profile} ${detail.colorway}`;
    if (displayName !== latestDisplayName) {
      throw redirect({
        to: "/keysets/$id/{-$displayName}",
        params: { id, displayName: latestDisplayName },
        search: true,
        hash: true,
        state: true,
        replace: true,
      });
    }
    return detail;
  },
  head: ({ loaderData, params }) => {
    const title = loaderData ? `${loaderData.profile} ${loaderData.colorway}` : undefined;
    const metadata = pageMetadata({
      title,
      description: copy.description,
      canonicalPath: title
        ? `/keysets/${encodeURIComponent(params.id)}/${encodeURIComponent(title)}`
        : undefined,
    });
    const palette = loaderData?.seed_color?.slice(1);
    // disabled: false prevents React from deduplicating this link against a result.
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: detailStyles },
        ...(palette
          ? [{ rel: "stylesheet", href: `/palettes/v1/${palette}.css`, disabled: false }]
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
  const loadedKeyset = Route.useLoaderData();
  const refreshedPalette =
    keyset.seed_color !== loadedKeyset.seed_color ? keyset.seed_color?.slice(1) : undefined;
  const { supabase, account } = Route.useRouteContext();
  const displayName = `${keyset.profile} ${keyset.colorway}`;
  const sharePath = `/keysets/${encodeURIComponent(keyset.id)}/${encodeURIComponent(displayName)}`;
  const shareUrl = new URL(sharePath, applicationOrigin).href;
  const actions = account ? (
    <DetailActions
      keysetId={keyset.id}
      shareUrl={shareUrl}
      accountId={account.id}
      seedColor={keyset.seed_color}
      supabase={supabase}
      canEdit={canEditKeysets(account)}
    />
  ) : (
    <PublicDetailActions shareUrl={shareUrl} seedColor={keyset.seed_color} />
  );
  return (
    <>
      {refreshedPalette && <link rel="stylesheet" href={`/palettes/v1/${refreshedPalette}.css`} />}
      <KeysetDetail keyset={keyset} actions={actions} />
    </>
  );
}

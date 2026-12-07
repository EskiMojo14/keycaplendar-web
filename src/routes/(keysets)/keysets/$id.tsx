import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { pageMetadata } from "#/shared/lib/metadata";

import { KeysetDetail } from "./-detail";
import * as copy from "./-detail-copy";
import { keysetDetailOptions } from "./-detail-query";

import detailStyles from "./-detail.css?url";

export const Route = createFileRoute("/(keysets)/keysets/$id")({
  loader: ({ context: { queryClient, supabase }, params: { id } }) =>
    queryClient.query({ ...keysetDetailOptions(supabase, id), staleTime: "static" }),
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

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { id } = Route.useParams();
  const { supabase } = Route.useRouteContext();
  const { data: keyset } = useSuspenseQuery(keysetDetailOptions(supabase, id));
  return <KeysetDetail keyset={keyset} />;
}

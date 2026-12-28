import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { allUpdates } from "content-collections";
import type { Update } from "content-collections";
import * as v from "valibot";

import { naturalCollator } from "#/shared/lib/intl/collators";

export type { Update } from "content-collections";

/*
 * The collection holds every post's metadata, so only server functions read it. That keeps it out
 * of the browser's bundles, whose size would otherwise grow with each post.
 */
export const newestFirst = createServerOnlyFn((): Array<Update> =>
  allUpdates.toSorted(
    (a, b) => naturalCollator.compare(b.date, a.date) || naturalCollator.compare(a.slug, b.slug),
  ),
);

export const getUpdatesFn = createServerFn({ method: "GET" }).handler(() => newestFirst());

export const getUpdateFn = createServerFn({ method: "GET" })
  .validator(v.object({ slug: v.string() }))
  .handler(({ data: { slug } }) => {
    const update = allUpdates.find((entry) => entry.slug === slug);
    if (!update) throw notFound();
    return update;
  });

// Posts only change with a deploy, so what has loaded never needs refreshing.
export const getUpdates = () =>
  queryOptions({
    queryKey: ["updates", "list"],
    queryFn: ({ signal }) => getUpdatesFn({ signal }),
    staleTime: "static",
  });

export const getUpdate = (slug: string) =>
  queryOptions({
    queryKey: ["updates", "detail", slug],
    queryFn: ({ signal }) => getUpdateFn({ data: { slug }, signal }),
    staleTime: "static",
  });

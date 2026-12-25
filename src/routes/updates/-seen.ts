import {
  mutationOptions,
  queryOptions,
  useMutation,
  useSuspenseQuery,
} from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { useEffect } from "react";
import * as v from "valibot";

import { seenUpdatesCookieName } from "#/shared/constants/updates";
import { preventSharedCaching } from "#/shared/lib/html-cache";

import { newestFirst } from "./-query";

const dateSchema = v.pipe(v.string(), v.isoDate());

const seenDate = createServerOnlyFn(() => {
  const result = v.safeParse(dateSchema, getCookie(seenUpdatesCookieName));
  return result.success ? result.output : null;
});

/**
 * How many posts are newer than the last one the visitor saw, or `null` if they haven't seen any.
 * Counting every post for a new visitor would only tell them how many there are.
 */
const countUnseen = createServerOnlyFn((seen: string | null): number | null => {
  const updates = newestFirst();
  if (!updates.length) return 0;
  // ISO dates sort as text.
  return seen === null ? null : updates.filter(({ date }) => date > seen).length;
});

export const getUnseenUpdatesFn = createServerFn({ method: "GET" }).handler(() =>
  countUnseen(seenDate()),
);

export const markUpdatesSeenFn = createServerFn({ method: "POST" })
  .validator(dateSchema)
  .handler(({ data: date }) => {
    const seen = seenDate();
    const latest = newestFirst()[0]?.date;
    // An older post doesn't undo having seen a newer one.
    if (!latest || date > latest || (seen !== null && date <= seen)) return countUnseen(seen);
    setCookie(seenUpdatesCookieName, date, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      secure: new URL(getRequest().url).protocol === "https:",
    });
    return countUnseen(date);
  });

// Only seeing a post changes this between deploys, and that updates the cached value itself.
export const getUnseenUpdates = () =>
  queryOptions({
    queryKey: ["updates", "unseen"],
    queryFn: ({ signal }) => getUnseenUpdatesFn({ signal }),
    staleTime: "static",
    // Every page's root loader awaits this, so later navigations shouldn't have to fetch it again.
    gcTime: Infinity,
  });

/**
 * Loads the badge's count, or leaves the badge out if that fails. The fallback is cached, because
 * the app bar would otherwise fetch again and replace the whole page with an error.
 */
export async function loadUnseenUpdates(queryClient: QueryClient) {
  const options = getUnseenUpdates();
  try {
    await queryClient.query(options);
  } catch (error) {
    console.error("Could not count unseen updates.", error);
    queryClient.setQueryData(options.queryKey, 0);
    // Later visitors must not share a render without their badge.
    preventSharedCaching();
  }
}

const markUpdatesSeen = () =>
  mutationOptions({
    // The server compares each date with the cookie, so a request must wait for the last one's.
    scope: { id: "updates-seen" },
    mutationFn: (date: string) => markUpdatesSeenFn({ data: date }),
    onSuccess: (unseen, _date, _onMutateResult, { client }) => {
      client.setQueryData(getUnseenUpdates().queryKey, unseen);
    },
    // The badge stays until the next visit, which tries again.
    onError: (error) => console.error("Could not mark updates as seen.", error),
  });

/**
 * Remembers that the visitor has seen posts up to `date`. This is an effect rather than part of a
 * loader, because hovering over a link also runs loaders.
 */
export function useMarkUpdatesSeen(date: string | undefined) {
  const { data: unseen } = useSuspenseQuery(getUnseenUpdates());
  const { mutate } = useMutation(markUpdatesSeen());
  useEffect(() => {
    if (unseen !== 0 && date) mutate(date);
  }, [unseen, date, mutate]);
}

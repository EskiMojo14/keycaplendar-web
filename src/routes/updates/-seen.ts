import {
  mutationOptions,
  queryOptions,
  useMutation,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { useEffect } from "react";
import * as v from "valibot";

import { seenUpdatesCookieName } from "#/shared/constants/updates";

import { newestFirst } from "./-query";

const dateSchema = v.pipe(v.string(), v.isoDate());

const latestDate = createServerOnlyFn(() => newestFirst()[0]?.date);

// ISO dates sort as text. No date sorts before them all, as does a cookie that isn't a date.
const seenDate = createServerOnlyFn(() => {
  const result = v.safeParse(dateSchema, getCookie(seenUpdatesCookieName));
  return result.success ? result.output : "";
});

export const getHasUnseenUpdatesFn = createServerFn({ method: "GET" }).handler(
  () => (latestDate() ?? "") > seenDate(),
);

export const markUpdatesSeenFn = createServerFn({ method: "POST" })
  .validator(dateSchema)
  .handler(({ data: date }) => {
    const latest = latestDate() ?? "";
    const seen = seenDate();
    // An older post doesn't undo having seen a newer one.
    if (date > seen && date <= latest) {
      setCookie(seenUpdatesCookieName, date, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        secure: new URL(getRequest().url).protocol === "https:",
      });
      return latest > date;
    }
    return latest > seen;
  });

// Only seeing a post changes this between deploys, and that updates the cached value itself.
export const getHasUnseenUpdates = () =>
  queryOptions({
    queryKey: ["updates", "unseen"],
    queryFn: ({ signal }) => getHasUnseenUpdatesFn({ signal }),
    staleTime: "static",
  });

const markUpdatesSeen = () =>
  mutationOptions({
    mutationFn: (date: string) => markUpdatesSeenFn({ data: date }),
    onSuccess: (hasUnseen, _date, _onMutateResult, { client }) => {
      client.setQueryData(getHasUnseenUpdates().queryKey, hasUnseen);
    },
    // The badge stays until the next visit, which tries again.
    onError: (error) => console.error("Could not mark updates as seen.", error),
  });

/**
 * Remembers that the visitor has seen posts up to `date`. This is an effect rather than part of a
 * loader, because hovering over a link also runs loaders.
 */
export function useMarkUpdatesSeen(date: string | undefined) {
  const { data: hasUnseen } = useSuspenseQuery(getHasUnseenUpdates());
  const { mutate } = useMutation(markUpdatesSeen());
  useEffect(() => {
    if (hasUnseen && date) mutate(date);
  }, [hasUnseen, date, mutate]);
}

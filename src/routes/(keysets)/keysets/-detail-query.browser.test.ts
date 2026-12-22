import { createClient } from "@supabase/supabase-js";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { network } from "virtual:msw";
import { expect, test } from "vite-plus/test";

import { katLich } from "#test/common/fixtures/keysets";
import type { Database } from "#types/supabase";

import { keysetDetailOptions } from "./-detail-query";

test("a loader's refetch returns fresh details when the last observer leaves during it", async () => {
  const supabase = createClient<Database>("https://example.test", "test-publishable-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const queryClient = new QueryClient();
  const options = keysetDetailOptions(supabase, katLich.id);
  queryClient.setQueryData(options.queryKey, { ...katLich, seed_color: null });
  network.use(
    http.get("*/rest/v1/keysets_with_status", async () => {
      await delay(50);
      return HttpResponse.json(katLich);
    }),
  );

  // The detail loader revalidates on entry, while the cached page renders its observer.
  const loaded = queryClient.query({ ...options, staleTime: 0 });
  // StrictMode mounts, unmounts and remounts that observer during the loader's fetch.
  const unsubscribe = new QueryObserver(queryClient, options).subscribe(() => {});
  unsubscribe();

  await expect(loaded).resolves.toMatchObject({ seed_color: katLich.seed_color });
});

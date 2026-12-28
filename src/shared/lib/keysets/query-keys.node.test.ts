import { createClient } from "@supabase/supabase-js";
import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vite-plus/test";

import {
  catalogueFilterOptions,
  exploreKeysetsAccountKey,
} from "#/routes/(keysets)/(explore)/-queries";
import { keysetDetailOptions } from "#/routes/(keysets)/keysets/-detail-query";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { statisticsYearBoundsOptions } from "#/routes/statistics/-queries";
import { collectionKeysetsAccountKey } from "#/shared/lib/keysets/collections";
import { isKeysetFamilyQuery } from "#/shared/lib/keysets/query-keys";
import { savedSetMembershipKey, savedSetsAccountKey } from "#/shared/lib/keysets/saved-queries";
import type { Database } from "#types/supabase";

test("catalogue changes invalidate all keyset results without invalidating unrelated data", async () => {
  const supabase = createClient<Database>("http://127.0.0.1:54321", "test");
  const client = new QueryClient();
  const explore = [...exploreKeysetsAccountKey(null), { tab: "live" }, 48];
  const search = [...keysetSearchAccountKey("account"), { query: "peach" }, 24];
  const otherAccountSearch = [...keysetSearchAccountKey("other-account"), { query: "peach" }, 24];
  const saved = [...savedSetsAccountKey("account"), { category: "favorites" }, 48];
  const collection = [...collectionKeysetsAccountKey("account"), { collection: "desk" }, 48];
  const detail = keysetDetailOptions(supabase, "keyset").queryKey;
  const statistics = statisticsYearBoundsOptions(supabase).queryKey;
  const membership = savedSetMembershipKey("account", "keyset");
  const filters = catalogueFilterOptions(supabase, "profiles").queryKey;
  const similarName = ["keyset-search-extra", "account"];

  for (const key of [
    explore,
    search,
    otherAccountSearch,
    saved,
    collection,
    detail,
    statistics,
    membership,
    filters,
    similarName,
  ]) {
    client.setQueryData(key, "cached");
  }

  await client.invalidateQueries({ predicate: isKeysetFamilyQuery, refetchType: "none" });

  for (const key of [explore, search, otherAccountSearch, saved, collection, detail, statistics]) {
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  }
  for (const key of [membership, filters, similarName]) {
    expect(client.getQueryState(key)?.isInvalidated).toBe(false);
  }
});

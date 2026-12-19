import { describe, expect, it } from "vite-plus/test";

import { planSavedSets } from "./saved-sets";

describe("planSavedSets", () => {
  it("maps saved sets to imported keysets and splits them by account", () => {
    const plan = planSavedSets({
      savedSets: [
        { email: "olivia@example.com", legacyKeysetId: "keyset-one", category: "favorites" },
        { email: "olivia@example.com", legacyKeysetId: "keyset-one", category: "favorites" },
        { email: "olivia@example.com", legacyKeysetId: "legacy-gone", category: "bought" },
        { email: "sam@example.com", legacyKeysetId: "keyset-one", category: "hidden" },
      ],
      importedIds: new Set(["keyset-one"]),
      accountEmails: new Set(["sam@example.com"]),
    });

    expect(plan).toEqual({
      rows: [
        { email: "olivia@example.com", keysetId: "keyset-one", category: "favorites" },
        { email: "sam@example.com", keysetId: "keyset-one", category: "hidden" },
      ],
      dropped: 1,
      forAccounts: 1,
      held: 1,
    });
  });
});

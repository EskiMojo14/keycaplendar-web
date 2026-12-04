import type {
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";

import type { TestUser } from "./auth";
import type { DatabaseFixtures } from "./database";

type AdminRole = { revoke: () => Promise<void> };
type AdminFixtures = { adminRole: AdminRole };

export const adminFixtures: Fixtures<
  AdminFixtures,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions & DatabaseFixtures & { testUser: TestUser },
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  adminRole: [
    async ({ testUser, localDatabase }, provide) => {
      await localDatabase.query(
        "INSERT INTO private.user_roles (user_id, role) VALUES ($1, 'admin') ON CONFLICT DO NOTHING",
        [testUser.id],
      );
      async function revoke() {
        await localDatabase.query(
          "DELETE FROM private.user_roles WHERE user_id = $1 AND role = 'admin'",
          [testUser.id],
        );
      }
      try {
        await provide({ revoke });
      } finally {
        await revoke();
      }
    },
    { auto: true },
  ],
};

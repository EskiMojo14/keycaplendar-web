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
      await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'admin') ON CONFLICT DO NOTHING`;
      async function revoke() {
        await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'admin'`;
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

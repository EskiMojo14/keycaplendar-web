import type { Account, AccountMetadata, Role } from "#/shared/lib/auth/account";

interface TestAccountOptions extends Partial<Omit<Account, "metadata" | "roles">> {
  metadata?: Partial<AccountMetadata>;
  roles?: Iterable<Role>;
}

/** A signed-in account for tests and stories, using the provider profile unless overridden. */
export function testAccount({
  metadata,
  roles = [],
  ...identity
}: TestAccountOptions = {}): Account {
  return {
    id: "alex",
    name: "Alex",
    provider: {},
    ...identity,
    metadata: {
      avatar_color: "blue-grey",
      display_name: null,
      avatar_source: "provider",
      avatar_path: null,
      profile_reset_at: null,
      ...metadata,
    },
    roles: new Set(roles),
  };
}

import { expect, test } from "vite-plus/test";

import { testAccount } from "#test/common/fixtures/account";

import { avatarStorageUrl, canEditKeysets, getAccount } from "./account";

test.each([
  { roles: ["editor"], canEdit: true },
  { roles: ["admin"], canEdit: true },
  { roles: ["designer"], canEdit: false },
  { roles: [], canEdit: false },
] as const)("catalogue editing reflects roles $roles", ({ roles, canEdit }) => {
  const account = testAccount({ roles });
  expect(canEditKeysets(account)).toBe(canEdit);
});

test("signed-out visitors cannot edit the catalogue", () => {
  expect(canEditKeysets(null)).toBe(false);
});

const providerMetadata = {
  full_name: "Provider Name",
  avatar_url: "https://example.com/provider.png",
};
const customPath = "alex/0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d.webp";

test("accounts use the provider profile until the user chooses their own", () => {
  expect(
    getAccount({ id: "alex", email: "alex@example.com", userMetadata: providerMetadata }),
  ).toEqual({
    id: "alex",
    name: "Provider Name",
    email: "alex@example.com",
    avatarUrl: "https://example.com/provider.png",
    provider: { name: "Provider Name", avatarUrl: "https://example.com/provider.png" },
  });
});

test("a chosen display name and uploaded avatar replace the provider profile", () => {
  const account = getAccount({
    id: "alex",
    email: "alex@example.com",
    userMetadata: providerMetadata,
    metadata: { display_name: "Alex", avatar_source: "custom", avatar_path: customPath },
  });
  expect(account.name).toBe("Alex");
  expect(account.avatarUrl).toBe(avatarStorageUrl(customPath));
  expect(account.avatarUrl).toMatch(/\/storage\/v1\/object\/public\/avatars\/alex\//);
  expect(account.provider.name).toBe("Provider Name");
});

test("a removed avatar shows the initial even when the provider has one", () => {
  const account = getAccount({
    id: "alex",
    userMetadata: providerMetadata,
    metadata: { display_name: null, avatar_source: "none", avatar_path: null },
  });
  expect(account.avatarUrl).toBeUndefined();
});

test("email-only accounts show their email until they choose a display name", () => {
  const email = "alex@example.com";
  const metadata = { display_name: null, avatar_source: "provider", avatar_path: null } as const;
  const emailOnly = getAccount({ id: "alex", email, metadata });
  expect(emailOnly.name).toBe(email);
  expect(emailOnly.email).toBeUndefined();
  expect(
    getAccount({ id: "alex", email, metadata: { ...metadata, display_name: "Alex" } }),
  ).toMatchObject({ name: "Alex", email });
});

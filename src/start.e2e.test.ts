import { expect, test } from "#e2e/fixtures";
import { serverFns } from "#e2e/fixtures/server-fns.gen";

test("server functions reject cross-site requests", async ({ request }) => {
  const serverFunction = serverFns["src/shared/lib/user-keysets.ts"].addUserKeyset;
  const response = await request.post(serverFunction.url.slice(1), {
    data: { keysetId: "test", category: "favorites" },
    headers: {
      Origin: "https://example.com",
      "Sec-Fetch-Site": "cross-site",
    },
  });

  expect(response.status()).toBe(403);
});

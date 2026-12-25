import { expect, test } from "#e2e/fixtures";

const document = "/archive";

test("signed-out documents can be shared briefly at the CDN, keyed by the cookies they read", async ({
  request,
}) => {
  const response = await request.get(document);
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers).toMatchObject({
    "cache-control": "public, max-age=0, must-revalidate",
    "netlify-cdn-cache-control": "public, durable, s-maxage=30, stale-while-revalidate=86400",
  });
  const vary = headers["netlify-vary"]!;
  expect(vary).toMatch(/^query, cookie=/);
  expect(vary.split("=")[1]!.split("|")).toEqual(
    expect.arrayContaining(["keycaplendar-theme", "keycaplendar-seen-updates", "snackbar-flash"]),
  );
  expect(vary).toMatch(/sb-[^|]+-auth-token\|sb-[^|]+-auth-token\.0/);
  expect(headers["server-timing"]).toContain('app;desc="Until response headers"');
});

test("HEAD documents receive the same cache policy as GET documents", async ({ request }) => {
  const response = await request.head(document);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "cache-control": "public, max-age=0, must-revalidate",
    "netlify-cdn-cache-control": "public, durable, s-maxage=30, stale-while-revalidate=86400",
  });
});

for (const { reason, cookie } of [
  { reason: "a session cookie", cookie: (vary: string) => `${authCookie(vary)}.0=stale` },
  { reason: "a pending snackbar", cookie: () => "snackbar-flash=%5B%5D" },
]) {
  test(`documents requested with ${reason} stay private`, async ({ request }) => {
    const shared = await request.get(document);
    const response = await request.get(document, {
      headers: { Cookie: cookie(shared.headers()["netlify-vary"]!) },
    });
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    expect(response.headers()["netlify-cdn-cache-control"]).toBeUndefined();
  });
}

test("unsuccessful documents stay private", async ({ request }) => {
  const response = await request.get("/does-not-exist");
  expect(response.status()).toBe(404);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect(response.headers()["netlify-cdn-cache-control"]).toBeUndefined();
});

test("unsuccessful HEAD documents stay private", async ({ request }) => {
  const response = await request.head("/does-not-exist");
  expect(response.status()).toBe(404);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect(response.headers()["netlify-cdn-cache-control"]).toBeUndefined();
});

test("search documents whose results failed to load stay private", async ({ request }) => {
  // Postgres rejects null characters, so this search fails while the page itself still renders.
  const response = await request.get("/search?query=%00");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect(response.headers()["netlify-cdn-cache-control"]).toBeUndefined();
});

function authCookie(vary: string) {
  const name = vary.match(/sb-[^|]+-auth-token/)?.[0];
  if (!name) throw new Error("The shared document does not vary on the session cookie.");
  return name;
}

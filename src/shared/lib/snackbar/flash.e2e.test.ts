import { expect, test } from "@playwright/test";

test("a redirect displays queued flash messages once, without consuming them on prefetch", async ({
  page,
  context,
  baseURL,
}) => {
  if (!baseURL) throw new Error("The E2E base URL is required.");
  const messages = [
    { destination: "/live", options: { message: "First flash", duration: null } },
    { destination: "/live", options: { message: "Second flash", duration: null } },
  ];
  await context.addCookies([
    {
      name: "snackbar-flash",
      value: encodeURIComponent(JSON.stringify(messages)),
      url: baseURL,
      httpOnly: true,
    },
  ]);

  const prefetch = await context.request.get("/live", {
    headers: { accept: "text/html", purpose: "prefetch" },
  });
  expect(prefetch.headers()["set-cookie"]).toBeUndefined();
  const otherPage = await context.request.get("/", { headers: { accept: "text/html" } });
  expect(otherPage.headers()["set-cookie"]).toBeUndefined();

  await page.route("**/__flash-redirect", (route) =>
    route.fulfill({ status: 303, headers: { location: "/live" } }),
  );
  await page.goto("/__flash-redirect");
  await expect(page.getByText("First flash", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  await expect(page.getByText("Second flash", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("First flash", { exact: true })).not.toBeVisible();
  await expect(page.getByText("Second flash", { exact: true })).not.toBeVisible();
});

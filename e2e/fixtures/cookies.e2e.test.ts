import { expect, test } from "./test";

test("cookie assertions check values, absence and negation", async ({ context, baseURL }) => {
  if (!baseURL) throw new Error("An E2E base URL is required.");
  await expect(context).not.toHaveCookie("preference");
  await context.addCookies([{ name: "preference", value: "dark", url: baseURL }]);
  await expect(context).toHaveCookie("preference");
  await expect(context).toHaveCookie("preference", "dark");
  await expect(context).not.toHaveCookie("preference", "light");
  await expect(
    expect(context).toHaveCookie("preference", "light", { timeout: 100 }),
  ).rejects.toThrow("toHaveCookie");
  await expect(
    expect(context).not.toHaveCookie("preference", undefined, { timeout: 100 }),
  ).rejects.toThrow("toHaveCookie");
});

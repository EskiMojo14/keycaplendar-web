import { describe, expect, it } from "vite-plus/test";

import { getReturnDestination } from "./return-destination";

describe("sign-in return destinations", () => {
  const callback = new URL("https://app.example/auth/callback");

  it("preserves the path, query and fragment", () => {
    expect(getReturnDestination("/my-sets/favourites?sort=recent#top", callback).href).toBe(
      "https://app.example/my-sets/favourites?sort=recent#top",
    );
  });

  it.each([
    ["https://attacker.example/path?q=1#top", "https://app.example/path?q=1#top"],
    ["//attacker.example/path", "https://app.example/path"],
    ["/\\attacker.example/path", "https://app.example/path"],
    ["https://user:password@attacker.example/path", "https://app.example/path"],
    [undefined, "https://app.example/"],
    ["http://[", "https://app.example/"],
    ["/%invalid", "https://app.example/"],
    ["/sign-in?redirect=/my-sets", "https://app.example/"],
    ["/%73ign-in/", "https://app.example/"],
    ["/SIGN-IN?redirect=/my-sets", "https://app.example/"],
    ["/Sign-In/", "https://app.example/"],
    ["https://app.example///SIGN-IN", "https://app.example/"],
    ["/auth%2fcallback", "https://app.example/"],
    ["/auth/callback", "https://app.example/"],
    ["/AUTH/CALLBACK", "https://app.example/"],
    ["/auth//callback", "https://app.example/"],
  ])("keeps %s on the app origin without a sign-in loop", (destination, expected) => {
    expect(getReturnDestination(destination, callback).href).toBe(expected);
  });
});

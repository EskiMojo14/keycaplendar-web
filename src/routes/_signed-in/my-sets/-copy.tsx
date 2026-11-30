import type { Tab } from "#/routes/_signed-in/my-sets/-constants.ts";

export const title = "My Sets";

export const panel = {
  favorites: "favorites",
  bought: "bought",
  hidden: "hidden",
} as const satisfies Record<Tab, string>;

export const tabs = {
  label: "Personal set views",
  tab: {
    favorites: { label: "Favorites", icon: "star" },
    bought: { label: "Bought", icon: "shopping_cart" },
    hidden: { label: "Hidden", icon: "visibility_off" },
  } as const satisfies Record<Tab, { label: string; icon: string }>,
} as const;

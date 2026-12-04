import type { Tab } from "#/routes/_signed-in/my-sets/-constants.ts";

export const title = "My Sets";
export const sortLabel = "Sort";

export const metadata = {
  favorites: {
    title: "Favourite Keycap Sets",
    description: "View and manage your favourite keycap sets on Keycaplendar.",
  },
  bought: {
    title: "Bought Keycap Sets",
    description: "Keep track of the keycap sets you have bought on Keycaplendar.",
  },
  hidden: {
    title: "Hidden Keycap Sets",
    description: "View and manage the keycap sets you have hidden on Keycaplendar.",
  },
} as const satisfies Record<Tab, { title: string; description: string }>;

export const panel = {
  favorites: "Favourite sets are coming soon",
  bought: "Bought sets are coming soon",
  hidden: "Hidden sets are coming soon",
} as const satisfies Record<Tab, string>;

export const tabs = {
  label: "Personal set views",
  tab: {
    favorites: { label: "Favourites", icon: "star" },
    bought: { label: "Bought", icon: "shopping_cart" },
    hidden: { label: "Hidden", icon: "visibility_off" },
  } as const satisfies Record<Tab, { label: string; icon: string }>,
} as const;

import type { Tab } from "#/routes/(keysets)/_signed-in/my-sets/-constants";

export const title = "My Sets";
export const sortLabel = "Sort";

export const metadata: Record<Tab, { title: string; description: string }> = {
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
};

export const panel: Record<Tab, string> = {
  favorites: "Favourite sets are coming soon",
  bought: "Bought sets are coming soon",
  hidden: "Hidden sets are coming soon",
};

const tab: Record<Tab, { label: string; icon: string }> = {
  favorites: { label: "Favourites", icon: "star" },
  bought: { label: "Bought", icon: "shopping_cart" },
  hidden: { label: "Hidden", icon: "visibility_off" },
};

export const tabs = {
  label: "Personal set views",
  tab,
} as const;

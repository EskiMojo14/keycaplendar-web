import type { Tab } from "#/routes/_signed-in/my-sets/-constants";

export const title = "My Sets";

export const metadata: Record<Tab, { title: string; description: string }> = {
  favorites: {
    title: "Favourite Keycap Sets",
    description: "View and manage your favourite keycap sets on KeycapLendar.",
  },
  hidden: {
    title: "Hidden Keycap Sets",
    description: "View and manage the keycap sets you have hidden on KeycapLendar.",
  },
};

export const panel: Record<Tab, { title: string; empty: string }> = {
  favorites: { title: "Favourite sets", empty: "No favourite sets yet" },
  hidden: { title: "Hidden sets", empty: "No hidden sets yet" },
};

const tab: Record<Tab, { label: string; icon: string }> = {
  favorites: { label: "Favourites", icon: "star" },
  hidden: { label: "Hidden", icon: "visibility_off" },
};

export const tabs = {
  label: "Personal set views",
  tab,
  collections: "Collections",
} as const;

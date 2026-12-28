import type { Tab } from "#/routes/_signed-in/my-sets/-constants";
import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const title = "My Sets";

export const metadata: Record<Tab, { title: string; description: string }> = {
  favorites: {
    title: "Favourite Keycap Sets",
    description: "View and manage your favourite keycap sets on KeycapLendar.",
  },
  bought: {
    title: "Bought Keycap Sets",
    description: "Keep track of the keycap sets you have bought on KeycapLendar.",
  },
  hidden: {
    title: "Hidden Keycap Sets",
    description: "View and manage the keycap sets you have hidden on KeycapLendar.",
  },
};

export const panel: Record<Tab, { title: string; empty: string }> = {
  favorites: { title: "Favourite sets", empty: "No favourite sets yet" },
  bought: { title: "Bought sets", empty: "No bought sets yet" },
  hidden: { title: "Hidden sets", empty: "No hidden sets yet" },
};

export const results = {
  loading: "Loading saved sets…",
  error: "Saved sets could not be loaded",
  refreshError: "Saved sets could not be updated. Showing the last loaded sets.",
  retry: "Retry",
  summary(count: number, field: string, order: string) {
    const formattedCount = integer.format(count);
    return pluralise`${formattedCount} ${[count, "set"]} · Sorted by ${field}, ${order}`;
  },
} as const;

const tab: Record<Tab, { label: string; icon: string }> = {
  favorites: { label: "Favourites", icon: "star" },
  bought: { label: "Bought", icon: "shopping_cart" },
  hidden: { label: "Hidden", icon: "visibility_off" },
};

export const tabs = {
  label: "Personal set views",
  tab,
} as const;

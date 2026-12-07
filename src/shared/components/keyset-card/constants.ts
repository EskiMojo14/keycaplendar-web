import type { ExtendedColor } from "#/shared/constants/colors";
import type { Enums } from "#types/supabase.gen";

interface KeysetStatusAppearance {
  color: ExtendedColor;
  icon: string;
}

export const statusAppearance: Record<Enums<"keyset_status">, KeysetStatusAppearance> = {
  ic: { color: "blue", icon: "forum" },
  future: { color: "purple", icon: "event_upcoming" },
  ongoing: { color: "teal", icon: "shopping_cart" },
  closed: { color: "blue-grey", icon: "lock" },
  canceled: { color: "red", icon: "cancel" },
};

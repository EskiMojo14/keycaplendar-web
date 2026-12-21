import BEMHelper from "react-bem-helper";

import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";

import * as copy from "./copy";
import { groupBuyCountdown } from "./days-remaining";

const bem = BEMHelper("keyset-live-indicator");

export interface KeysetLiveIndicatorProps {
  keyset: Pick<Keyset, "status" | "gb_end">;
  /** The view-transition name pairing it with the same keyset's indicator on another page. */
  transitionName?: string;
  className?: string;
}

/** Marks a live group buy, counting down the days left during its final week. */
export function KeysetLiveIndicator({
  keyset,
  transitionName,
  className,
}: KeysetLiveIndicatorProps) {
  if (keyset.status !== "ongoing") return null;
  const daysLeft = groupBuyCountdown(keyset.gb_end);

  return (
    <span
      {...bem({ extra: className })}
      style={transitionName ? { "--keyset-detail-transition": transitionName } : undefined}
    >
      {/* The symbol names the status only when the text shows the countdown instead. */}
      <MdSymbol fill aria-label={daysLeft === null ? undefined : copy.live}>
        release_alert
      </MdSymbol>
      <span {...bem("label")}>{daysLeft === null ? copy.live : copy.daysLeft(daysLeft)}</span>
    </span>
  );
}

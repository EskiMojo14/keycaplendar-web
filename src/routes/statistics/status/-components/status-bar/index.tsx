import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/statistics/-copy";
import type { KeysetStatus } from "#/routes/statistics/-queries";
import { keysetStatusChartColor } from "#/shared/constants/keyset-status";

const bem = BEMHelper("status-bar");
const integer = new Intl.NumberFormat("en-GB");
const percent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1 });

export interface StatusBarProps {
  /** Sets per status, in the order the bar shows them. */
  counts: Array<{ status: KeysetStatus; keysets: number }>;
}

/**
 * A thin bar split into one block per status, sized by its share of sets. Blocks resize smoothly
 * when the figures change. It sits beside the same figures, so it prints no text; its accessible
 * name lists every part.
 */
export function StatusBar({ counts }: StatusBarProps) {
  const total = counts.reduce((sum, { keysets }) => sum + keysets, 0);
  const parts = counts.filter(({ keysets }) => keysets > 0);
  return (
    <div
      {...bem()}
      // The bar is drawn from styled blocks, so it can't be an <img> element.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={copy.status.totals.bar(
        parts.map(({ status, keysets }) => ({
          status,
          sets: integer.format(keysets),
          share: percent.format(keysets / total),
        })),
      )}
    >
      <div {...bem({ element: "track" })}>
        {/* Every status keeps its block, so a share that reaches or leaves zero resizes smoothly. */}
        {counts.map(({ status, keysets }) => (
          <span
            key={status}
            {...bem({ element: "part", modifier: { empty: keysets === 0 } })}
            style={{ "--status-bar-part-color": keysetStatusChartColor(status), flexGrow: keysets }}
          />
        ))}
      </div>
    </div>
  );
}

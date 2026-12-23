import { barY, defineChart, stack } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleOrdinal } from "@tanstack/charts/scales/ordinal";
import { tooltip } from "@tanstack/charts/tooltip";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import * as copy from "#/routes/statistics/-copy";
import type { ShippedMonth } from "#/routes/statistics/-queries";

const bem = BEMHelper("shipped-chart");

const integer = new Intl.NumberFormat("en-GB");
const monthYear = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const shortMonthYear = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const parts = ["shipped", "unshipped"] as const;
type Part = (typeof parts)[number];

const partColors: Record<Part, string> = {
  shipped: "var(--shipped-chart-shipped)",
  unshipped: "var(--shipped-chart-unshipped)",
};

interface Segment {
  month: Date;
  part: Part;
  keysets: number;
}

export interface ShippedChartProps {
  months: ReadonlyArray<ShippedMonth>;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

/** Labels each January with its year or, in a range without one, the first and last months. */
function monthTicks(months: ReadonlyArray<Date>) {
  const januaries = months.filter((month) => month.getUTCMonth() === 0);
  if (januaries.length > 0) {
    return { values: januaries, format: (month: Date) => String(month.getUTCFullYear()) };
  }
  return {
    values: months.filter((_, index) => index === 0 || index === months.length - 1),
    format: (month: Date) => shortMonthYear.format(month),
  };
}

/** Sets per GB-end month, stacked into those that have shipped and those that haven't. */
export function ShippedChart({ months, yearRange }: ShippedChartProps) {
  const dates = months.map(({ month }) => new Date(month));
  const segments: Array<Segment> = months.flatMap((counts, index) =>
    parts.map((part) => ({ month: dates[index]!, part, keysets: counts[part] })),
  );
  const colors = scaleOrdinal<string, string>()
    .domain(parts)
    .range(parts.map((part) => partColors[part]));
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      barY(segments, {
        x: "month",
        y: "keysets",
        color: "part",
        key: (segment) => `${segment.part}|${segment.month.getTime()}`,
        layout: stack({ order: parts }),
      }),
    ],
    scales: {
      x: {
        scale: () => scaleBand<Date>().domain(dates).padding(0.15),
        axis: { ticks: monthTicks(dates) },
      },
      y: { scale: scaleLinear, nice: true, grid: true },
    },
    color: { scale: colors },
    focus: "group-x",
    tooltip: {
      use: tooltip,
      content: (focused) => {
        const month = focused[0]?.datum.month;
        const rows = focused.map(({ datum }) => ({
          label: copy.shipping[datum.part],
          value: integer.format(datum.keysets),
          color: partColors[datum.part],
        }));
        return { title: month ? monthYear.format(month) : "", rows };
      },
    },
  });

  return (
    <div {...bem()}>
      <Chart
        {...bem({ element: "chart" })}
        definition={definition}
        renderTooltipBody={({ content }) => <ChartTooltipBody content={content} />}
        ariaLabel={copy.shipping.months.chartLabel(yearRange)}
        ariaDescription={copy.shipping.months.chartDescription}
        height={280}
      />
      <ul {...bem({ element: "legend" })} aria-label={copy.shipping.months.legend}>
        {parts.map((part) => (
          <li key={part} {...bem({ element: "legend-item" })}>
            <span {...bem({ element: "swatch" })} style={{ backgroundColor: partColors[part] }} />
            {copy.shipping[part]}
          </li>
        ))}
      </ul>
    </div>
  );
}

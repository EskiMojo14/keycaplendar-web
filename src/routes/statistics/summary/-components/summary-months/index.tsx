import { areaY, d3Curve, defineChart, lineY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scalePoint } from "@tanstack/charts/scales/point";
import { tooltip } from "@tanstack/charts/tooltip";
import { curveMonotoneX } from "d3-shape";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import * as copy from "#/routes/statistics/-copy";

import type { MonthCount } from "./months";

const bem = BEMHelper("summary-months");
const integer = new Intl.NumberFormat("en-GB");
const monthYear = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export interface SummaryMonthsProps {
  months: ReadonlyArray<MonthCount>;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

/** Group buys per month, as a compact smoothed area chart. */
export function SummaryMonths({ months, yearRange }: SummaryMonthsProps) {
  const dates = months.map(({ month }) => month);
  const januaries = dates.filter((month) => month.getUTCMonth() === 0);
  // Passes through every month without overshooting, so the line never dips below zero.
  const curve = d3Curve(curveMonotoneX);
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      areaY(months, {
        x: "month",
        y1: 0,
        y2: "keysets",
        key: (count) => count.month.getTime(),
        fill: "var(--summary-months-line)",
        curve,
      }),
      // The area's own stroke would also outline the baseline, so the top edge is a line of its own.
      lineY(months, {
        x: "month",
        y: "keysets",
        key: (count) => count.month.getTime(),
        stroke: "var(--summary-months-line)",
        strokeWidth: 2,
        curve,
      }),
    ],
    scales: {
      x: {
        scale: () => scalePoint<Date>().domain(dates).padding(0.5),
        axis: {
          ticks: { values: januaries, format: (month: Date) => String(month.getUTCFullYear()) },
        },
      },
      y: { scale: scaleLinear, nice: true, grid: true },
    },
    tooltip: {
      use: tooltip,
      content: ([focused]) => ({
        title: focused ? monthYear.format(focused.datum.month) : "",
        rows: focused
          ? [{ label: copy.timelines.months.sets, value: integer.format(focused.datum.keysets) }]
          : [],
      }),
    },
  });

  return (
    <Chart
      {...bem()}
      definition={definition}
      renderTooltipBody={({ content }) => <ChartTooltipBody content={content} />}
      ariaLabel={copy.summary.months.chartLabel(yearRange)}
      ariaDescription={copy.summary.months.chartDescription}
      height={200}
    />
  );
}

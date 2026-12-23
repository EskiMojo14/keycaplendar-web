import { barY, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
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

/** Group buys per month, as a compact bar chart. */
export function SummaryMonths({ months, yearRange }: SummaryMonthsProps) {
  const dates = months.map(({ month }) => month);
  const januaries = dates.filter((month) => month.getUTCMonth() === 0);
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      barY(months, {
        x: "month",
        y: "keysets",
        key: (count) => count.month.getTime(),
        fill: "var(--summary-months-bar)",
      }),
    ],
    scales: {
      x: {
        scale: () => scaleBand<Date>().domain(dates).padding(0.15),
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

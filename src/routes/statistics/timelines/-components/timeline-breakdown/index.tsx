import { barY, d3Curve, defineChart, lineY, stack } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleOrdinal } from "@tanstack/charts/scales/ordinal";
import { scalePoint } from "@tanstack/charts/scales/point";
import { tooltip } from "@tanstack/charts/tooltip";
import { curveMonotoneX } from "d3-shape";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import type { StatisticsGroupBy, TimelineCategory } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";

import { otherKey, seriesLabel, type BreakdownPoint, type BreakdownSeries } from "./series";

const bem = BEMHelper("timeline-breakdown");

const monthYear = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export type BreakdownView = "bars" | "lines";

export interface TimelineBreakdownProps {
  category: TimelineCategory;
  groupBy: StatisticsGroupBy;
  view: BreakdownView;
  series: ReadonlyArray<BreakdownSeries>;
  months: ReadonlyArray<Date>;
  points: ReadonlyArray<BreakdownPoint>;
  /** The sets in each month, by `YYYY-MM`, counting each once. */
  totals: ReadonlyMap<string, number>;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

const integer = new Intl.NumberFormat("en-GB");

/** The colour of each series, by its place among the named groups. */
function seriesColor(series: ReadonlyArray<BreakdownSeries>) {
  return scaleOrdinal<string, string>()
    .domain(series.map(({ key }) => key))
    .range(
      series.map(({ key }, index) =>
        key === otherKey
          ? "var(--timeline-breakdown-other)"
          : `var(--timeline-breakdown-series-${index + 1})`,
      ),
    );
}

/** Sets per month for each group, as stacked bars or layered lines. */
export function TimelineBreakdown({
  category,
  groupBy,
  view,
  series,
  months,
  points,
  totals,
  yearRange,
}: TimelineBreakdownProps) {
  const labels = new Map(series.map((entry) => [entry.key, seriesLabel(entry)]));
  const keys = series.map(({ key }) => key);
  const colors = seriesColor(series);
  const januaries = months.filter((month) => month.getUTCMonth() === 0);
  const xAxis = {
    ticks: { values: januaries, format: (month: Date) => String(month.getUTCFullYear()) },
  };
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      view === "bars"
        ? barY(points, {
            x: "month",
            y: "keysets",
            color: "series",
            key: (point) => `${point.series}|${point.month.getTime()}`,
            layout: stack({ order: keys }),
          })
        : lineY(points, {
            x: "month",
            y: "keysets",
            z: "series",
            color: "series",
            key: (point) => `${point.series}|${point.month.getTime()}`,
            // Passes through every month without overshooting, so lines never dip below zero.
            curve: d3Curve(curveMonotoneX),
            strokeWidth: 2,
          }),
    ],
    scales: {
      x:
        view === "bars"
          ? { scale: () => scaleBand<Date>().domain(months).padding(0.15), axis: xAxis }
          : { scale: () => scalePoint<Date>().domain(months).padding(0.5), axis: xAxis },
      y: { scale: scaleLinear, nice: true, grid: true },
    },
    color: { scale: colors },
    focus: "group-x",
    tooltip: {
      use: tooltip,
      content: (focused) => {
        const shown = focused.filter(({ datum }) => datum.keysets > 0);
        const month = focused[0]?.datum.month;
        const rows = shown.map(({ datum }) => ({
          label: labels.get(datum.series) ?? "",
          value: integer.format(datum.keysets),
          color: colors(datum.series),
        }));
        const total = (month && totals.get(month.toISOString().slice(0, 7))) ?? 0;
        return {
          title: month ? monthYear.format(month) : "",
          rows:
            rows.length > 1
              ? [...rows, { label: copy.timelines.breakdown.total, value: integer.format(total) }]
              : rows,
        };
      },
    },
  });

  return (
    <div {...bem()}>
      <Chart
        {...bem({ element: "chart" })}
        definition={definition}
        renderTooltipBody={({ content }) => <ChartTooltipBody content={content} />}
        ariaLabel={copy.timelines.breakdown.chartLabel(category, groupBy, yearRange)}
        ariaDescription={copy.timelines.breakdown.chartDescription(view)}
        height={320}
      />
      <ul {...bem({ element: "legend" })} aria-label={copy.timelines.breakdown.legend}>
        {series.map((entry, index) => (
          <li key={entry.key} {...bem({ element: "legend-item" })}>
            <span
              {...bem({ element: "swatch" })}
              style={{
                backgroundColor:
                  entry.key === otherKey
                    ? "var(--timeline-breakdown-other)"
                    : `var(--timeline-breakdown-series-${index + 1})`,
              }}
            />
            {seriesLabel(entry)}
          </li>
        ))}
      </ul>
    </div>
  );
}

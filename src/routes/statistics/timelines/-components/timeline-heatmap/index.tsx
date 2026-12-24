import { cell, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleOrdinal } from "@tanstack/charts/scales/ordinal";
import { tooltip } from "@tanstack/charts/tooltip";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import type { TimelineCategory } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";

import type { HeatmapCell } from "./cells";

const bem = BEMHelper("timeline-heatmap");
const integer = new Intl.NumberFormat("en-GB");

const monthNames = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
    Date.UTC(2000, month, 1),
  ),
);
const monthYear = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const emptyStroke = "var(--timeline-heatmap-empty)";

/** Mixes the full colour into the faintest by the month's count relative to the busiest. */
const intensityColor = (intensity: number) =>
  `color-mix(in oklab, var(--timeline-heatmap-most) ${intensity}%, var(--timeline-heatmap-fewest))`;

/** Height of one year's row, in pixels. */
const rowHeight = 28;
/** Room for the month axis below the rows, in pixels. */
const axisHeight = 32;
/** The cells already form a grid, so the axes only show their labels. */
const labelsOnly = { line: false, ticks: { line: false } } as const;

export interface TimelineHeatmapProps {
  category: TimelineCategory;
  cells: ReadonlyArray<HeatmapCell>;
  /** The busiest month's count, which the strongest colour stands for. */
  busiest: number;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

/** Sets per month as a grid of years by months, coloured by count. */
export function TimelineHeatmap({ category, cells, busiest, yearRange }: TimelineHeatmapProps) {
  const years = [...new Set(cells.map((heatmapCell) => heatmapCell.year))];
  const filled = cells.filter(({ keysets }) => keysets > 0);
  const intensities = [...new Set(filled.map(({ intensity }) => intensity))];
  const colors = scaleOrdinal<number, string>()
    .domain(intensities)
    .range(intensities.map(intensityColor));
  const cellOptions = {
    x: (heatmapCell: HeatmapCell) => monthNames[heatmapCell.month],
    y: "year",
    key: (heatmapCell: HeatmapCell) => `${heatmapCell.year}-${heatmapCell.month}`,
    inset: 1.5,
    radius: 4,
  } as const;
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      // Months without sets are only outlined, so no fill can be mistaken for one.
      cell(
        cells.filter(({ keysets }) => keysets === 0),
        { ...cellOptions, fill: "none", stroke: emptyStroke, strokeWidth: 1 },
      ),
      cell(filled, { ...cellOptions, color: "intensity" }),
    ],
    scales: {
      // Instances keep these orders; a factory would take the order the two marks first show.
      x: { scale: scaleBand().domain(monthNames).padding(0), axis: labelsOnly },
      y: { scale: scaleBand().domain(years).padding(0), axis: labelsOnly },
    },
    color: { scale: colors },
    tooltip: {
      use: tooltip,
      content: ([focused]) => ({
        title: focused
          ? monthYear.format(Date.UTC(Number(focused.datum.year), focused.datum.month, 1))
          : "",
        rows: focused
          ? [{ label: copy.timelines.months.sets, value: integer.format(focused.datum.keysets) }]
          : [],
      }),
    },
  });

  return (
    <div {...bem()}>
      <Chart
        {...bem({ element: "chart" })}
        definition={definition}
        renderTooltipBody={({ content }) => <ChartTooltipBody content={content} />}
        ariaLabel={copy.timelines.months.chartLabel(category, yearRange)}
        ariaDescription={copy.timelines.months.chartDescription}
        height={years.length * rowHeight + axisHeight}
      />
      <div {...bem({ element: "legend" })}>
        <span {...bem({ element: "legend-label" })}>{copy.timelines.months.legend.label}</span>
        <span {...bem({ element: "legend-item" })}>
          <span {...bem({ element: "swatch", modifier: "empty" })} />
          {copy.timelines.months.legend.none}
        </span>
        {busiest > 0 ? (
          <span {...bem({ element: "legend-item" })}>
            {integer.format(1)}
            <span {...bem({ element: "gradient" })} />
            {integer.format(busiest)}
          </span>
        ) : null}
      </div>
    </div>
  );
}

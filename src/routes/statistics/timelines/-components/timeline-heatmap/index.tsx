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

import { levels, type HeatmapCell, type HeatmapLevel } from "./cells";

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

const levelColor = scaleOrdinal<number, string>()
  .domain(levels)
  .range(levels.map((level) => `var(--timeline-heatmap-level-${level})`));

/** Height of one year's row, in pixels. */
const rowHeight = 28;
/** Room for the month axis below the rows, in pixels. */
const axisHeight = 32;

export interface TimelineHeatmapProps {
  category: TimelineCategory;
  cells: ReadonlyArray<HeatmapCell>;
  levels: ReadonlyArray<HeatmapLevel>;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

/** Sets per month as a grid of years by months, coloured by count. */
export function TimelineHeatmap({
  category,
  cells,
  levels: used,
  yearRange,
}: TimelineHeatmapProps) {
  const years = [...new Set(cells.map((heatmapCell) => heatmapCell.year))];
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      cell(cells, {
        x: (heatmapCell) => monthNames[heatmapCell.month],
        y: "year",
        color: "level",
        key: (heatmapCell) => `${heatmapCell.year}-${heatmapCell.month}`,
        inset: 1.5,
        radius: 4,
      }),
    ],
    scales: {
      x: { scale: () => scaleBand().domain(monthNames).padding(0) },
      y: { scale: () => scaleBand().domain(years).padding(0) },
    },
    color: { scale: levelColor },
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
          <span
            {...bem({ element: "swatch" })}
            style={{ backgroundColor: "var(--timeline-heatmap-level-0)" }}
          />
          {copy.timelines.months.legend.none}
        </span>
        {used.map(({ level, first, last }) => (
          <span key={level} {...bem({ element: "legend-item" })}>
            <span
              {...bem({ element: "swatch" })}
              style={{ backgroundColor: `var(--timeline-heatmap-level-${level})` }}
            />
            {copy.timelines.months.legend.range(first, last)}
          </span>
        ))}
      </div>
    </div>
  );
}

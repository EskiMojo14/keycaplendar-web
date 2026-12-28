import { boxX, defineChart, ruleX, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import type { DurationMeasure, StatisticsGroupBy } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import type { DurationGroup } from "#/routes/statistics/-queries";
import { integer } from "#/shared/lib/intl/numbers";

const bem = BEMHelper("duration-box-plot");
const rowHeight = 36;

export interface DurationBoxPlotProps {
  measure: DurationMeasure;
  groupBy: StatisticsGroupBy;
  groups: ReadonlyArray<DurationGroup>;
  /** Where the axis starts: zero, or below it for measures that can be negative. */
  start: number;
  /** Where the axis ends. Longer durations sit at its edge, so a few extreme sets can't squash the boxes. */
  edge: number;
  /** The median of every set, including those outside the groups shown. */
  median: number;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

interface Observation {
  group: string;
  duration: number;
  key: string;
}

/** Each group's spread of durations, as a horizontal box plot. */
export function DurationBoxPlot({
  measure,
  groupBy,
  groups,
  start,
  edge,
  median,
  yearRange,
}: DurationBoxPlotProps) {
  const observations: Array<Observation> = groups.flatMap(({ value, durations }) =>
    durations.map((duration, index) => ({ group: value, duration, key: `${value}|${index}` })),
  );
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      // Behind the boxes, so it can't hide a group's own median.
      ruleX([median], {
        id: "overall-median",
        stroke: "var(--duration-box-plot-overall-median)",
        strokeOpacity: 1,
        strokeWidth: 2,
        strokeDasharray: "6 4",
      }),
      decorative(
        text([median], {
          id: "overall-median-label",
          x: (value) => value,
          y: () => 1,
          yScale: "height",
          text: (value) => copy.duration.breakdown.overallMedian(measure, value),
          key: () => "overall-median",
          fill: "var(--duration-box-plot-overall-median)",
          dy: -10,
        }),
      ),
      boxX(observations, {
        x: "duration",
        y: "group",
        key: "key",
        fill: "var(--duration-box-plot-box)",
        stroke: "var(--duration-box-plot-line)",
        inset: 8,
      }),
    ],
    scales: {
      x: {
        scale: scaleLinear().domain([start, edge]).clamp(true),
        grid: true,
        axis: { label: copy.duration.unit(measure) },
      },
      y: { scale: () => scaleBand().domain(groups.map(({ value }) => value)) },
      // The plot's full height, so the overall median's label sits above the first group.
      height: { channel: "y", scale: scaleLinear().domain([0, 1]), axis: false },
    },
    tooltip: {
      use: tooltip,
      content: (focused) => {
        const datum = focused[0]?.datum;
        if (!datum) return { title: "", rows: [] };
        if (datum.kind === "outlier") {
          return {
            title: datum.category,
            rows: [
              {
                label: copy.duration.breakdown.outlier,
                value: copy.duration.value(measure, datum.value),
              },
            ],
          };
        }
        return {
          title: datum.category,
          rows: [
            { label: copy.duration.breakdown.sets, value: integer.format(datum.count) },
            {
              label: copy.duration.summary.median,
              value: copy.duration.value(measure, datum.median),
            },
            {
              label: copy.duration.breakdown.quartiles,
              value: copy.duration.summary.rangeValue(measure, datum.q1, datum.q3),
            },
          ],
        };
      },
    },
  });
  return (
    <Chart
      {...bem()}
      definition={definition}
      renderTooltipBody={({ content }) => <ChartTooltipBody content={content} />}
      ariaLabel={copy.duration.breakdown.chartLabel(measure, groupBy, yearRange)}
      ariaDescription={copy.duration.breakdown.chartDescription(measure, median)}
      height={groups.length * rowHeight + 76}
    />
  );
}

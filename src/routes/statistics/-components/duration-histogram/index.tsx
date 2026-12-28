import { barY, defineChart, ruleX, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import type { HistogramBin } from "#/routes/statistics/-components/duration-statistics/summary";
import type { DurationMeasure } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import { integer } from "#/shared/lib/intl/numbers";

const bem = BEMHelper("duration-histogram");

/** The space between bars and at each end, as a share of the distance between bars. */
const barPadding = 0.1;

/** Axis ticks fall on whole weeks for days and quarters for months. */
const tickStep: Record<DurationMeasure, number> = { gb: 7, ic: 3, ship: 3, delay: 3, vendors: 2 };

/** The bins on whole steps and the final overflow, or every bin when none falls on a step. */
function tickValues(measure: DurationMeasure, bins: ReadonlyArray<HistogramBin>) {
  const onStep = (bin: HistogramBin) => !bin.overflow && bin.value % tickStep[measure] === 0;
  const ticks = bins.some(onStep) ? bins.filter((bin) => bin.overflow || onStep(bin)) : bins;
  return ticks.map(({ value }) => value);
}

export interface DurationHistogramProps {
  measure: DurationMeasure;
  bins: ReadonlyArray<HistogramBin>;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
  /** Marks the median with a labelled line, for charts without the averages beside them. */
  median?: number;
}

function binLabel(bin: HistogramBin) {
  return bin.overflow ? copy.duration.summary.overflow(bin.value) : integer.format(bin.value);
}

/** How many sets took each length, with the longest gathered into a final bar. */
export function DurationHistogram({ measure, bins, yearRange, median }: DurationHistogramProps) {
  const values = bins.map(({ value }) => value);
  const labels = new Map(bins.map((bin) => [bin.value, binLabel(bin)]));
  const medians = median === undefined ? [] : [median];
  // From the middle of the first or last bar to the end of the axis.
  const overhang = 0.5 + barPadding / 2;
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      barY(bins, {
        x: "value",
        y: "keysets",
        key: "value",
        fill: "var(--duration-histogram-bar)",
        inset: 1,
        radius: 2,
      }),
      // Separates the dashes from the bars they cross, but is narrow enough to leave a phone's thin bars visible.
      ruleX(medians, {
        id: "median-backdrop",
        xScale: "length",
        stroke: "var(--duration-histogram-median-backdrop)",
        strokeOpacity: 1,
        strokeWidth: 4,
      }),
      ruleX(medians, {
        id: "median",
        xScale: "length",
        stroke: "var(--duration-histogram-median)",
        strokeOpacity: 1,
        strokeWidth: 2,
        strokeDasharray: "6 4",
      }),
      decorative(
        text(medians, {
          id: "median-label",
          x: (value) => value,
          y: () => 1,
          xScale: "length",
          yScale: "height",
          text: (value) => copy.duration.summary.medianLabel(measure, value),
          key: () => "median",
          fill: "var(--duration-histogram-median)",
          dy: -10,
        }),
      ),
    ],
    scales: {
      x: {
        scale: () => scaleBand<number>().domain(values).padding(barPadding),
        axis: {
          label: copy.duration.unit(measure),
          ticks: {
            values: tickValues(measure, bins),
            format: (value: number) => labels.get(value) ?? "",
          },
        },
      },
      y: {
        scale: scaleLinear,
        nice: true,
        grid: true,
        axis: { label: copy.duration.summary.sets },
      },
      // Lines up with the bars, but can also place a median that falls between two of them.
      length: {
        channel: "x",
        scale: scaleLinear().domain([(values[0] ?? 0) - overhang, (values.at(-1) ?? 0) + overhang]),
        axis: false,
      },
      // The plot's full height, so the median's label sits above the tallest bar.
      height: { channel: "y", scale: scaleLinear().domain([0, 1]), axis: false },
    },
    tooltip: {
      use: tooltip,
      content: (focused) => {
        const bin = focused[0]?.datum;
        if (!bin) return { title: "", rows: [] };
        return {
          title: bin.overflow
            ? `${copy.duration.value(measure, bin.value)}+`
            : copy.duration.value(measure, bin.value),
          rows: [{ label: copy.duration.summary.sets, value: integer.format(bin.keysets) }],
        };
      },
    },
  });
  return (
    <Chart
      {...bem()}
      definition={definition}
      renderTooltipBody={({ content }) => <ChartTooltipBody content={content} />}
      ariaLabel={copy.duration.summary.chartLabel(measure, yearRange)}
      ariaDescription={copy.duration.summary.chartDescription(measure, median)}
      height={260}
    />
  );
}

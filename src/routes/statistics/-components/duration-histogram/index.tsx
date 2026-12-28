import { barY, defineChart } from "@tanstack/charts";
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
}

function binLabel(bin: HistogramBin) {
  return bin.overflow ? copy.duration.summary.overflow(bin.value) : integer.format(bin.value);
}

/** How many sets took each length, with the longest gathered into a final bar. */
export function DurationHistogram({ measure, bins, yearRange }: DurationHistogramProps) {
  const values = bins.map(({ value }) => value);
  const labels = new Map(bins.map((bin) => [bin.value, binLabel(bin)]));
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
    ],
    scales: {
      x: {
        scale: () => scaleBand<number>().domain(values).padding(0.1),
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
      ariaDescription={copy.duration.summary.chartDescription(measure)}
      height={260}
    />
  );
}

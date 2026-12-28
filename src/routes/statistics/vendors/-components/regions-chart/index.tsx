import { barX, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import * as copy from "#/routes/statistics/-copy";
import type { RegionCount } from "#/routes/statistics/-queries";
import { integer } from "#/shared/lib/intl/numbers";

const bem = BEMHelper("regions-chart");

const rowHeight = 32;

export interface RegionsChartProps {
  /** The regions to draw, the most sets first. */
  regions: ReadonlyArray<RegionCount>;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

/** Sets per listing region, as horizontal bars. */
export function RegionsChart({ regions, yearRange }: RegionsChartProps) {
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      barX(regions, {
        x: "keysets",
        y: "region",
        key: "region",
        fill: "var(--regions-chart-bar)",
      }),
    ],
    scales: {
      x: { scale: scaleLinear, nice: true, grid: true, axis: { label: copy.vendors.sets } },
      y: {
        scale: () =>
          scaleBand()
            .domain(regions.map(({ region }) => region))
            .padding(0.25),
      },
    },
    tooltip: {
      use: tooltip,
      content: (focused) => {
        const datum = focused[0]?.datum;
        if (!datum) return { title: "", rows: [] };
        return {
          title: datum.region,
          rows: [
            { label: copy.vendors.sets, value: integer.format(datum.keysets) },
            { label: copy.vendors.regions.vendors, value: integer.format(datum.vendors) },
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
      ariaLabel={copy.vendors.regions.chartLabel(yearRange)}
      ariaDescription={copy.vendors.regions.chartDescription}
      height={regions.length * rowHeight + 56}
    />
  );
}

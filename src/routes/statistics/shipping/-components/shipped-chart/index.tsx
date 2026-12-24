import { cell, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/tooltip";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleOrdinal } from "@tanstack/charts/scales/ordinal";
import { tooltip } from "@tanstack/charts/tooltip";
import BEMHelper from "react-bem-helper";

import { chartAnimation } from "#/routes/statistics/-chart-animation";
import { ChartTooltipBody } from "#/routes/statistics/-components/chart-tooltip";
import * as copy from "#/routes/statistics/-copy";
import type { ShippedMonth } from "#/routes/statistics/-queries";

import { shippedCells, type ShippedCell } from "./cells";

const bem = BEMHelper("shipped-chart");

const integer = new Intl.NumberFormat("en-GB");
const percent = new Intl.NumberFormat("en-GB", { style: "percent" });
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

const emptyStroke = "var(--shipped-chart-empty)";

/** Mixes the full colour into the none colour by the exact share shipped. */
const shareColor = (share: number) =>
  `color-mix(in oklab, var(--shipped-chart-all) ${share}%, var(--shipped-chart-none))`;

/** Height of one year's row, in pixels. */
const rowHeight = 28;
/** Room for the month axis below the rows, in pixels. */
const axisHeight = 32;
/** The cells already form a grid, so the axes only show their labels. */
const labelsOnly = { line: false, ticks: { line: false } } as const;

export interface ShippedChartProps {
  months: ReadonlyArray<ShippedMonth>;
  /** The years shown, as text for the chart's name. */
  yearRange: string;
}

/** Sets per GB-end month as a grid of years by months, coloured by the share that has shipped. */
export function ShippedChart({ months, yearRange }: ShippedChartProps) {
  const cells = shippedCells(months);
  const filled = cells.filter((shippedCell) => shippedCell.share !== undefined);
  const shares = [...new Set(filled.map(({ share }) => share!))];
  const colors = scaleOrdinal<number, string>().domain(shares).range(shares.map(shareColor));
  const years = [...new Set(cells.map(({ year }) => year))];
  const cellOptions = {
    x: (shippedCell: ShippedCell) => monthNames[shippedCell.month],
    y: "year",
    key: (shippedCell: ShippedCell) => `${shippedCell.year}-${shippedCell.month}`,
    inset: 1.5,
    radius: 4,
  } as const;
  const definition = defineChart({
    svgAnimation: chartAnimation,
    marks: [
      // Months without sets are only outlined, so no fill can be mistaken for one.
      cell(
        cells.filter(({ share }) => share === undefined),
        { ...cellOptions, fill: "none", stroke: emptyStroke, strokeWidth: 1 },
      ),
      cell(filled, { ...cellOptions, color: "share" }),
    ],
    scales: {
      // Instances keep these orders; a factory would take the order the two marks first show.
      x: { scale: scaleBand().domain(monthNames).padding(0), axis: labelsOnly },
      y: { scale: scaleBand().domain(years).padding(0), axis: labelsOnly },
    },
    color: { scale: colors },
    tooltip: {
      use: tooltip,
      content: ([focused]) => {
        if (!focused) return { title: "", rows: [] };
        const { year, month, shipped, unshipped } = focused.datum;
        const keysets = shipped + unshipped;
        return {
          title: monthYear.format(Date.UTC(Number(year), month, 1)),
          rows: [
            { label: copy.shipping.shipped, value: integer.format(shipped) },
            { label: copy.shipping.unshipped, value: integer.format(unshipped) },
            ...(keysets > 0
              ? [
                  {
                    label: copy.shipping.months.shareShipped,
                    value: percent.format(shipped / keysets),
                  },
                ]
              : []),
          ],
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
        ariaLabel={copy.shipping.months.chartLabel(yearRange)}
        ariaDescription={copy.shipping.months.chartDescription}
        height={years.length * rowHeight + axisHeight}
      />
      <div {...bem({ element: "legend" })}>
        <span {...bem({ element: "legend-label" })}>{copy.shipping.months.legend.label}</span>
        <span {...bem({ element: "legend-item" })}>
          <span {...bem({ element: "swatch", modifier: "empty" })} />
          {copy.shipping.months.legend.none}
        </span>
        <span {...bem({ element: "legend-item" })}>
          {percent.format(0)}
          <span {...bem({ element: "gradient" })} />
          {percent.format(1)}
        </span>
      </div>
    </div>
  );
}

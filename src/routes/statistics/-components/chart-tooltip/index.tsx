import type { ChartTooltipBodyRenderContext } from "@tanstack/charts/react/tooltip";
import BEMHelper from "react-bem-helper";

const bem = BEMHelper("chart-tooltip");

/**
 * A chart tooltip with a rich tooltip's surface and layout: the focused value as the subhead, then a row
 * for each series. Pass it to a chart's `renderTooltipBody`.
 */
export function ChartTooltipBody({ content }: Pick<ChartTooltipBodyRenderContext, "content">) {
  if (typeof content === "string") {
    return (
      <div {...bem()}>
        <p {...bem("text")}>{content}</p>
      </div>
    );
  }
  return (
    <div {...bem()}>
      {content.title && <p {...bem("title")}>{content.title}</p>}
      {content.rows.length > 0 && (
        <dl {...bem("rows")}>
          {content.rows.map((row) => (
            <div key={row.label} {...bem("row")}>
              <dt {...bem("label")}>
                {row.color && <span {...bem("swatch")} style={{ backgroundColor: row.color }} />}
                {row.label}
              </dt>
              <dd {...bem("value")}>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

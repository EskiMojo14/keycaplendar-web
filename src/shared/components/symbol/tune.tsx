import BEMHelper from "react-bem-helper";

import { MdSymbol, type MdSymbolProps } from ".";

const tuneBem = BEMHelper("tune-symbol");

export type TuneSymbolProps = Omit<MdSymbolProps, "children">;

/** The Rounded `tune` glyph, animated by the inherited `--tune-selection` progress. */
export function TuneSymbol({
  className,
  style,
  fill,
  canFill = false,
  weight,
  grade,
  opticalSize,
  size,
  flipRtl,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  role,
  ...props
}: TuneSymbolProps) {
  const labelled = Boolean(ariaLabel || ariaLabelledBy);

  return (
    <span
      {...props}
      {...tuneBem({ extra: className })}
      aria-hidden={!labelled}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      role={role ?? (labelled ? "img" : undefined)}
      data-flip-rtl={flipRtl || undefined}
      style={{
        "--icon-fill": typeof fill === "boolean" ? Number(fill) : undefined,
        "--icon-weight": weight,
        "--icon-grade": grade,
        "--icon-optical-size": opticalSize,
        "--icon-size": size,
        ...style,
      }}
    >
      {["top", "middle", "bottom"].map((row) =>
        ["start", "handle", "end"].map((part) => (
          <MdSymbol
            key={`${row}-${part}`}
            canFill={canFill}
            {...tuneBem({ element: "slider" })}
            data-row={row}
            data-part={part}
          >
            tune
          </MdSymbol>
        )),
      )}
    </span>
  );
}

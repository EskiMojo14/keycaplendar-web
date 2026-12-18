import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

export const symbolsUrl =
  "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200";

const symbolBem = BEMHelper("md-symbol");

export interface MdSymbolProps extends ComponentPropsWithRef<"span"> {
  children: string;
  flipRtl?: boolean;
  fill?: boolean;
  canFill?: boolean;
  weight?: number;
  grade?: number;
  opticalSize?: number;
  size?: number;
  /**
   * Declares that every name these dynamic children can take is registered in
   * vite/known-symbols.ts, which silences the build warning. Build-time only:
   * it is not rendered.
   */
  registered?: boolean;
}

/**
 * Literal children are extracted at build time. Register interpolated icon names
 * in vite/known-symbols.ts and pass `registered`.
 */
export function MdSymbol({
  children,
  fill,
  canFill = true,
  weight,
  grade,
  opticalSize,
  size,
  flipRtl,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  role,
  registered: _registered,
  ...props
}: MdSymbolProps) {
  const labelled = Boolean(ariaLabel || ariaLabelledBy);

  return (
    <span
      {...props}
      {...symbolBem({ extra: ["material-symbols-rounded", className ?? ""] })}
      aria-hidden={!labelled}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      role={role ?? (labelled ? "img" : undefined)}
      data-flip-rtl={flipRtl || undefined}
      data-can-fill={canFill ? undefined : "false"}
      style={{
        "--icon-fill": typeof fill === "boolean" ? Number(fill) : undefined,
        "--icon-weight": weight,
        "--icon-grade": grade,
        "--icon-optical-size": opticalSize,
        "--icon-size": size,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

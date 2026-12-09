import { useId, type ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

export interface CherriesSymbolProps extends Omit<
  ComponentPropsWithRef<"svg">,
  "children" | "fill"
> {
  off?: boolean;
  fill?: boolean;
  weight?: number;
  grade?: number;
  size?: number;
}

const cherriesBem = BEMHelper("cherries-symbol");

export function CherriesSymbol({
  off = false,
  fill,
  weight,
  grade,
  size,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-hidden": ariaHidden,
  role,
  ...props
}: CherriesSymbolProps) {
  const id = useId();
  const cutoutId = `${id}-cutout`;
  const upperRightId = `${id}-upper-right`;
  const labelled = Boolean(ariaLabel || ariaLabelledBy);

  return (
    <svg
      {...props}
      {...cherriesBem({ extra: className })}
      viewBox="0 0 24 24"
      aria-hidden={ariaHidden ?? !labelled}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      role={role ?? (labelled ? "img" : undefined)}
      style={{
        "--icon-fill": typeof fill === "boolean" ? Number(fill) : undefined,
        "--icon-grade": grade,
        "--icon-weight": weight,
        "--icon-size": size,
        ...style,
      }}
    >
      {off && (
        <defs>
          <clipPath id={upperRightId}>
            <path d="M0 0H24V24Z" />
          </clipPath>
          <mask id={cutoutId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="white" />
            <path
              {...cherriesBem("cutout")}
              d="M2.8 2.8L21.2 21.2"
              fill="none"
              stroke="black"
              strokeLinecap="round"
              clipPath={`url(#${upperRightId})`}
            />
          </mask>
        </defs>
      )}
      <g mask={off ? `url(#${cutoutId})` : undefined}>
        <g {...cherriesBem("fill")} fill="currentColor">
          <path d="M12.2 4.2C15.9 3.4 19.3 5.6 19 9.9C16.2 10.2 13.5 8.3 12.2 5.8Z" />
          <circle cx="7.5" cy="17" r="3" />
          <circle cx="16.5" cy="17" r="3" />
        </g>
        <g
          {...cherriesBem("outline")}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2.8C12 6.1 10.1 10.5 8.6 13.8M12 4.1C12.4 7.8 13.5 11 15 13.8" />
          <path d="M12.2 4.2C15.9 3.4 19.3 5.6 19 9.9C16.2 10.2 13.5 8.3 12.2 5.8Z" />
          <circle cx="7.5" cy="17" r="3" />
          <circle cx="16.5" cy="17" r="3" />
        </g>
      </g>
      {off && (
        <path
          {...cherriesBem("strike")}
          d="M2.8 2.8L21.2 21.2"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

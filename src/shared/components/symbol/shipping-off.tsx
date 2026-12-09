import { useId, type ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { MdSymbol } from ".";

export interface ShippingOffSymbolProps extends Omit<
  ComponentPropsWithRef<"svg">,
  "children" | "fill"
> {
  fill?: boolean;
  weight?: number;
  grade?: number;
  opticalSize?: number;
  size?: number;
}

const shippingOffBem = BEMHelper("shipping-off-symbol");

export function ShippingOffSymbol({
  fill,
  weight,
  grade,
  opticalSize,
  size,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-hidden": ariaHidden,
  role,
  ...props
}: ShippingOffSymbolProps) {
  const id = useId();
  const cutoutId = `${id}-cutout`;
  const upperRightId = `${id}-upper-right`;
  const labelled = Boolean(ariaLabel || ariaLabelledBy);

  return (
    <svg
      {...props}
      {...shippingOffBem({ extra: className })}
      viewBox="0 0 24 24"
      aria-hidden={ariaHidden ?? !labelled}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      role={role ?? (labelled ? "img" : undefined)}
      style={{
        "--icon-grade": grade,
        "--icon-weight": weight,
        "--icon-size": size,
        "--icon-optical-size": opticalSize,
        ...style,
      }}
    >
      <defs>
        <clipPath id={upperRightId}>
          <path d="M0 0H24V24Z" />
        </clipPath>
        <mask id={cutoutId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="white" />
          <path
            {...shippingOffBem("cutout")}
            d="M2.8 2.8L21.2 21.2"
            fill="none"
            stroke="black"
            strokeLinecap="round"
            clipPath={`url(#${upperRightId})`}
          />
        </mask>
      </defs>
      <foreignObject width="24" height="24" mask={`url(#${cutoutId})`}>
        <MdSymbol
          fill={fill}
          size={24}
          style={{ "--icon-optical-size": "var(--shipping-off-optical-size)" }}
        >
          local_shipping
        </MdSymbol>
      </foreignObject>
      <path
        {...shippingOffBem("strike")}
        d="M2.8 2.8L21.2 21.2"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

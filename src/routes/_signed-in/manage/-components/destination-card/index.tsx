import { polygonToPath, toSvgPathData, type RoundedPolygon } from "@kyralabs/m3e-shapes";
import { type RegisteredRouter, type ValidateLinkOptions } from "@tanstack/react-router";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Card, InternalLinkCardAction } from "#/shared/components/card";
import { MdSymbol } from "#/shared/components/symbol";

const destinationCardBem = BEMHelper("destination-card");

interface DestinationCardContent {
  icon: ReactNode;
  backdrop: RoundedPolygon;
  title: string;
  /** Only when the title doesn't already say where the card leads. */
  description?: string;
}

export type DestinationCardProps<
  TRouter extends RegisteredRouter = RegisteredRouter,
  TProps = unknown,
> = ValidateLinkOptions<TRouter, TProps> & DestinationCardContent;

export function DestinationCard<TRouter extends RegisteredRouter, TProps>(
  props: DestinationCardProps<TRouter, TProps>,
): React.ReactNode;
export function DestinationCard({
  icon,
  backdrop,
  title,
  description,
  ...linkProps
}: DestinationCardProps) {
  const backdropPath = toSvgPathData(polygonToPath(backdrop));

  return (
    <Card
      hasAction
      variant="outlined"
      {...destinationCardBem({ modifiers: { "no-description": !description } })}
    >
      <div {...destinationCardBem({ element: "icon" })} aria-hidden="true">
        <svg viewBox="0 0 1 1" focusable="false">
          <path d={backdropPath} />
        </svg>
        {icon}
      </div>
      <h3 {...destinationCardBem({ element: "title" })}>
        <InternalLinkCardAction {...linkProps}>{title}</InternalLinkCardAction>
      </h3>
      {description && <p {...destinationCardBem({ element: "description" })}>{description}</p>}
      <span {...destinationCardBem({ element: "arrow" })} aria-hidden="true">
        <MdSymbol flipRtl>arrow_forward</MdSymbol>
      </span>
    </Card>
  );
}

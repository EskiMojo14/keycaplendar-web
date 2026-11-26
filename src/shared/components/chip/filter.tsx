import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { MdSymbol } from "#/shared/components/symbol";
import { withTooltip } from "#/shared/components/tooltip";
import type { TooltipProps } from "#/shared/components/tooltip";

import { ChipButton, ChipLink } from "./primitives";
import type { NativeChipButtonProps, NativeChipLinkProps } from "./primitives";

const chipBem = BEMHelper("chip");

type FilterChipAdornment =
  | { trailingIcon?: ReactNode; onRemove?: never; removeLabel?: never }
  | { trailingIcon?: never; onRemove: () => void; removeLabel: string };

type FilterChipAppearance = FilterChipAdornment & {
  children: ReactNode;
  icon?: ReactNode;
  elevated?: boolean;
};

type FilterChipOptions = NativeChipButtonProps & FilterChipAppearance & { selected?: boolean };
export type FilterChipProps = FilterChipOptions & TooltipProps;

function FilterChipBase({ icon, selected, ...props }: FilterChipOptions) {
  const leadingIcon =
    icon && !selected ? icon : <MdSymbol {...chipBem({ element: "checkmark" })}>check</MdSymbol>;
  return <ChipButton {...props} variant="filter" selected={selected} icon={leadingIcon} />;
}

export const FilterChip = withTooltip(FilterChipBase);

type ExternalLinkFilterChipOptions = NativeChipLinkProps & FilterChipAppearance;
export type ExternalLinkFilterChipProps = ExternalLinkFilterChipOptions & TooltipProps;

function ExternalLinkFilterChipBase({ icon, ...props }: ExternalLinkFilterChipOptions) {
  const selected = props["aria-current"] === "page";
  const leadingIcon =
    icon && !selected ? icon : <MdSymbol {...chipBem({ element: "checkmark" })}>check</MdSymbol>;
  return <ChipLink {...props} variant="filter" selected={selected} icon={leadingIcon} />;
}

export const ExternalLinkFilterChip = withTooltip(ExternalLinkFilterChipBase);

// createLink flattens host unions; retain removal-label and tooltip contracts.
type InternalLinkFilterChipComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<
    typeof ExternalLinkFilterChip,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  > &
    FilterChipAdornment &
    TooltipProps,
) => ReactElement;

export const InternalLinkFilterChip: InternalLinkFilterChipComponent =
  createLink(ExternalLinkFilterChip);

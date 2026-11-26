import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";

import { withTooltip } from "#/shared/components/tooltip";
import type { TooltipProps } from "#/shared/components/tooltip";

import { ChipButton, ChipLink } from "./primitives";
import type { NativeChipButtonProps, NativeChipLinkProps } from "./primitives";

interface SuggestionChipAppearance {
  children: ReactNode;
  icon?: ReactNode;
  elevated?: boolean;
}

type SuggestionChipOptions = NativeChipButtonProps & SuggestionChipAppearance;
export type SuggestionChipProps = SuggestionChipOptions & TooltipProps;

function SuggestionChipBase(props: SuggestionChipOptions) {
  return <ChipButton {...props} variant="suggestion" />;
}

export const SuggestionChip = withTooltip(SuggestionChipBase);

type ExternalLinkSuggestionChipOptions = NativeChipLinkProps & SuggestionChipAppearance;
export type ExternalLinkSuggestionChipProps = ExternalLinkSuggestionChipOptions & TooltipProps;

function ExternalLinkSuggestionChipBase(props: ExternalLinkSuggestionChipOptions) {
  return <ChipLink {...props} variant="suggestion" />;
}

export const ExternalLinkSuggestionChip = withTooltip(ExternalLinkSuggestionChipBase);

// createLink flattens host unions; retain the tooltip contract.
type InternalLinkSuggestionChipComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<
    typeof ExternalLinkSuggestionChip,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  > &
    TooltipProps,
) => ReactElement;

export const InternalLinkSuggestionChip: InternalLinkSuggestionChipComponent = createLink(
  ExternalLinkSuggestionChip,
);

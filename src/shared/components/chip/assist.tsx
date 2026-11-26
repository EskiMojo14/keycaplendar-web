import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";

import { withTooltip } from "#/shared/components/tooltip";
import type { TooltipProps } from "#/shared/components/tooltip";

import { ChipButton, ChipLink } from "./primitives";
import type { NativeChipButtonProps, NativeChipLinkProps } from "./primitives";

interface AssistChipAppearance {
  children: ReactNode;
  icon?: ReactNode;
  elevated?: boolean;
}

type AssistChipOptions = NativeChipButtonProps & AssistChipAppearance;
export type AssistChipProps = AssistChipOptions & TooltipProps;

function AssistChipBase(props: AssistChipOptions) {
  return <ChipButton {...props} variant="assist" />;
}

export const AssistChip = withTooltip(AssistChipBase);

type ExternalLinkAssistChipOptions = NativeChipLinkProps & AssistChipAppearance;
export type ExternalLinkAssistChipProps = ExternalLinkAssistChipOptions & TooltipProps;

function ExternalLinkAssistChipBase(props: ExternalLinkAssistChipOptions) {
  return <ChipLink {...props} variant="assist" />;
}

export const ExternalLinkAssistChip = withTooltip(ExternalLinkAssistChipBase);

// createLink flattens host unions; retain the tooltip contract.
type InternalLinkAssistChipComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<
    typeof ExternalLinkAssistChip,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  > &
    TooltipProps,
) => ReactElement;

export const InternalLinkAssistChip: InternalLinkAssistChipComponent =
  createLink(ExternalLinkAssistChip);

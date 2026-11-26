import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";

import { withTooltip } from "#/shared/components/tooltip";
import type { TooltipProps } from "#/shared/components/tooltip";

import { ChipButton, ChipLink } from "./primitives";
import type { ChipRemoval, NativeChipButtonProps, NativeChipLinkProps } from "./primitives";

type InputChipAppearance = ChipRemoval & {
  children: ReactNode;
  icon?: ReactNode;
  avatar?: ReactNode;
};

type InputChipOptions = NativeChipButtonProps & InputChipAppearance & { selected?: boolean };
export type InputChipProps = InputChipOptions & TooltipProps;

function InputChipBase(props: InputChipOptions) {
  return <ChipButton {...props} variant="input" />;
}

export const InputChip = withTooltip(InputChipBase);

type ExternalLinkInputChipOptions = NativeChipLinkProps & InputChipAppearance;
export type ExternalLinkInputChipProps = ExternalLinkInputChipOptions & TooltipProps;

function ExternalLinkInputChipBase(props: ExternalLinkInputChipOptions) {
  const selected = props["aria-current"] === "page";
  return <ChipLink {...props} variant="input" selected={selected} />;
}

export const ExternalLinkInputChip = withTooltip(ExternalLinkInputChipBase);

// createLink flattens host unions; retain removal-label and tooltip contracts.
type InternalLinkInputChipComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<typeof ExternalLinkInputChip, TRouter, TFrom, TTo, TMaskFrom, TMaskTo> &
    ChipRemoval &
    TooltipProps,
) => ReactElement;

export const InternalLinkInputChip: InternalLinkInputChipComponent =
  createLink(ExternalLinkInputChip);

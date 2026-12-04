import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import type { MouseEvent, ReactElement, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { MdSymbol } from "#/shared/components/symbol";
import { withTooltip } from "#/shared/components/tooltip";
import type { TooltipProps } from "#/shared/components/tooltip";
import { useHapticFeedback, type TriggerHaptic } from "#/shared/lib/feedback/haptics";
import { useSoundEffect, type PlaySoundEffect } from "#/shared/lib/feedback/sounds";
import { isLinkNavigationClick } from "#/shared/lib/links";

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

function DropdownIndicator() {
  return (
    <span {...chipBem({ element: "dropdown-indicator" })}>
      <MdSymbol>arrow_drop_down</MdSymbol>
    </span>
  );
}

function FilterChipBase({ icon, selected, trailingIcon, ...props }: FilterChipOptions) {
  const leadingIcon =
    icon && !selected ? icon : <MdSymbol {...chipBem({ element: "checkmark" })}>check</MdSymbol>;
  const endIcon = trailingIcon ?? (props["aria-expanded"] !== undefined && <DropdownIndicator />);
  return (
    <ChipButton
      {...props}
      variant="filter"
      selected={selected}
      icon={leadingIcon}
      trailingIcon={endIcon}
    />
  );
}

export const FilterChip = withTooltip(FilterChipBase);

type ExternalLinkFilterChipOptions = NativeChipLinkProps & FilterChipAppearance;
export type ExternalLinkFilterChipProps = ExternalLinkFilterChipOptions & TooltipProps;

function FilterChipLink({ icon, trailingIcon, ...props }: ExternalLinkFilterChipOptions) {
  const selected = props["aria-current"] === "page";
  const leadingIcon =
    icon && !selected ? icon : <MdSymbol {...chipBem({ element: "checkmark" })}>check</MdSymbol>;
  const endIcon = trailingIcon ?? (props["aria-expanded"] !== undefined && <DropdownIndicator />);
  return (
    <ChipLink
      {...props}
      variant="filter"
      selected={selected}
      icon={leadingIcon}
      trailingIcon={endIcon}
    />
  );
}

function playNavigationFeedback(
  event: MouseEvent<HTMLAnchorElement>,
  playSoundEffect: PlaySoundEffect,
  triggerHaptic: TriggerHaptic,
) {
  if (event.defaultPrevented || !isLinkNavigationClick(event)) return;
  triggerHaptic("selection");
  playSoundEffect("navigate");
}

function ExternalLinkFilterChipBase({ onClick, ...props }: ExternalLinkFilterChipOptions) {
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const handleClick: ExternalLinkFilterChipOptions["onClick"] = (event) => {
    onClick?.(event);
    playNavigationFeedback(event, playSoundEffect, triggerHaptic);
  };
  return <FilterChipLink {...props} onClick={handleClick} />;
}

export const ExternalLinkFilterChip = withTooltip(ExternalLinkFilterChipBase);

const RouterLinkFilterChipHost = withTooltip(FilterChipLink);
const RouterLinkFilterChip = createLink(RouterLinkFilterChipHost);

// createLink flattens host unions; retain removal-label and tooltip contracts.
type InternalLinkFilterChipComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<
    typeof RouterLinkFilterChipHost,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  > &
    FilterChipAdornment &
    TooltipProps,
) => ReactElement;

export const InternalLinkFilterChip: InternalLinkFilterChipComponent = (props) => {
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const handleClick: ExternalLinkFilterChipOptions["onClick"] = (event) => {
    props.onClick?.(event);
    playNavigationFeedback(event, playSoundEffect, triggerHaptic);
  };
  return <RouterLinkFilterChip {...props} onClick={handleClick} />;
};

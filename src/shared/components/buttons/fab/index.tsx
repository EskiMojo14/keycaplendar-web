import type { RoundedPolygon } from "@kyralabs/m3e-shapes";
import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import type { ReactElement } from "react";
import BEMHelper from "react-bem-helper";

import { ExternalLinkIconButton, IconButton } from "#/shared/components/buttons/icon-button";
import type {
  ExternalLinkIconButtonProps,
  IconButtonName,
  IconButtonProps,
} from "#/shared/components/buttons/icon-button";
import type { TooltipProps } from "#/shared/components/tooltip";

const fabBem = BEMHelper("fab");

export type FabColor =
  | "primary-container"
  | "secondary-container"
  | "tertiary-container"
  | "primary"
  | "secondary"
  | "tertiary";
export type FabSize = "baseline" | "medium" | "large";

type FabHostProps<Props> = Props extends IconButtonProps | ExternalLinkIconButtonProps
  ? Omit<Props, "color" | "shape" | "size" | "width" | "selected" | "selectedShape">
  : never;

interface FabAppearance {
  color?: FabColor;
  size?: FabSize;
  shape?: RoundedPolygon;
}

export type FabProps = FabHostProps<IconButtonProps> & FabAppearance;
export type ExternalLinkFabProps = FabHostProps<ExternalLinkIconButtonProps> & FabAppearance;

export function Fab({
  className,
  color = "primary-container",
  shape,
  size = "baseline",
  ...props
}: FabProps) {
  return (
    <IconButton
      {...props}
      {...fabBem({
        modifiers: [`color-${color}`, `size-${size}`, ...(shape ? ["custom-shape"] : [])],
        extra: className,
      })}
      color="standard"
      shape={shape ?? "square"}
      size="medium"
    />
  );
}

export function ExternalLinkFab({
  className,
  color = "primary-container",
  shape,
  size = "baseline",
  ...props
}: ExternalLinkFabProps) {
  return (
    <ExternalLinkIconButton
      {...props}
      {...fabBem({
        modifiers: [`color-${color}`, `size-${size}`, ...(shape ? ["custom-shape"] : [])],
        extra: className,
      })}
      color="standard"
      shape={shape ?? "square"}
      size="medium"
    />
  );
}

type InternalLinkFabComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<typeof ExternalLinkFab, TRouter, TFrom, TTo, TMaskFrom, TMaskTo> &
    IconButtonName &
    TooltipProps,
) => ReactElement;

export const InternalLinkFab: InternalLinkFabComponent = createLink(ExternalLinkFab);

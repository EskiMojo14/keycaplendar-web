import type { RoundedPolygon } from "@kyralabs/m3e-shapes";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import type { IconButtonProps } from "#/shared/components/buttons/icon-button";

const fabBem = BEMHelper("fab");

export type FabColor =
  | "primary-container"
  | "secondary-container"
  | "tertiary-container"
  | "primary"
  | "secondary"
  | "tertiary";
export type FabSize = "baseline" | "medium" | "large";

type FabButtonProps<Props> = Props extends IconButtonProps
  ? Omit<Props, "color" | "shape" | "size" | "width" | "selected" | "selectedShape">
  : never;

export type FabProps = FabButtonProps<IconButtonProps> & {
  color?: FabColor;
  size?: FabSize;
  shape?: RoundedPolygon;
};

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

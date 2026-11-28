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
  ? Omit<Props, "color" | "shape" | "size" | "width" | "selected">
  : never;

export type FabProps = FabButtonProps<IconButtonProps> & {
  color?: FabColor;
  size?: FabSize;
};

export function Fab({
  className,
  color = "primary-container",
  size = "baseline",
  ...props
}: FabProps) {
  return (
    <IconButton
      {...props}
      {...fabBem({ modifiers: [`color-${color}`, `size-${size}`], extra: className })}
      color="standard"
      shape="square"
      size="medium"
    />
  );
}

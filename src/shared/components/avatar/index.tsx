import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

import type { ExtendedColor } from "#/shared/constants/colors";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";

const avatarBem = BEMHelper("avatar");
const nameSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export type AvatarSize = "extra-small" | "small" | "medium";

export interface AvatarProps extends Omit<ComponentPropsWithRef<"span">, "children" | "color"> {
  color?: ExtendedColor;
  name: string;
  size?: AvatarSize;
  src?: string;
}

interface AvatarContentProps {
  name: string;
  src?: string;
}

interface AvatarImageState {
  status: "loading" | "loaded" | "failed";
}

const initialImageState: AvatarImageState = { status: "loading" };

function AvatarContent({ name, src }: AvatarContentProps) {
  const [image, imageActions] = useLocalSlice({
    initialState: initialImageState,
    reducers: {
      loaded(state) {
        if (state.status === "loading") state.status = "loaded";
      },
      failed(state) {
        if (state.status === "loading") state.status = "failed";
      },
    },
  });
  const characters = nameSegmenter.segment(name.trim());
  const initial = characters[Symbol.iterator]().next().value?.segment.toUpperCase();

  return (
    <>
      {image.status !== "loaded" && initial}
      {src && image.status !== "failed" && (
        <img
          {...avatarBem({ element: "image" })}
          src={src}
          alt=""
          hidden={image.status !== "loaded"}
          ref={(element) => {
            // A cached image may finish before React hydrates its event handlers.
            if (element?.complete && image.status === "loading") {
              if (element.naturalWidth > 0) imageActions.loaded();
              else imageActions.failed();
            }
          }}
          onLoad={imageActions.loaded}
          onError={imageActions.failed}
        />
      )}
    </>
  );
}

// The fallback is text, but both states represent the same named image.
/* eslint-disable jsx-a11y/prefer-tag-over-role */
export function Avatar({
  name,
  color,
  size = "medium",
  src,
  className,
  style,
  ...props
}: AvatarProps) {
  // Avatar colours are decorative, so they follow the surrounding palette's hue.
  const foreground = `--md-extended-color-${color}-harmonized-styled-on-color-container`;
  const colorStyle = color
    ? {
        "--md-comp-avatar-container-color": `var(--md-extended-color-${color}-harmonized-styled-color-container)`,
        "--md-comp-avatar-label-text-color": `var(${foreground})`,
        "--md-comp-avatar-label-text-color-is-light": schemeLightnessValue(foreground),
      }
    : undefined;

  return (
    <span
      {...props}
      {...avatarBem({ modifiers: `size-${size}`, extra: className })}
      style={{ ...colorStyle, ...style }}
      role="img"
      aria-label={name}
    >
      <AvatarContent key={src} name={name} src={src} />
    </span>
  );
}
/* eslint-enable jsx-a11y/prefer-tag-over-role */

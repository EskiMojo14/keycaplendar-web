import type { ComponentPropsWithRef } from "react";
import bem from "react-bem-helper";

import { typeScale, type TypeToken } from "./constants";

export interface TextPulseProps extends ComponentPropsWithRef<"span"> {
  token: TypeToken;
  children: string;
  /** Pulse each grapheme once, then leave it at the token's fallback weight. */
  once?: boolean;
}

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

const textBem = bem("text-pulse");
export const TextPulse = ({
  className,
  children,
  token,
  style,
  once = false,
  ...props
}: TextPulseProps) => {
  return (
    <span
      {...textBem({ modifier: { once }, extra: className })}
      {...props}
      style={{
        ...style,
        font: `var(--md-sys-typescale-${token})`,
        letterSpacing: `var(--md-sys-typescale-${token}-letter-spacing)`,
        "--font-weight-start": typeScale[token].start,
        "--font-weight-end": typeScale[token].end,
        "--font-weight-fallback": typeScale[token].fallback,
      }}
    >
      <span {...textBem("content")}>{children}</span>
      <span {...textBem("pulses")} aria-hidden="true">
        {Array.from(segmenter.segment(children), ({ segment }, index) => (
          <span key={index} style={{ "--idx": index }}>
            {segment}
          </span>
        ))}
      </span>
    </span>
  );
};

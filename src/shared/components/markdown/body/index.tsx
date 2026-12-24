import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

const bodyBem = BEMHelper("markdown-body");

export type MarkdownBodyProps = ComponentPropsWithRef<"div">;

/** Typography for the elements rendered Markdown produces, whatever rendered it. */
export function MarkdownBody({ className, ...props }: MarkdownBodyProps) {
  return <div {...props} {...bodyBem({ extra: className })} />;
}

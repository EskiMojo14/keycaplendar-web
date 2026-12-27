import { useEffect, useMemo, useRef } from "react";
import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { mergeRefs } from "#/shared/lib/merge-refs";

const bodyBem = BEMHelper("markdown-body");

export type MarkdownBodyProps = Omit<ComponentPropsWithRef<"div">, "tabIndex">;

/** Safari doesn't let keyboard users focus scrollers by default, so they couldn't scroll them. */
function synchronizeFocusability(scroller: HTMLElement) {
  if (scroller.scrollWidth > scroller.clientWidth) scroller.tabIndex = 0;
  else scroller.removeAttribute("tabindex");
}

/** Typography for the elements rendered Markdown produces, whatever rendered it. */
export function MarkdownBody({ className, ref, ...props }: MarkdownBodyProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMemo(() => mergeRefs(bodyRef, ref), [ref]);

  // Runs after every render, because new content can add code blocks or change what overflows.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return undefined;
    const scrollers = [body, ...body.querySelectorAll("pre")];
    const synchronize = () => {
      for (const scroller of scrollers) synchronizeFocusability(scroller);
    };
    synchronize();
    const observer = new ResizeObserver(synchronize);
    for (const scroller of scrollers) observer.observe(scroller);
    return () => observer.disconnect();
  });

  return <div {...props} ref={mergedRef} {...bodyBem({ extra: className })} />;
}

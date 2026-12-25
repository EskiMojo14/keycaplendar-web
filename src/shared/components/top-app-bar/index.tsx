import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { mergeRefs } from "#/shared/lib/merge-refs";

const topAppBarBem = BEMHelper("top-app-bar");

export interface TopAppBarProps extends Omit<
  ComponentPropsWithRef<"header">,
  "children" | "title"
> {
  title?: ReactNode;
  subtitle?: ReactNode;
  navigation?: ReactNode;
  search?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}

export function TopAppBar({
  title,
  subtitle,
  navigation,
  search,
  actions,
  tabs,
  headingLevel = 1,
  className,
  ref,
  ...props
}: TopAppBarProps) {
  const Heading = `h${headingLevel}` as const;
  const barRef = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const mergedRef = useMemo(() => mergeRefs(barRef, ref), [ref]);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;

    let scrollElement: HTMLElement | null = null;
    let scrollTarget: HTMLElement | Window = window;
    const updateScrolled = () => {
      setScrolled((scrollElement ? scrollElement.scrollTop : window.scrollY) > 0);
    };
    const updateScrollTarget = () => {
      let parent = bar.parentElement;
      while (parent && parent !== document.body && parent !== document.documentElement) {
        const { overflowY } = getComputedStyle(parent);
        if (overflowY !== "visible" && overflowY !== "clip") break;
        parent = parent.parentElement;
      }

      scrollElement =
        parent === document.body || parent === document.documentElement ? null : parent;
      const nextTarget = scrollElement ?? window;
      if (nextTarget !== scrollTarget) {
        scrollTarget.removeEventListener("scroll", updateScrolled);
        scrollTarget = nextTarget;
      }
      scrollTarget.addEventListener("scroll", updateScrolled, { passive: true });
      updateScrolled();
    };
    updateScrollTarget();
    window.addEventListener("resize", updateScrollTarget);

    return () => {
      scrollTarget.removeEventListener("scroll", updateScrolled);
      window.removeEventListener("resize", updateScrollTarget);
    };
  }, []);

  return (
    <header
      {...props}
      {...topAppBarBem({ extra: className })}
      ref={mergedRef}
      data-scrolled={scrolled || undefined}
    >
      <div
        {...topAppBarBem({
          element: "row",
          modifiers: search != null && title == null ? "search" : undefined,
        })}
      >
        {navigation != null && <div {...topAppBarBem({ element: "navigation" })}>{navigation}</div>}
        {title != null && (
          <div {...topAppBarBem({ element: "headline" })}>
            <Heading {...topAppBarBem({ element: "title" })}>{title}</Heading>
            {subtitle != null && <div {...topAppBarBem({ element: "subtitle" })}>{subtitle}</div>}
          </div>
        )}
        {search != null && <div {...topAppBarBem({ element: "search" })}>{search}</div>}
        {actions != null && <div {...topAppBarBem({ element: "actions" })}>{actions}</div>}
      </div>
      {tabs != null && <div {...topAppBarBem({ element: "tabs" })}>{tabs}</div>}
    </header>
  );
}

import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

const badgeBem = BEMHelper("badge");
const badgedBoxBem = BEMHelper("badged-box");
const maxCount = 999;

export interface BadgeProps {
  children?: string | number;
  className?: string;
}

export function Badge({ children, className }: BadgeProps) {
  let content: ReactNode = children;
  if (typeof children === "number") {
    if (!Number.isSafeInteger(children) || children < 0) {
      throw new RangeError("Badge counts must be non-negative safe integers");
    }

    const count = children > maxCount ? `${maxCount}+` : children;
    content = <bdi dir="ltr">{count}</bdi>;
  }

  return (
    <span
      {...badgeBem({ modifiers: children === undefined ? "dot" : undefined, extra: className })}
      aria-hidden="true"
    >
      {content}
    </span>
  );
}

export interface BadgedBoxProps {
  children: ReactNode;
  badge?: ReactNode;
  className?: string;
}

export function BadgedBox({ children, badge, className }: BadgedBoxProps) {
  return (
    <span {...badgedBoxBem({ extra: className })}>
      {children}
      {badge}
    </span>
  );
}

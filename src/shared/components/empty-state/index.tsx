import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

const emptyStateBem = BEMHelper("empty-state");

export interface EmptyStateProps extends Omit<ComponentPropsWithRef<"div">, "children" | "title"> {
  icon: ReactNode;
  title: ReactNode;
  supporting?: ReactNode;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}

export function EmptyState({
  icon,
  title,
  supporting,
  action,
  headingLevel = 2,
  className,
  ...props
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;

  return (
    <div {...props} {...emptyStateBem({ extra: className })}>
      <div {...emptyStateBem({ element: "header" })}>
        <div {...emptyStateBem({ element: "icon" })} aria-hidden="true">
          {icon}
        </div>
        <Heading {...emptyStateBem({ element: "title" })}>{title}</Heading>
      </div>
      {(supporting != null || action != null) && (
        <div {...emptyStateBem({ element: "body" })}>
          {supporting != null && (
            <div {...emptyStateBem({ element: "supporting" })}>{supporting}</div>
          )}
          {action != null && <div {...emptyStateBem({ element: "action" })}>{action}</div>}
        </div>
      )}
    </div>
  );
}

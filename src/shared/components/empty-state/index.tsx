import { polygonToPath, toSvgPathData, type RoundedPolygon } from "@kyralabs/m3e-shapes";
import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

const emptyStateBem = BEMHelper("empty-state");

export type EmptyStateBackdropColor =
  | "primary"
  | "secondary"
  | "tertiary"
  | "error"
  | "error-container"
  | `${"primary" | "secondary" | "tertiary"}-${"container" | "fixed" | "fixed-dim"}`;

export interface EmptyStateProps extends Omit<ComponentPropsWithRef<"div">, "children" | "title"> {
  icon: ReactNode;
  backdrop?: RoundedPolygon;
  backdropColor?: EmptyStateBackdropColor;
  title: ReactNode;
  supporting?: ReactNode;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}

export function EmptyState({
  icon,
  backdrop,
  backdropColor = "secondary-container",
  title,
  supporting,
  action,
  headingLevel = 2,
  className,
  ...props
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  const iconElement = (
    <div {...emptyStateBem({ element: "icon" })} aria-hidden="true">
      {icon}
    </div>
  );
  const backdropPath = backdrop ? toSvgPathData(polygonToPath(backdrop)) : undefined;
  const foregroundColor = backdropColor.replace("-fixed-dim", "-fixed");

  return (
    <div
      {...props}
      {...emptyStateBem({ modifiers: backdrop ? ["with-backdrop"] : [], extra: className })}
    >
      <div {...emptyStateBem({ element: "header" })}>
        {backdrop ? (
          <div
            {...emptyStateBem({ element: "illustration" })}
            style={{
              "--md-comp-empty-state-backdrop-color": `var(--md-sys-color-${backdropColor})`,
              "--md-comp-empty-state-backdrop-icon-color": `var(--md-sys-color-on-${foregroundColor})`,
            }}
          >
            <svg
              {...emptyStateBem({ element: "backdrop" })}
              viewBox="0 0 1 1"
              aria-hidden="true"
              focusable="false"
            >
              <path d={backdropPath} />
            </svg>
            {iconElement}
          </div>
        ) : (
          iconElement
        )}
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

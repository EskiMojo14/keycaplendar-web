import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

const listBem = BEMHelper("list");
const itemBem = BEMHelper("list-item");
const descriptionBem = BEMHelper("description-list");

export interface DescriptionListProps extends ComponentPropsWithRef<"dl"> {
  variant?: "standard" | "segmented";
}

export function DescriptionList({
  variant = "segmented",
  className,
  ...props
}: DescriptionListProps) {
  return (
    <dl
      {...props}
      {...listBem({ modifiers: variant, extra: descriptionBem({ extra: className }).className })}
    />
  );
}

export interface DescriptionListItemProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  term: ReactNode;
  leading?: ReactNode;
  children: ReactNode;
}

export function DescriptionListItem({
  term,
  leading,
  children,
  className,
  ...props
}: DescriptionListItemProps) {
  return (
    <div {...props} {...itemBem({ extra: className })}>
      <dt {...descriptionBem("term")}>
        {leading && <span {...itemBem("leading")}>{leading}</span>}
        <span {...itemBem({ element: "headline", extra: descriptionBem("label").className })}>
          {term}
        </span>
      </dt>
      <dd {...itemBem({ element: "trailing", extra: descriptionBem("value").className })}>
        {children}
      </dd>
    </div>
  );
}

import type { ComponentPropsWithoutRef } from "react";
import BEMHelper from "react-bem-helper";

const willEmphasizeBem = BEMHelper("will-emphasize");

export function WillEmphasize({ children, className, ...props }: ComponentPropsWithoutRef<"span">) {
  const labelText =
    typeof children === "string" || typeof children === "number" ? String(children) : undefined;

  return (
    <span {...props} {...willEmphasizeBem({ extra: className ?? "" })}>
      <span
        {...willEmphasizeBem({ element: "measure" })}
        aria-hidden="true"
        data-label={labelText}
      />
      <span {...willEmphasizeBem({ element: "text" })}>{children}</span>
    </span>
  );
}

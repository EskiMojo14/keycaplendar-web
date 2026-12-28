import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Pane } from "#/shared/components/pane/pane";

const bem = BEMHelper("reading-pane");

/** A scrolling pane only as wide as its text, for pages to read rather than browse. */
export function ReadingPane({ children }: { children: ReactNode }) {
  return (
    <Pane {...bem()}>
      <div {...bem({ element: "content" })}>{children}</div>
    </Pane>
  );
}

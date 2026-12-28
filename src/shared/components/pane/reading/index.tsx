import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { paneScrollId } from "#/shared/components/pane";
import { PaneFooter } from "#/shared/components/pane/footer";

const bem = BEMHelper("reading-pane");

/** A scrolling pane only as wide as its text, for pages to read rather than browse. */
export function ReadingPane({ children }: { children: ReactNode }) {
  return (
    <div {...bem({ extra: "pane" })} data-scroll-restoration-id={paneScrollId}>
      <div {...bem({ element: "content" })}>{children}</div>
      <PaneFooter />
    </div>
  );
}

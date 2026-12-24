import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { paneScrollId } from "#/shared/components/pane";
import { PaneFooter } from "#/shared/components/pane/footer";

const bem = BEMHelper("updates-pane");

/** The scrolling pane that holds the list of posts, or one post. */
export function UpdatesPane({ children }: { children: ReactNode }) {
  return (
    <div {...bem({ extra: "pane" })} data-scroll-restoration-id={paneScrollId}>
      <div {...bem({ element: "content" })}>{children}</div>
      <PaneFooter />
    </div>
  );
}

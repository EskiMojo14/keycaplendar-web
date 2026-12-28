import { useContext } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Footer } from "#/shared/components/footer";
import { paneScrollId } from "#/shared/components/pane";

import { PaneExpectedContext } from "./context";

const bem = BEMHelper("pane");

export interface PaneProps {
  className?: string;
  children: ReactNode;
}

/**
 * A page's scrolling pane. The site footer scrolls with the content without being part of it, so
 * the pane holds both the page's main region and the footer. Its route must set
 * `staticData.pane`, or the layout adds its own of each.
 */
export function Pane({ className, children }: PaneProps) {
  return (
    <div {...bem({ extra: className })} data-scroll-restoration-id={paneScrollId}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Lets the keyboard scroll the pane. */}
      <main {...bem("main")} tabIndex={0}>
        <PaneExpectedContext value={false}>{children}</PaneExpectedContext>
      </main>
      <Footer {...bem("footer")} />
    </div>
  );
}

/** Gives an error or loading page that replaces a page's pane one of its own. */
export function PaneFallback({ children }: { children: ReactNode }) {
  return useContext(PaneExpectedContext) ? <Pane>{children}</Pane> : children;
}

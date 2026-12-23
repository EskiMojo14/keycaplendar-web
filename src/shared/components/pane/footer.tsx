import { Footer } from "#/shared/components/footer";

/**
 * The site footer at the end of a pane's content. From 905px a pane scrolls on its own, so the
 * footer scrolls into view after the content instead of taking space below the pane; the
 * layout's own footer is hidden there. Below 905px this one is hidden instead.
 */
export function PaneFooter() {
  return <Footer className="pane__footer" />;
}

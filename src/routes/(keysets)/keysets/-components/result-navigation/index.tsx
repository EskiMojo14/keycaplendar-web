import BEMHelper from "react-bem-helper";

import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { InternalLinkButton } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import { useKeysetPalette } from "#/shared/lib/keysets/use-keyset-palette";

import * as copy from "./copy";
import { resultLinkOptions, type ResultLink } from "./link-options";

const bem = BEMHelper("result-navigation");

export interface ResultNavigationProps {
  previous?: ResultLink;
  next?: ResultLink;
}

/** Links to the keysets either side of this one in the results it was opened from. */
export function ResultNavigation({ previous, next }: ResultNavigationProps) {
  if (!previous && !next) return null;
  return (
    <nav {...bem()} aria-label={copy.label}>
      {previous && <NeighbourLink link={previous} />}
      {next && <NeighbourLink link={next} />}
    </nav>
  );
}

interface NeighbourLinkProps {
  link: ResultLink;
}

function NeighbourLink({ link }: NeighbourLinkProps) {
  const isNext = link.direction === "next";
  const { keyset } = link.entry;
  const name = keysetNameCopy.name(keyset);
  const palette = useKeysetPalette(keyset);
  return (
    <>
      {palette && <link rel="stylesheet" href={palette.href} />}
      <InternalLinkButton
        data-palette={palette?.selector}
        color="tonal"
        size="large"
        icon={<MdSymbol flipRtl>{isNext ? "arrow_forward" : "arrow_back"}</MdSymbol>}
        aria-label={isNext ? copy.next(name) : copy.previous(name)}
        {...bem("link", link.direction)}
        {...resultLinkOptions(link)}
      >
        {name}
      </InternalLinkButton>
    </>
  );
}

import { MdSymbol, type MdSymbolProps } from "#/shared/components/symbol";
import type { CollectionIcon } from "#/shared/lib/keysets/collections";

export interface CollectionSymbolProps extends Omit<
  MdSymbolProps,
  "canFill" | "children" | "registered"
> {
  icon: CollectionIcon;
}

/** A collection's chosen icon. The gift has no filled variant, so it thickens when selected. */
export function CollectionSymbol({ icon, ...props }: CollectionSymbolProps) {
  return (
    <MdSymbol {...props} registered canFill={icon !== "redeem"}>
      {icon}
    </MdSymbol>
  );
}

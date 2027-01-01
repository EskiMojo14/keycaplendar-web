import { materialShape } from "@kyralabs/m3e-shapes";

import { DataList, type DataListActions } from "#/routes/_signed-in/manage/data/-components/list";
import * as copy from "#/routes/_signed-in/manage/data/regions/-copy";
import type { Region } from "#/routes/_signed-in/manage/data/regions/-query";
import { MdSymbol } from "#/shared/components/symbol";

const backdrop = materialShape("Sunny");

interface RegionListProps extends DataListActions {
  regions: ReadonlyArray<Region>;
}

export function RegionList({ regions, ...actions }: RegionListProps) {
  return (
    <DataList
      {...actions}
      icon={<MdSymbol>public</MdSymbol>}
      backdrop={backdrop}
      emptyTitle={copy.emptyTitle}
      emptyAction={copy.emptyAction}
      items={regions.map((region) => ({
        name: region.name,
        supporting: copy.listingCount(region.listing_count),
        canDelete: region.listing_count === 0,
      }))}
    />
  );
}

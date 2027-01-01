import { materialShape } from "@kyralabs/m3e-shapes";

import { DataList, type DataListActions } from "#/routes/_signed-in/manage/data/-components/list";
import * as copy from "#/routes/_signed-in/manage/data/vendors/-copy";
import type { Vendor } from "#/routes/_signed-in/manage/data/vendors/-query";
import { MdSymbol } from "#/shared/components/symbol";
import { countryCodeToFlag } from "#/utils";

const backdrop = materialShape("Flower");

interface VendorListProps extends DataListActions {
  vendors: ReadonlyArray<Vendor>;
}

export function VendorList({ vendors, ...actions }: VendorListProps) {
  return (
    <DataList
      {...actions}
      icon={<MdSymbol>storefront</MdSymbol>}
      backdrop={backdrop}
      emptyTitle={copy.emptyTitle}
      emptyAction={copy.emptyAction}
      items={vendors.map((vendor) => ({
        name: vendor.name,
        supporting: [
          vendor.country && countryCodeToFlag(vendor.country),
          copy.listingCount(vendor.listings[0]?.count ?? 0),
        ]
          .filter(Boolean)
          .join(" "),
        canDelete: true,
      }))}
    />
  );
}

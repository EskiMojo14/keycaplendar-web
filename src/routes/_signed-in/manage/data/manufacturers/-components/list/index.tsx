import { materialShape } from "@kyralabs/m3e-shapes";

import { DataList, type DataListActions } from "#/routes/_signed-in/manage/data/-components/list";
import * as copy from "#/routes/_signed-in/manage/data/manufacturers/-copy";
import type { Manufacturer } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { MdSymbol } from "#/shared/components/symbol";
import { countryCodeToFlag } from "#/utils";

const backdrop = materialShape("Cookie6Sided");

interface ManufacturerListProps extends DataListActions {
  manufacturers: ReadonlyArray<Manufacturer>;
}

export function ManufacturerList({ manufacturers, ...actions }: ManufacturerListProps) {
  return (
    <DataList
      {...actions}
      icon={<MdSymbol>factory</MdSymbol>}
      backdrop={backdrop}
      emptyTitle={copy.emptyTitle}
      emptyAction={copy.emptyAction}
      items={manufacturers.map((manufacturer) => ({
        name: manufacturer.name,
        supporting: [
          manufacturer.country && countryCodeToFlag(manufacturer.country),
          copy.usage(manufacturer.keyset_count, manufacturer.profile_count),
        ]
          .filter(Boolean)
          .join(" "),
        canDelete: manufacturer.keyset_count === 0 && manufacturer.profile_count === 0,
      }))}
    />
  );
}

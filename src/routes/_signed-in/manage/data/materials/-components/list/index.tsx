import { materialShape } from "@kyralabs/m3e-shapes";

import { DataList, type DataListActions } from "#/routes/_signed-in/manage/data/-components/list";
import * as copy from "#/routes/_signed-in/manage/data/materials/-copy";
import type { Material } from "#/routes/_signed-in/manage/data/materials/-query";
import { MdSymbol } from "#/shared/components/symbol";

const backdrop = materialShape("Clover4Leaf");

interface MaterialListProps extends DataListActions {
  materials: ReadonlyArray<Material>;
}

export function MaterialList({ materials, ...actions }: MaterialListProps) {
  return (
    <DataList
      {...actions}
      icon={<MdSymbol>texture</MdSymbol>}
      backdrop={backdrop}
      emptyTitle={copy.emptyTitle}
      emptyAction={copy.emptyAction}
      items={materials.map((material) => ({
        name: material.name,
        supporting: copy.usage(material.keyset_count, material.profile_count),
        canDelete: material.keyset_count === 0 && material.profile_count === 0,
      }))}
    />
  );
}

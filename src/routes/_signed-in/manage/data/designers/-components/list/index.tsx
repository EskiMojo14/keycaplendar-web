import { materialShape } from "@kyralabs/m3e-shapes";

import { DataList, type DataListActions } from "#/routes/_signed-in/manage/data/-components/list";
import * as copy from "#/routes/_signed-in/manage/data/designers/-copy";
import type { Designer } from "#/routes/_signed-in/manage/data/designers/-query";
import { MdSymbol } from "#/shared/components/symbol";

const backdrop = materialShape("Puffy");

interface DesignerListProps extends DataListActions {
  designers: ReadonlyArray<Designer>;
}

export function DesignerList({ designers, ...actions }: DesignerListProps) {
  return (
    <DataList
      {...actions}
      icon={<MdSymbol>person</MdSymbol>}
      backdrop={backdrop}
      emptyTitle={copy.emptyTitle}
      emptyAction={copy.emptyAction}
      items={designers.map((designer) => ({
        name: designer.username,
        supporting: copy.keysetCount(designer.keyset_count),
        canDelete: designer.can_delete,
      }))}
    />
  );
}

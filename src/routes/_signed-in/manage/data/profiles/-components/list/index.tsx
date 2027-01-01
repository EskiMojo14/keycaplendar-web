import { materialShape } from "@kyralabs/m3e-shapes";

import { DataList, type DataListActions } from "#/routes/_signed-in/manage/data/-components/list";
import * as copy from "#/routes/_signed-in/manage/data/profiles/-copy";
import type { Profile } from "#/routes/_signed-in/manage/data/profiles/-query";
import { MdSymbol } from "#/shared/components/symbol";

const backdrop = materialShape("Gem");

interface ProfileListProps extends DataListActions {
  profiles: ReadonlyArray<Profile>;
}

export function ProfileList({ profiles, ...actions }: ProfileListProps) {
  return (
    <DataList
      {...actions}
      icon={<MdSymbol>keyboard_keys</MdSymbol>}
      backdrop={backdrop}
      emptyTitle={copy.emptyTitle}
      emptyAction={copy.emptyAction}
      items={profiles.map((profile) => ({
        name: profile.name,
        supporting: copy.keysetCount(profile.keyset_count),
        canDelete: profile.keyset_count === 0,
      }))}
    />
  );
}

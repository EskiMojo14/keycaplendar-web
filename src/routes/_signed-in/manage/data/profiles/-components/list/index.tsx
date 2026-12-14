import { materialShape } from "@kyralabs/m3e-shapes";
import bem from "react-bem-helper";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/profiles/-copy";
import type { Profile } from "#/routes/_signed-in/manage/data/profiles/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("data-management-list");
const backdrop = materialShape("Gem");

interface ProfileListProps {
  profiles: ReadonlyArray<Profile>;
  onCreate: () => void;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function ProfileList({ profiles, onCreate, onEdit, onDelete }: ProfileListProps) {
  if (!profiles.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>keyboard_keys</MdSymbol>}
        title={copy.emptyTitle}
        supporting={copy.emptyDescription}
        action={
          <Button color="outlined" onClick={onCreate}>
            {copy.emptyAction}
          </Button>
        }
      />
    );
  }
  return (
    <List {...listBem()}>
      {profiles.map((profile) => (
        <ListItem
          key={profile.name}
          supporting={copy.list.count(profile.keyset_count)}
          leading={<MdSymbol>keyboard_keys</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={dataCopy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editProfile(profile.name)}
                onClick={() => onEdit(profile.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={dataCopy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteProfile.label(profile.name)}
                disabled={profile.keyset_count > 0}
                onClick={() => onDelete(profile.name)}
              />
            </>
          }
        >
          {profile.name}
        </ListItem>
      ))}
    </List>
  );
}

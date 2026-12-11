import bem from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/profiles/-copy";
import type { Profile } from "#/routes/_signed-in/manage/profiles/-query";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("profile-list");

interface ProfileListProps {
  profiles: ReadonlyArray<Profile>;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function ProfileList({ profiles, onEdit, onDelete }: ProfileListProps) {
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
                tooltip={copy.editProfile(profile.name)}
                tooltipAsLabel
                onClick={() => onEdit(profile.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={copy.deleteProfile.label(profile.name)}
                tooltipAsLabel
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

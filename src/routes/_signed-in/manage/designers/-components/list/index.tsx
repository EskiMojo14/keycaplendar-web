import bem from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/designers/-copy";
import type { Designer } from "#/routes/_signed-in/manage/designers/-query";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("designer-list");

interface DesignerListProps {
  designers: ReadonlyArray<Designer>;
  onEdit: (username: string) => void;
  onDelete: (username: string) => void;
}

export function DesignerList({ designers, onEdit, onDelete }: DesignerListProps) {
  return (
    <List {...listBem()}>
      {designers.map((designer) => (
        <ListItem
          key={designer.username}
          supporting={copy.keysetCount(designer.keyset_count)}
          leading={<MdSymbol>person</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={copy.editLabel(designer.username)}
                tooltipAsLabel
                onClick={() => onEdit(designer.username)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="designer-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={copy.deleteLabel(designer.username)}
                tooltipAsLabel
                disabled={!designer.can_delete}
                onClick={() => onDelete(designer.username)}
              />
            </>
          }
        >
          {designer.username}
        </ListItem>
      ))}
    </List>
  );
}

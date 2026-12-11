import bem from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/materials/-copy";
import type { Material } from "#/routes/_signed-in/manage/materials/-query";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("material-list");

interface MaterialListProps {
  materials: ReadonlyArray<Material>;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function MaterialList({ materials, onEdit, onDelete }: MaterialListProps) {
  return (
    <List {...listBem()}>
      {materials.map((material) => (
        <ListItem
          key={material.name}
          supporting={copy.keysetCount(material.keyset_count)}
          leading={<MdSymbol>texture</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={copy.editLabel(material.name)}
                tooltipAsLabel
                onClick={() => onEdit(material.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="material-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={copy.deleteLabel(material.name)}
                tooltipAsLabel
                disabled={material.keyset_count > 0}
                onClick={() => onDelete(material.name)}
              />
            </>
          }
        >
          {material.name}
        </ListItem>
      ))}
    </List>
  );
}

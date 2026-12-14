import { materialShape } from "@kyralabs/m3e-shapes";
import bem from "react-bem-helper";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/materials/-copy";
import type { Material } from "#/routes/_signed-in/manage/data/materials/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("data-management-list");
const backdrop = materialShape("Clover4Leaf");

interface MaterialListProps {
  materials: ReadonlyArray<Material>;
  onCreate: () => void;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function MaterialList({ materials, onCreate, onEdit, onDelete }: MaterialListProps) {
  if (!materials.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>texture</MdSymbol>}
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
      {materials.map((material) => (
        <ListItem
          key={material.name}
          supporting={copy.usage(material.keyset_count, material.profile_count)}
          leading={<MdSymbol>texture</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={dataCopy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editLabel(material.name)}
                onClick={() => onEdit(material.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={dataCopy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteLabel(material.name)}
                disabled={material.keyset_count > 0 || material.profile_count > 0}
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

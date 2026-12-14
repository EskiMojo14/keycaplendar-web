import { materialShape } from "@kyralabs/m3e-shapes";
import bem from "react-bem-helper";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/designers/-copy";
import type { Designer } from "#/routes/_signed-in/manage/data/designers/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("data-management-list");
const backdrop = materialShape("Puffy");

interface DesignerListProps {
  designers: ReadonlyArray<Designer>;
  onCreate: () => void;
  onEdit: (username: string) => void;
  onDelete: (username: string) => void;
}

export function DesignerList({ designers, onCreate, onEdit, onDelete }: DesignerListProps) {
  if (!designers.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>person</MdSymbol>}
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
                tooltip={dataCopy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editLabel(designer.username)}
                onClick={() => onEdit(designer.username)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={dataCopy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteLabel(designer.username)}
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

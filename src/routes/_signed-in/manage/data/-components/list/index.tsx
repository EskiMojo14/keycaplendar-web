import type { ReactNode } from "react";
import bem from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/data/-copy";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState, type EmptyStateProps } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("data-management-list");

export interface DataListActions {
  onCreate: () => void;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

interface DataListItem {
  name: string;
  supporting: string;
  canDelete: boolean;
}

interface DataListProps extends DataListActions {
  items: ReadonlyArray<DataListItem>;
  icon: ReactNode;
  backdrop: EmptyStateProps["backdrop"];
  emptyTitle: string;
  emptyAction: string;
}

/** Named items, each with Edit and Delete buttons, or an invitation to create the first. */
export function DataList({
  items,
  icon,
  backdrop,
  emptyTitle,
  emptyAction,
  onCreate,
  onEdit,
  onDelete,
}: DataListProps) {
  if (!items.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={icon}
        title={emptyTitle}
        action={
          <Button color="outlined" onClick={onCreate}>
            {emptyAction}
          </Button>
        }
      />
    );
  }
  return (
    <List {...listBem()}>
      {items.map(({ name, supporting, canDelete }) => (
        <ListItem
          key={name}
          supporting={supporting}
          leading={icon}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={copy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editLabel(name)}
                onClick={() => onEdit(name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={copy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteLabel(name)}
                disabled={!canDelete}
                onClick={() => onDelete(name)}
              />
            </>
          }
        >
          {name}
        </ListItem>
      ))}
    </List>
  );
}

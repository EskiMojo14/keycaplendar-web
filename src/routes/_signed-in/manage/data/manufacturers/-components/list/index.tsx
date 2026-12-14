import { materialShape } from "@kyralabs/m3e-shapes";
import bem from "react-bem-helper";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/manufacturers/-copy";
import type { Manufacturer } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { countryCodeToFlag } from "#/utils";

const listBem = bem("data-management-list");
const backdrop = materialShape("Cookie6Sided");

interface ManufacturerListProps {
  manufacturers: ReadonlyArray<Manufacturer>;
  onCreate: () => void;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function ManufacturerList({
  manufacturers,
  onCreate,
  onEdit,
  onDelete,
}: ManufacturerListProps) {
  if (!manufacturers.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>factory</MdSymbol>}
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
      {manufacturers.map((manufacturer) => (
        <ListItem
          key={manufacturer.name}
          supporting={[
            manufacturer.country && countryCodeToFlag(manufacturer.country),
            copy.usage(manufacturer.keyset_count, manufacturer.profile_count),
          ]
            .filter(Boolean)
            .join(" ")}
          leading={<MdSymbol>factory</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={dataCopy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editLabel(manufacturer.name)}
                onClick={() => onEdit(manufacturer.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={dataCopy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteLabel(manufacturer.name)}
                disabled={manufacturer.keyset_count > 0 || manufacturer.profile_count > 0}
                onClick={() => onDelete(manufacturer.name)}
              />
            </>
          }
        >
          {manufacturer.name}
        </ListItem>
      ))}
    </List>
  );
}

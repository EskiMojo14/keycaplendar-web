import { materialShape } from "@kyralabs/m3e-shapes";
import bem from "react-bem-helper";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/regions/-copy";
import type { Region } from "#/routes/_signed-in/manage/data/regions/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = bem("data-management-list");
const backdrop = materialShape("Sunny");

interface RegionListProps {
  regions: ReadonlyArray<Region>;
  onCreate: () => void;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function RegionList({ regions, onCreate, onEdit, onDelete }: RegionListProps) {
  if (!regions.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>public</MdSymbol>}
        title={copy.emptyTitle}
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
      {regions.map((region) => (
        <ListItem
          key={region.name}
          supporting={copy.listingCount(region.listing_count)}
          leading={<MdSymbol>public</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={dataCopy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editLabel(region.name)}
                onClick={() => onEdit(region.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={dataCopy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteLabel(region.name)}
                disabled={region.listing_count > 0}
                onClick={() => onDelete(region.name)}
              />
            </>
          }
        >
          {region.name}
        </ListItem>
      ))}
    </List>
  );
}

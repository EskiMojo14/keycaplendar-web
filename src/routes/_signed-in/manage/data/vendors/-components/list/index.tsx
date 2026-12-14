import { materialShape } from "@kyralabs/m3e-shapes";
import bem from "react-bem-helper";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/vendors/-copy";
import type { Vendor } from "#/routes/_signed-in/manage/data/vendors/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { countryCodeToFlag } from "#/utils";

const listBem = bem("data-management-list");
const backdrop = materialShape("Flower");

interface VendorListProps {
  vendors: ReadonlyArray<Vendor>;
  onCreate: () => void;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function VendorList({ vendors, onCreate, onEdit, onDelete }: VendorListProps) {
  if (!vendors.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>storefront</MdSymbol>}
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
      {vendors.map((vendor) => (
        <ListItem
          key={vendor.name}
          supporting={[
            vendor.country && countryCodeToFlag(vendor.country),
            copy.listingCount(vendor.listings[0]?.count ?? 0),
          ]
            .filter(Boolean)
            .join(" ")}
          leading={<MdSymbol>storefront</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={dataCopy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editLabel(vendor.name)}
                onClick={() => onEdit(vendor.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={dataCopy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteLabel(vendor.name)}
                onClick={() => onDelete(vendor.name)}
              />
            </>
          }
        >
          {vendor.name}
        </ListItem>
      ))}
    </List>
  );
}

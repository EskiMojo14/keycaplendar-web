import bem from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/vendors/-copy";
import type { Vendor } from "#/routes/_signed-in/manage/vendors/-query";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { countryCodeToFlag } from "#/utils";

const listBem = bem("vendor-list");

interface VendorListProps {
  vendors: ReadonlyArray<Vendor>;
  onEdit: (name: string) => void;
  onDelete: (name: string) => void;
}

export function VendorList({ vendors, onEdit, onDelete }: VendorListProps) {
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
                tooltip={copy.editLabel(vendor.name)}
                tooltipAsLabel
                onClick={() => onEdit(vendor.name)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="vendor-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={copy.deleteLabel(vendor.name)}
                tooltipAsLabel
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

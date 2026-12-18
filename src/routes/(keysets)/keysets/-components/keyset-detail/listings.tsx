import { useId } from "react";
import BEMHelper from "react-bem-helper";

import { ExternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import {
  ExpandableListItem,
  ExternalLinkListItemAction,
  List,
  ListItem,
} from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { currencySymbols } from "#/shared/constants/currencies";
import type { KeysetDetailData } from "#/shared/lib/keysets";

import * as copy from "./copy";

const bem = BEMHelper("keyset-detail");
const vendorNameCollator = new Intl.Collator("en-GB", { sensitivity: "base" });

type KeysetDetailListing = KeysetDetailData["listings"][number];
type KeysetDetailKitPrice = Pick<
  KeysetDetailData["kit_prices"][number],
  "id" | "name" | "amount" | "currency"
>;

export interface KeysetListingsProps {
  listings?: KeysetDetailData["listings"];
  kitPrices?: KeysetDetailData["kit_prices"];
  groupBuyEnd: string | null;
}

interface ListingItemProps {
  listing: KeysetDetailListing;
  groupBuyEnd: string | null;
}

interface KitPriceListItemProps {
  price: KeysetDetailKitPrice;
}

function KitPriceListItem({ price }: KitPriceListItemProps) {
  const currencySymbol = currencySymbols[price.currency] ?? currencySymbols.fallback;
  return (
    <ListItem
      {...bem("kit-price")}
      leading={<MdSymbol registered>{currencySymbol}</MdSymbol>}
      trailing={copy.formatKitPrice(price.amount, price.currency)}
    >
      {price.name}
    </ListItem>
  );
}

function ListingItem({ listing, groupBuyEnd }: ListingItemProps) {
  const kitPrices = listing.kit_prices ?? [];
  const regions = listing.regions?.length ? copy.listingRegions(listing.regions) : undefined;
  const endDate =
    listing.gb_end && listing.gb_end !== groupBuyEnd ? copy.listingEnd(listing.gb_end) : undefined;
  const shipDate =
    listing.ship_date && listing.ship_date_precision
      ? copy.listingShipDate(listing.ship_date, listing.ship_date_precision)
      : undefined;
  const eta =
    listing.eta && listing.eta_precision
      ? copy.listingEta(listing.eta, listing.eta_precision)
      : undefined;
  const shippingDetails = eta || shipDate;
  const supporting =
    regions || endDate ? (
      <>
        {regions && <span>{regions}</span>}
        {regions && endDate && <br />}
        {endDate && <span>{endDate}</span>}
      </>
    ) : undefined;
  const linkProps = listing.url
    ? {
        href: listing.url,
        target: "_blank",
        rel: "noopener noreferrer",
      }
    : {};

  if (kitPrices.length === 0 && !shippingDetails) {
    return (
      <ListItem
        leading={<MdSymbol>storefront</MdSymbol>}
        trailing={listing.url ? <MdSymbol>open_in_new</MdSymbol> : undefined}
        supporting={supporting}
        threeLine={Boolean(endDate)}
      >
        {listing.url ? (
          <ExternalLinkListItemAction
            {...linkProps}
            aria-label={copy.openVendorListing(listing.vendor_name)}
          >
            {listing.vendor_name}
          </ExternalLinkListItemAction>
        ) : (
          listing.vendor_name
        )}
      </ListItem>
    );
  }

  return (
    <ExpandableListItem
      headline={listing.vendor_name}
      leading={<MdSymbol>storefront</MdSymbol>}
      supporting={supporting}
      threeLine={Boolean(endDate)}
      trailingAction={
        listing.url ? (
          <ExternalLinkIconButton
            {...linkProps}
            icon={<MdSymbol>open_in_new</MdSymbol>}
            tooltip={copy.openListingTooltip}
            tooltipAsLabel={false}
            aria-label={copy.openVendorListing(listing.vendor_name)}
            color="outlined"
          />
        ) : undefined
      }
    >
      {shippingDetails && (
        <List aria-label={copy.listingShippingDetailsFor(listing.vendor_name, regions)}>
          {eta && <ListItem leading={<MdSymbol>share_eta</MdSymbol>}>{eta}</ListItem>}
          {shipDate && (
            <ListItem leading={<MdSymbol>local_shipping</MdSymbol>}>{shipDate}</ListItem>
          )}
        </List>
      )}
      {kitPrices.length > 0 && (
        <List aria-label={copy.kitPricesFor(listing.vendor_name, regions)}>
          {kitPrices.map((price) => (
            <KitPriceListItem key={price.id} price={price} />
          ))}
        </List>
      )}
    </ExpandableListItem>
  );
}

export function KeysetListings({
  listings = [],
  kitPrices = [],
  groupBuyEnd,
}: KeysetListingsProps) {
  const listingsHeadingId = useId();
  const sortedListings = listings.toSorted((firstListing, secondListing) => {
    const firstHasKitPrices = (firstListing.kit_prices?.length ?? 0) > 0;
    const secondHasKitPrices = (secondListing.kit_prices?.length ?? 0) > 0;
    if (firstHasKitPrices !== secondHasKitPrices) return firstHasKitPrices ? -1 : 1;
    return vendorNameCollator.compare(firstListing.vendor_name, secondListing.vendor_name);
  });
  const unlistedKitPrices = kitPrices.filter((price) => price.listing_id === null);

  if (sortedListings.length === 0 && unlistedKitPrices.length === 0) return null;

  return (
    <section {...bem("listings")} aria-labelledby={listingsHeadingId}>
      <h2 {...bem("listings-heading")} id={listingsHeadingId}>
        {copy.vendors}
      </h2>
      {sortedListings.length > 0 && (
        <List {...bem("listings-list")} aria-label={copy.vendorListings} keyboardNavigation>
          {sortedListings.map((listing) => (
            <ListingItem key={listing.listing_id} listing={listing} groupBuyEnd={groupBuyEnd} />
          ))}
        </List>
      )}
      {unlistedKitPrices.length > 0 && (
        <>
          <h3 {...bem("unlisted-kit-prices-heading")}>{copy.unlistedKitPrices}</h3>
          <List
            {...bem("unlisted-kit-prices-list")}
            aria-label={copy.unlistedKitPrices}
            keyboardNavigation
          >
            {unlistedKitPrices.map((price) => (
              <KitPriceListItem key={price.id} price={price} />
            ))}
          </List>
        </>
      )}
    </section>
  );
}

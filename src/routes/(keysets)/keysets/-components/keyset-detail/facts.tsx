import BEMHelper from "react-bem-helper";

import { DescriptionList, DescriptionListItem } from "#/shared/components/list/description";
import { MdSymbol } from "#/shared/components/symbol";
import type { KeysetDetailData } from "#/shared/lib/keysets";

import * as copy from "./copy";

const bem = BEMHelper("keyset-detail");

interface KeysetFactsProps {
  keyset: Pick<
    KeysetDetailData,
    | "profile"
    | "profile_info"
    | "manufacturer"
    | "material"
    | "sculpt"
    | "eta"
    | "eta_precision"
    | "original_eta"
    | "original_eta_precision"
    | "shipped"
    | "ship_date"
    | "ship_date_precision"
  >;
}

export function KeysetFacts({ keyset }: KeysetFactsProps) {
  return (
    <div {...bem("facts")}>
      <section>
        <h2 {...bem("specifications-heading")}>{copy.specifications}</h2>
        <DescriptionList {...bem("specifications")}>
          <DescriptionListItem term={copy.profile} leading={<MdSymbol>keyboard_keys</MdSymbol>}>
            {keyset.profile_info.cherry ? copy.cherry : keyset.profile}
          </DescriptionListItem>
          {keyset.manufacturer && (
            <DescriptionListItem term={copy.manufacturer} leading={<MdSymbol>factory</MdSymbol>}>
              {keyset.manufacturer}
            </DescriptionListItem>
          )}
          {keyset.material && (
            <DescriptionListItem term={copy.material} leading={<MdSymbol>texture</MdSymbol>}>
              {keyset.material}
            </DescriptionListItem>
          )}
          {Boolean(keyset.sculpt?.length) && keyset.sculpt && (
            <DescriptionListItem
              term={copy.sculpt}
              leading={<MdSymbol>format_list_numbered</MdSymbol>}
            >
              {copy.sculpts(keyset.sculpt)}
            </DescriptionListItem>
          )}
        </DescriptionList>
      </section>
      {(keyset.eta || keyset.original_eta || (keyset.shipped && keyset.ship_date)) && (
        <section>
          <h2 {...bem("specifications-heading")}>{copy.shipping}</h2>
          <DescriptionList {...bem("specifications")}>
            {keyset.original_eta && (
              <DescriptionListItem term={copy.originalEta} leading={<MdSymbol>history</MdSymbol>}>
                {copy.shippingDate(keyset.original_eta, keyset.original_eta_precision)}
              </DescriptionListItem>
            )}
            {keyset.eta && (
              <DescriptionListItem term={copy.eta} leading={<MdSymbol>share_eta</MdSymbol>}>
                {copy.shippingDate(keyset.eta, keyset.eta_precision)}
              </DescriptionListItem>
            )}
            {keyset.shipped && keyset.ship_date && (
              <DescriptionListItem
                term={copy.shipDate}
                leading={<MdSymbol>local_shipping</MdSymbol>}
              >
                {copy.shippingDate(keyset.ship_date, keyset.ship_date_precision)}
              </DescriptionListItem>
            )}
          </DescriptionList>
        </section>
      )}
    </div>
  );
}

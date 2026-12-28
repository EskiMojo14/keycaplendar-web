import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import { useId, useState } from "react";
import type { DOMAttributes, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import {
  formatInterestCheckDate,
  formatKeysetPeriod,
} from "#/routes/(keysets)/-components/keyset-card/period";
import { KeysetLiveIndicator } from "#/routes/(keysets)/-components/keyset-live-indicator";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { ExternalLinkButton } from "#/shared/components/buttons/button";
import { DisplayChip } from "#/shared/components/chip";
import { MarkdownPreview } from "#/shared/components/markdown/preview";
import { MdSymbol } from "#/shared/components/symbol";
import { ShippingOffSymbol } from "#/shared/components/symbol/shipping-off";
import { TextPulse } from "#/shared/components/text-pulse";
import { keysetStatusColors } from "#/shared/constants/keyset-status";
import { keysetPalette, type Keyset, type KeysetDetailData } from "#/shared/lib/keysets";

import { KeysetColours } from "./colours";
import * as copy from "./copy";
import { KeysetFacts } from "./facts";
import { KeysetImages } from "./images";
import { KeysetListings } from "./listings";

const bem = BEMHelper("keyset-detail");
const thumbnailShape = materialShape("ClamShell");
const thumbnailBounds: [number, number, number, number] = [0, 0, 0, 0];
thumbnailShape.calculateBounds(thumbnailBounds, false);
const [left, top, right, bottom] = thumbnailBounds;
// Remove the preset's square-viewBox padding before fitting the landscape frame.
const fittedThumbnailShape = thumbnailShape.transformed((x, y) => [
  (x - left) / (right - left),
  (y - top) / (bottom - top),
]);
const thumbnailPath = polygonToPath(fittedThumbnailShape);
const thumbnailPathData = toSvgPathData(thumbnailPath);

interface KeysetDetailProps {
  keyset: Pick<
    Keyset,
    | "id"
    | "profile"
    | "manufacturer"
    | "material"
    | "non_default_material"
    | "sculpt"
    | "colorway"
    | "revision"
    | "seed_color"
    | "designers"
    | "thumbnail"
    | "supplemental_images"
    | "sales_graph"
    | "sales_graph_third_party"
    | "ic_date"
    | "gb_launch"
    | "gb_launch_precision"
    | "gb_end"
    | "details"
    | "status"
    | "shipped"
    | "ship_date"
    | "ship_date_precision"
    | "eta"
    | "eta_precision"
    | "original_eta"
    | "original_eta_precision"
    | "notes"
  > & {
    keyset_colors: KeysetDetailData["keyset_colors"];
    profile_info: KeysetDetailData["profile_info"];
    listings?: KeysetDetailData["listings"];
    kit_prices?: KeysetDetailData["kit_prices"];
  };
  actions?: ReactNode;
  /** Links to other keysets, shown after the details. */
  navigation?: ReactNode;
  /** Handles horizontal swipes, leaving vertical scrolling and zooming to the browser. */
  swipeHandlers?: Pick<
    DOMAttributes<HTMLElement>,
    "onPointerDown" | "onPointerUp" | "onPointerCancel"
  >;
  suspendPalette?: boolean;
}

export function KeysetDetail({
  keyset,
  actions,
  navigation,
  swipeHandlers,
  suspendPalette = false,
}: KeysetDetailProps) {
  const clipId = useId();
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const palette = keysetPalette(keyset);
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  const name = keysetNameCopy.name(keyset);
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const period = formatKeysetPeriod({
    start: keyset.gb_launch,
    startPrecision: keyset.gb_launch_precision,
    end: keyset.gb_end,
  });
  const interestCheckDate = formatInterestCheckDate(keyset.ic_date);
  return (
    <div
      {...bem({ modifiers: { swipeable: !!swipeHandlers } })}
      {...swipeHandlers}
      data-palette={palette?.selector}
    >
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute" }}
      >
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path d={thumbnailPathData} />
        </clipPath>
      </svg>
      <div {...bem("content")}>
        <div>
          <div {...bem("hero")}>
            <div {...bem("heading")}>
              {designers && (
                <p
                  {...bem("designer")}
                  style={{ "--keyset-detail-transition": `${transitionName}-designer` }}
                >
                  {designers}
                </p>
              )}
              <h1
                {...bem("name")}
                style={{ "--keyset-detail-transition": `${transitionName}-name` }}
              >
                <TextPulse token="display-medium" once>
                  {keysetNameCopy.heading(keyset)}
                </TextPulse>
                {keyset.revision !== null && (
                  <>
                    {" "}
                    <span {...bem("revision")}>{keyset.revision}</span>
                  </>
                )}
              </h1>
              <p {...bem("periods")}>
                {period && (
                  <span
                    {...bem("period")}
                    style={{ "--keyset-detail-transition": `${transitionName}-period` }}
                  >
                    {period}
                  </span>
                )}
                {period && copy.periodJoiner}
                <span
                  {...bem("period")}
                  style={
                    period
                      ? undefined
                      : { "--keyset-detail-transition": `${transitionName}-period` }
                  }
                >
                  {interestCheckDate}
                </span>
              </p>
              <div {...bem("actions")}>
                {keyset.status === "ongoing" ? (
                  <KeysetLiveIndicator
                    {...bem("live")}
                    keyset={keyset}
                    transitionName={`${transitionName}-live`}
                  />
                ) : (
                  <DisplayChip
                    icon={<MdSymbol registered>{copy.statusLabels[keyset.status].icon}</MdSymbol>}
                    color={keysetStatusColors[keyset.status]}
                  >
                    {copy.statusLabels[keyset.status].label}
                  </DisplayChip>
                )}
                {keyset.shipped && (
                  <DisplayChip color="green" icon={<MdSymbol>local_shipping</MdSymbol>}>
                    {copy.shipped}
                  </DisplayChip>
                )}
                {keyset.status === "closed" && keyset.shipped === false && (
                  <DisplayChip color="red" icon={<ShippingOffSymbol />}>
                    {copy.notShipped}
                  </DisplayChip>
                )}
              </div>
              <ExternalLinkButton
                {...bem("details")}
                color="tonal"
                href={keyset.details}
                target="_blank"
                rel="noopener noreferrer"
                icon={<MdSymbol>open_in_new</MdSymbol>}
                size="medium"
              >
                {copy.openPage}
              </ExternalLinkButton>
            </div>
            <div
              {...bem("media")}
              style={{
                clipPath: `url(#${clipId})`,
                "--keyset-detail-transition": `${transitionName}-media`,
              }}
            >
              {imageUnavailable ? (
                <MdSymbol {...bem("image-symbol")} aria-label={copy.unavailableThumbnail(name)}>
                  broken_image
                </MdSymbol>
              ) : (
                <img
                  {...bem("thumbnail")}
                  src={keyset.thumbnail}
                  alt={copy.thumbnailAlt(name)}
                  fetchPriority="high"
                  decoding="async"
                  ref={(image) => {
                    if (image?.complete && image.naturalWidth === 0) {
                      setFailedThumbnail(keyset.thumbnail);
                    }
                  }}
                  onError={() => setFailedThumbnail(keyset.thumbnail)}
                />
              )}
            </div>
          </div>
          {keyset.notes && <MarkdownPreview value={keyset.notes} {...bem("notes")} />}
          <KeysetFacts keyset={keyset} />
          <KeysetColours colours={keyset.keyset_colors} suspendPalette={suspendPalette} />
          <KeysetListings
            listings={keyset.listings}
            kitPrices={keyset.kit_prices}
            groupBuyEnd={keyset.gb_end}
          />
          <KeysetImages
            name={name}
            salesImage={keyset.sales_graph}
            salesImageThirdParty={keyset.sales_graph_third_party}
            supplementalImages={keyset.supplemental_images}
          />
        </div>
        {navigation}
        {actions && <div {...bem("actions")}>{actions}</div>}
      </div>
    </div>
  );
}

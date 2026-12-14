import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import { useCallback, useId, useState } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import {
  formatInterestCheckDate,
  formatKeysetPeriod,
} from "#/routes/(keysets)/-components/keyset-card/period";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { ExternalLinkButton } from "#/shared/components/buttons/button";
import { Carousel } from "#/shared/components/carousel";
import { ColourChip, StatusChip } from "#/shared/components/chip";
import { Lightbox } from "#/shared/components/lightbox";
import { DescriptionList, DescriptionListItem } from "#/shared/components/list/description";
import { MarkdownPreview } from "#/shared/components/markdown/preview";
import { MdSymbol } from "#/shared/components/symbol";
import { TextPulse } from "#/shared/components/text-pulse";
import { keysetPalette, type Keyset, type KeysetDetailData } from "#/shared/lib/keysets";

import { statusColors } from "./constants";
import * as copy from "./copy";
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
    | "sculpt"
    | "colorway"
    | "revision"
    | "seed_color"
    | "designers"
    | "thumbnail"
    | "supplemental_images"
    | "sales_graph"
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
}

interface SupplementalImageProps {
  src: string;
  onDimensions: (src: string, image: HTMLImageElement) => void;
}

interface SelectedImage {
  src: string;
  title: string;
}

interface SalesImageProps {
  src: string;
  name: string;
  onOpen: () => void;
}

function SalesImage({ src, name, onOpen }: SalesImageProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  return (
    <button
      {...bem("sales-image")}
      type="button"
      aria-label={copy.openSalesImage(name)}
      onClick={onOpen}
    >
      {status !== "loaded" && (
        <span {...bem("sales-image-status")}>
          {status === "loading" ? copy.imageLoading : copy.imageUnavailable}
        </span>
      )}
      {status !== "failed" && (
        <img
          src={src}
          alt=""
          hidden={status !== "loaded"}
          decoding="async"
          ref={(image) => {
            if (image?.complete && image.currentSrc) {
              setStatus(image.naturalWidth === 0 ? "failed" : "loaded");
            }
          }}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
        />
      )}
    </button>
  );
}

function SupplementalImage({ src, onDimensions }: SupplementalImageProps) {
  const [failed, setFailed] = useState(false);
  const imageRef = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image?.complete) return;
      if (image.naturalWidth === 0) {
        setFailed(true);
      } else {
        onDimensions(src, image);
      }
    },
    [onDimensions, src],
  );

  if (failed) {
    return (
      <div {...bem("unavailable-image")}>
        <MdSymbol aria-hidden="true">broken_image</MdSymbol>
        <span>{copy.imageUnavailable}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      ref={imageRef}
      onLoad={(event) => onDimensions(src, event.currentTarget)}
      onError={() => setFailed(true)}
    />
  );
}

export function KeysetDetail({ keyset, actions }: KeysetDetailProps) {
  const clipId = useId();
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const [imageRatios, setImageRatios] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(null);
  const handleImageDimensions = useCallback((src: string, image: HTMLImageElement) => {
    if (image.naturalWidth === 0 || image.naturalHeight === 0) return;
    const ratio = image.naturalWidth / image.naturalHeight;
    const aspectRatio = Math.max(9 / 16, Math.min(16 / 9, ratio));
    setImageRatios((previous) => {
      if (previous.get(src) === aspectRatio) return previous;
      const next = new Map(previous);
      next.set(src, aspectRatio);
      return next;
    });
  }, []);
  const palette = keysetPalette(keyset);
  const colourGroups = Map.groupBy(
    keyset.keyset_colors.filter((colour) => !colour.is_generic),
    (colour) => colour.system_name,
  );
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  const name = keysetNameCopy.name(keyset);
  const salesImage = keyset.sales_graph;
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const period = formatKeysetPeriod({
    start: keyset.gb_launch,
    startPrecision: keyset.gb_launch_precision,
    end: keyset.gb_end,
  });
  const interestCheckDate = formatInterestCheckDate(keyset.ic_date);
  return (
    <div {...bem()} data-palette={palette?.selector}>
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
            <h1 {...bem("name")} style={{ "--keyset-detail-transition": `${transitionName}-name` }}>
              <TextPulse
                token="display-medium"
                once
              >{`${keyset.profile} ${keyset.colorway}`}</TextPulse>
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
                  period ? undefined : { "--keyset-detail-transition": `${transitionName}-period` }
                }
              >
                {interestCheckDate}
              </span>
            </p>
            <div {...bem("actions")}>
              <StatusChip
                icon={<MdSymbol>{copy.statusLabels[keyset.status].icon}</MdSymbol>}
                color={statusColors[keyset.status]}
              >
                {copy.statusLabels[keyset.status].label}
              </StatusChip>
              {keyset.shipped && (
                <StatusChip color="green" icon={<MdSymbol>local_shipping</MdSymbol>}>
                  {copy.shipped}
                </StatusChip>
              )}
              <ExternalLinkButton
                {...bem("details")}
                color="outlined"
                href={keyset.details}
                target="_blank"
                rel="noopener noreferrer"
                icon={<MdSymbol>open_in_new</MdSymbol>}
                size="extra-small"
              >
                {copy.openPage}
              </ExternalLinkButton>
            </div>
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
        <div {...bem("facts")}>
          <section>
            <h2 {...bem("specifications-heading")}>{copy.specifications}</h2>
            <DescriptionList {...bem("specifications")}>
              <DescriptionListItem term={copy.profile} leading={<MdSymbol>keyboard_keys</MdSymbol>}>
                {keyset.profile_info.cherry ? copy.cherry : keyset.profile}
              </DescriptionListItem>
              {keyset.manufacturer && (
                <DescriptionListItem
                  term={copy.manufacturer}
                  leading={<MdSymbol>factory</MdSymbol>}
                >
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
                  <DescriptionListItem
                    term={copy.originalEta}
                    leading={<MdSymbol>history</MdSymbol>}
                  >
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
        {colourGroups.size > 0 && (
          <section>
            <h2 {...bem("colours-heading")}>{copy.colours}</h2>
            {Array.from(colourGroups, ([system, colours]) => (
              <section key={system} {...bem("colour-group")}>
                <h3 {...bem("colour-system")}>{system}</h3>
                <ul {...bem("colours")}>
                  {colours.map((colour) => (
                    <li key={colour.color_code}>
                      {colour.hex ? (
                        <ColourChip hex={colour.hex}>{colour.color_code}</ColourChip>
                      ) : (
                        <StatusChip
                          {...bem("unknown-colour")}
                          icon={<MdSymbol>format_color_fill</MdSymbol>}
                        >
                          {colour.color_code}
                        </StatusChip>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </section>
        )}
        <KeysetListings
          listings={keyset.listings}
          kitPrices={keyset.kit_prices}
          groupBuyEnd={keyset.gb_end}
        />
        {salesImage && (
          <section>
            <h2 {...bem("sales-heading")}>{copy.sales}</h2>
            <SalesImage
              key={salesImage}
              src={salesImage}
              name={name}
              onOpen={() => setSelectedImage({ src: salesImage, title: copy.salesImage(name) })}
            />
          </section>
        )}
        {keyset.supplemental_images.length > 0 && (
          <div {...bem("images")}>
            <h2 {...bem("images-heading")}>{copy.moreImages}</h2>
            <Carousel
              label={copy.moreImages}
              variant="uncontained-multi-aspect"
              itemHeight={220}
              items={keyset.supplemental_images.map((url, index) => ({
                id: `${index}:${url}`,
                label: copy.openAdditionalImage(name, index),
                onClick: () =>
                  setSelectedImage({ src: url, title: copy.additionalImage(name, index) }),
                aspectRatio: imageRatios.get(url),
                content: <SupplementalImage src={url} onDimensions={handleImageDimensions} />,
              }))}
            />
          </div>
        )}
        {selectedImage && (
          <Lightbox
            open
            onClose={() => setSelectedImage(null)}
            title={selectedImage.title}
            src={selectedImage.src}
            alt={selectedImage.title}
          />
        )}
        {actions && <div {...bem("actions")}>{actions}</div>}
      </div>
    </div>
  );
}

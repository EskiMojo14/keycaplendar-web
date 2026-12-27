import { useCallback, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Carousel } from "#/shared/components/carousel";
import { Lightbox } from "#/shared/components/lightbox";
import type { LightboxProps } from "#/shared/components/lightbox";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";

import * as copy from "./copy";

const bem = BEMHelper("keyset-detail");

interface KeysetImagesProps {
  name: string;
  salesImage: Keyset["sales_graph"];
  salesImageThirdParty: Keyset["sales_graph_third_party"];
  supplementalImages: Keyset["supplemental_images"];
}

interface SupplementalImageProps {
  src: string;
  onDimensions: (src: string, image: HTMLImageElement) => void;
}

type OpenImages = Pick<LightboxProps, "images" | "index">;

interface SalesImageProps {
  src: string;
  name: string;
  onOpen: () => void;
}

function SalesImage({ src, name, onOpen }: SalesImageProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");
  const statusText = {
    loading: copy.imageLoading,
    loaded: undefined,
    failed: copy.imageUnavailable,
  }[status];

  return (
    <button
      {...bem("sales-image")}
      type="button"
      aria-label={copy.openSalesImage(name, statusText)}
      onClick={onOpen}
    >
      {statusText && <span {...bem("sales-image-status")}>{statusText}</span>}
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
        <MdSymbol>broken_image</MdSymbol>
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

export function KeysetImages({
  name,
  salesImage,
  salesImageThirdParty,
  supplementalImages,
}: KeysetImagesProps) {
  const [imageRatios, setImageRatios] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [openImages, setOpenImages] = useState<OpenImages | null>(null);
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

  return (
    <>
      {salesImage && (
        <section>
          <h2 {...bem("sales-heading")}>{copy.sales}</h2>
          <SalesImage
            key={salesImage}
            src={salesImage}
            name={name}
            onOpen={() => {
              const title = copy.salesImage(name);
              setOpenImages({ images: [{ src: salesImage, title, alt: title }], index: 0 });
            }}
          />
          {salesImageThirdParty !== true && (
            <p {...bem("sales-attribution")}>{copy.createdByDvorcol}</p>
          )}
        </section>
      )}
      {supplementalImages.length > 0 && (
        <div {...bem("images")}>
          <h2 {...bem("images-heading")}>{copy.moreImages}</h2>
          <Carousel
            label={copy.moreImages}
            variant="uncontained-multi-aspect"
            itemHeight={220}
            items={supplementalImages.map((url, index) => ({
              id: `${index}:${url}`,
              label: copy.openAdditionalImage(name, index),
              onClick: () =>
                setOpenImages({
                  images: supplementalImages.map((src, imageIndex) => {
                    const title = copy.additionalImage(name, imageIndex);
                    return { src, title, alt: title };
                  }),
                  index,
                }),
              aspectRatio: imageRatios.get(url),
              content: <SupplementalImage src={url} onDimensions={handleImageDimensions} />,
            }))}
          />
        </div>
      )}
      {openImages && (
        <Lightbox
          open
          onClose={() => setOpenImages(null)}
          images={openImages.images}
          index={openImages.index}
          onIndexChange={(index) => setOpenImages({ ...openImages, index })}
        />
      )}
    </>
  );
}

import { useCallback, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Carousel } from "#/shared/components/carousel";
import { Lightbox } from "#/shared/components/lightbox";
import type { LightboxProps } from "#/shared/components/lightbox";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset, KeysetDetailData } from "#/shared/lib/keysets";

import * as copy from "./copy";

const bem = BEMHelper("keyset-detail");

interface KeysetImagesProps {
  name: string;
  salesImages: KeysetDetailData["sales_images"];
  supplementalImages: Keyset["supplemental_images"];
}

interface CarouselImageProps {
  src: string;
  /** Shown in place of the image until it loads. */
  loadingText?: string;
  onDimensions: (src: string, image: HTMLImageElement) => void;
}

type OpenImages = Pick<LightboxProps, "images" | "index">;

function CarouselImage({ src, loadingText, onDimensions }: CarouselImageProps) {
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
    <>
      {loadingText && <span {...bem("loading-image")}>{loadingText}</span>}
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        ref={imageRef}
        onLoad={(event) => onDimensions(src, event.currentTarget)}
        onError={() => setFailed(true)}
      />
    </>
  );
}

export function KeysetImages({ name, salesImages, supplementalImages }: KeysetImagesProps) {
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

  const salesTitles = salesImages.map((_, index) =>
    copy.salesImage(name, salesImages.length > 1 ? index + 1 : undefined),
  );

  const salesRatios = salesImages.map(({ url }) => imageRatios.get(url) ?? 16 / 9);
  const widestSalesRatio = Math.max(...salesRatios);

  return (
    <>
      {salesImages.length > 0 && (
        <section {...bem("images", "sales")}>
          <h2 {...bem("sales-heading")}>{copy.sales}</h2>
          <Carousel
            label={copy.sales}
            variant="uncontained-multi-aspect"
            // As tall as lets the widest graph fit the page's width, with the next one in view.
            itemHeight={`min(${95 / widestSalesRatio}cqi, 360px)`}
            items={salesImages.map(({ id, url, third_party }, index) => ({
              id: `${id}:${url}`,
              label: copy.openSalesImage(salesTitles[index]!),
              onClick: () =>
                setOpenImages({
                  images: salesImages.map((image, imageIndex) => ({
                    src: image.url,
                    title: salesTitles[imageIndex]!,
                    alt: salesTitles[imageIndex]!,
                  })),
                  index,
                }),
              aspectRatio: salesRatios[index],
              content: (
                <>
                  <CarouselImage
                    src={url}
                    loadingText={imageRatios.has(url) ? undefined : copy.imageLoading}
                    onDimensions={handleImageDimensions}
                  />
                  {!third_party && <span {...bem("sales-credit")}>{copy.createdByDvorcol}</span>}
                </>
              ),
            }))}
          />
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
              content: <CarouselImage src={url} onDimensions={handleImageDimensions} />,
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

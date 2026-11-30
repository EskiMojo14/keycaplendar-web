import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestUrl } from "@tanstack/react-start/server";
import { generateMetadata } from "tanstack-meta";

import * as copy from "./copy";

const getPageOrigin = createIsomorphicFn()
  .server(() => getRequestUrl().origin)
  .client(() => window.location.origin);

interface PageMetadata {
  title?: string;
  description: string;
  noIndex?: boolean;
}

export function pageMetadata({ title, description, noIndex = false }: PageMetadata) {
  const documentTitle = copy.pageTitle(title);
  const origin = getPageOrigin();
  const logo = new URL("/logo512.png", origin);
  const image = { url: logo.href, alt: copy.logoAlt };
  return generateMetadata({
    title: documentTitle,
    description,
    robots: { index: !noIndex, follow: true },
    openGraph: {
      type: "website",
      siteName: copy.applicationName,
      images: [{ ...image, width: 512, height: 512, type: "image/png" }],
      title: documentTitle,
      description,
    },
    twitter: {
      card: "summary",
      images: [image],
      title: documentTitle,
      description,
    },
  });
}

import { createMetadataGenerator } from "tanstack-meta";

import * as copy from "./copy";

const generateMetadata = createMetadataGenerator({ baseUrl: "https://keycaplendar.eskimojo.dev" });
const image = { url: "/logo512.png", alt: copy.logoAlt };

interface PageMetadata {
  title?: string;
  description: string;
  canonicalPath?: string;
  noIndex?: boolean;
}

export function pageMetadata({ title, description, canonicalPath, noIndex = false }: PageMetadata) {
  const documentTitle = copy.pageTitle(title);
  return generateMetadata({
    title: documentTitle,
    description,
    alternates: canonicalPath ? { canonical: canonicalPath } : undefined,
    other: canonicalPath
      ? { "twitter:url": `https://keycaplendar.eskimojo.dev${canonicalPath}` }
      : undefined,
    robots: { index: !noIndex, follow: true },
    openGraph: {
      type: "website",
      url: canonicalPath,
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

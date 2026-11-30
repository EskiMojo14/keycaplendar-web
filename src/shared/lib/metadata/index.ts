import { generateMetadata } from "tanstack-meta";

import * as copy from "./copy";

interface PageMetadata {
  title?: string;
  description: string;
  noIndex?: boolean;
}

export function pageMetadata({ title, description, noIndex = false }: PageMetadata) {
  const documentTitle = copy.pageTitle(title);
  return generateMetadata({
    title: documentTitle,
    description,
    robots: { index: !noIndex, follow: true },
    openGraph: {
      type: "website",
      siteName: copy.applicationName,
      title: documentTitle,
      description,
    },
    twitter: {
      card: "summary",
      title: documentTitle,
      description,
    },
  });
}

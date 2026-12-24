import { lazyRouteComponent } from "@tanstack/react-router";
import type { MDXModule } from "mdx/types";

const contents = new Map(
  Object.entries(import.meta.glob<MDXModule>("./-content/*.mdx")).map(([path, load]) => [
    path,
    lazyRouteComponent(load),
  ]),
);

/** A post's body, in a chunk of its own. Call `preload` before rendering it. */
export function getUpdateContent(slug: string) {
  const content = contents.get(`./-content/${slug}.mdx`);
  if (!content) throw new Error(`No content found for the update "${slug}".`);
  return content;
}

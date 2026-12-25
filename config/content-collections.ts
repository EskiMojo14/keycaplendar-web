import { defineCollection, defineConfig } from "@content-collections/core";
import { materialShapeNames } from "@kyralabs/m3e-shapes";
import * as v from "valibot";

const slugSchema = v.pipe(
  v.string(),
  v.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Name updates in lower case, with hyphens between words"),
);

/** Plain names use the container colour. Fixed colours are the same in light and dark themes. */
const iconColours = [
  "primary",
  "primary-fixed",
  "primary-fixed-dim",
  "secondary",
  "secondary-fixed",
  "secondary-fixed-dim",
  "tertiary",
  "tertiary-fixed",
  "tertiary-fixed-dim",
  "error",
] as const;

const updates = defineCollection({
  name: "updates",
  directory: "../src/routes/updates/-content",
  include: "*.mdx",
  // The MDX plugin compiles post bodies, so only their metadata is read here.
  parser: "frontmatter-only",
  schema: v.object({
    title: v.pipe(v.string(), v.nonEmpty()),
    summary: v.pipe(
      v.string(),
      v.nonEmpty(),
      v.maxLength(80, "Keep summaries to 80 characters or fewer"),
    ),
    date: v.pipe(v.string(), v.isoDate()),
    author: v.object({
      avatar: v.pipe(v.string(), v.url()),
      username: v.pipe(v.string(), v.nonEmpty()),
    }),
    // Strict, so a post can't mix the two.
    image: v.union(
      [
        v.strictObject({
          url: v.pipe(
            v.string(),
            v.regex(/^(?:https:\/\/|\/(?!\/))\S+$/, "Use an https URL or a path in public"),
          ),
          alt: v.pipe(v.string(), v.nonEmpty()),
        }),
        v.strictObject({
          icon: v.pipe(
            v.string(),
            v.regex(/^[a-z][a-z0-9_]*$/, "Use a Material Symbols name, such as bar_chart"),
          ),
          shape: v.optional(v.picklist(materialShapeNames), "Cookie9Sided"),
          colour: v.optional(v.picklist(iconColours), "secondary"),
        }),
      ],
      "Set either an image's url and alt, or an icon with an optional shape and colour",
    ),
  }),
  transform: ({ _meta: meta, title, summary, date, author, image }) => ({
    slug: v.parse(slugSchema, meta.path),
    title,
    summary,
    date,
    author,
    image,
  }),
});

export default defineConfig({ content: [updates] });

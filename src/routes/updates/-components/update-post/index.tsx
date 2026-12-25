import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { UpdateDate } from "#/routes/updates/-components/update-date";
import type { Update } from "#/routes/updates/-query";
import { updateTransitionStyle } from "#/routes/updates/-transitions";
import { Avatar } from "#/shared/components/avatar";
import { MarkdownBody } from "#/shared/components/markdown/body";
import { MdSymbol } from "#/shared/components/symbol";

const updatePostBem = BEMHelper("update-post");

type IconColour = Extract<Update["image"], { icon: string }>["colour"];

function backdropRole(colour: IconColour) {
  return colour.includes("-fixed") ? colour : `${colour}-container`;
}

interface UpdatePostProps {
  update: Pick<Update, "slug" | "title" | "date" | "author" | "image">;
  /** The post's compiled MDX. */
  children: ReactNode;
}

export function UpdatePost({
  update: { slug, title, date, author, image },
  children,
}: UpdatePostProps) {
  return (
    <article {...updatePostBem()}>
      <header>
        <div {...updatePostBem({ element: "author" })}>
          <Avatar name={author.username} src={author.avatar} size="small" aria-hidden="true" />
          <span
            {...updatePostBem({ element: "username" })}
            style={updateTransitionStyle(slug, "author")}
          >
            {author.username}
          </span>
        </div>
        <h1 {...updatePostBem({ element: "title" })} style={updateTransitionStyle(slug, "title")}>
          {title}
        </h1>
        <p {...updatePostBem({ element: "date" })} style={updateTransitionStyle(slug, "date")}>
          <UpdateDate date={date} />
        </p>
      </header>
      {"icon" in image ? (
        <div
          {...updatePostBem({ element: "icon" })}
          aria-hidden="true"
          style={{
            "--update-post-backdrop-color": `var(--md-sys-color-${backdropRole(image.colour)})`,
            // Both fixed tones share a foreground.
            "--update-post-icon-color": `var(--md-sys-color-on-${backdropRole(image.colour).replace("-fixed-dim", "-fixed")})`,
          }}
        >
          <svg viewBox="0 0 1 1" focusable="false">
            <path d={toSvgPathData(polygonToPath(materialShape(image.shape)))} />
          </svg>
          <MdSymbol
            registered
            size={48}
            {...updatePostBem({ element: "symbol" })}
            style={updateTransitionStyle(slug, "image")}
          >
            {image.icon}
          </MdSymbol>
        </div>
      ) : (
        <img
          {...updatePostBem({ element: "image" })}
          src={image.url}
          alt={image.alt}
          style={updateTransitionStyle(slug, "image")}
        />
      )}
      <MarkdownBody>{children}</MarkdownBody>
    </article>
  );
}

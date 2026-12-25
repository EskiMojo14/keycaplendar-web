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

interface UpdatePostProps {
  update: Pick<Update, "slug" | "title" | "date" | "author" | "icon" | "shape" | "colour">;
  /** The post's compiled MDX. */
  children: ReactNode;
}

export function UpdatePost({
  update: { slug, title, date, author, icon, shape, colour },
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
      <div
        {...updatePostBem({ element: "icon" })}
        aria-hidden="true"
        style={{
          "--update-post-backdrop-color": `var(--md-sys-color-${colour}-container)`,
          "--update-post-icon-color": `var(--md-sys-color-on-${colour}-container)`,
        }}
      >
        <svg viewBox="0 0 1 1" focusable="false">
          <path d={toSvgPathData(polygonToPath(materialShape(shape)))} />
        </svg>
        <MdSymbol
          registered
          size={48}
          {...updatePostBem({ element: "symbol" })}
          style={updateTransitionStyle(slug, "icon")}
        >
          {icon}
        </MdSymbol>
      </div>
      <MarkdownBody>{children}</MarkdownBody>
    </article>
  );
}

import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { UpdateDate } from "#/routes/updates/-components/update-date";
import type { Update } from "#/routes/updates/-query";
import { updateTransitionStyle } from "#/routes/updates/-transitions";
import { MarkdownBody } from "#/shared/components/markdown/body";

const updatePostBem = BEMHelper("update-post");

interface UpdatePostProps {
  update: Pick<Update, "slug" | "title" | "date">;
  /** The post's compiled MDX. */
  children: ReactNode;
}

export function UpdatePost({ update: { slug, title, date }, children }: UpdatePostProps) {
  return (
    <article {...updatePostBem()}>
      <header>
        <h1 {...updatePostBem({ element: "title" })} style={updateTransitionStyle(slug, "title")}>
          {title}
        </h1>
        <p {...updatePostBem({ element: "date" })} style={updateTransitionStyle(slug, "date")}>
          <UpdateDate date={date} />
        </p>
      </header>
      <MarkdownBody>{children}</MarkdownBody>
    </article>
  );
}

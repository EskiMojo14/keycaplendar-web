import { materialShape } from "@kyralabs/m3e-shapes";
import BEMHelper from "react-bem-helper";

import { UpdateDate } from "#/routes/updates/-components/update-date";
import * as copy from "#/routes/updates/-copy";
import type { Update } from "#/routes/updates/-query";
import { updateTransitionStyle } from "#/routes/updates/-transitions";
import { EmptyState } from "#/shared/components/empty-state";
import { InternalLinkListItemAction, List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

const updateListBem = BEMHelper("update-list");
const emptyBackdrop = materialShape("Sunny");

interface UpdateListProps {
  updates: ReadonlyArray<Update>;
}

export function UpdateList({ updates }: UpdateListProps) {
  if (!updates.length) {
    return (
      <EmptyState
        icon={<MdSymbol>campaign</MdSymbol>}
        backdrop={emptyBackdrop}
        title={copy.empty}
      />
    );
  }
  return (
    <List {...updateListBem()} keyboardNavigation>
      {updates.map(({ slug, title, summary, author, date, image }) => (
        <ListItem
          key={slug}
          leading={
            "icon" in image ? (
              <MdSymbol
                registered
                {...updateListBem({ element: "icon" })}
                style={updateTransitionStyle(slug, "image")}
              >
                {image.icon}
              </MdSymbol>
            ) : (
              // The post's title already names the row, so its image is decorative here.
              <img
                {...updateListBem({ element: "image" })}
                src={image.url}
                alt=""
                style={updateTransitionStyle(slug, "image")}
              />
            )
          }
          overline={
            <span {...updateListBem({ element: "byline" })}>
              <span
                {...updateListBem({ element: "author" })}
                style={updateTransitionStyle(slug, "author")}
              >
                {author.username}
              </span>
              <span aria-hidden="true">·</span>
              <span
                {...updateListBem({ element: "date" })}
                style={updateTransitionStyle(slug, "date")}
              >
                <UpdateDate date={date} />
              </span>
            </span>
          }
          supporting={summary}
        >
          <InternalLinkListItemAction to="/updates/$slug" params={{ slug }}>
            <span
              {...updateListBem({ element: "title" })}
              style={updateTransitionStyle(slug, "title")}
            >
              {title}
            </span>
          </InternalLinkListItemAction>
        </ListItem>
      ))}
    </List>
  );
}

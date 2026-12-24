import { materialShape } from "@kyralabs/m3e-shapes";
import BEMHelper from "react-bem-helper";

import { UpdateDate } from "#/routes/updates/-components/update-date";
import * as copy from "#/routes/updates/-copy";
import type { Update } from "#/routes/updates/-query";
import { Card, InternalLinkCardAction } from "#/shared/components/card";
import { EmptyState } from "#/shared/components/empty-state";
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
    <ul {...updateListBem()}>
      {updates.map(({ slug, title, summary, date }) => (
        <li key={slug}>
          <Card>
            <header>
              <h2>
                <InternalLinkCardAction to="/updates/$slug" params={{ slug }}>
                  {title}
                </InternalLinkCardAction>
              </h2>
              <p>
                <UpdateDate date={date} />
              </p>
            </header>
            <p {...updateListBem({ element: "summary" })}>{summary}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}

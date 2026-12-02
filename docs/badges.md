# Badges

Use [`Badge`](../src/shared/components/badge/index.tsx) to show a notification,
count, or short status next to an icon. `<Badge />` is a 6px dot. A badge with
text is at least 16px tall and uses the Material `error` and `on-error` colors.

- Pass a non-negative safe integer to show a count. Counts greater than 999
  display as `999+`; zero is shown unless you omit the badge.
- Pass a short string for a status or a localized count. Follow Material's
  four-character guidance; the badge doesn't truncate text.

## Attach a badge to a control

Wrap the **icon**, not the whole button or link, in `BadgedBox`. It positions the
badge at the icon's upper trailing corner and mirrors it in RTL. The badge
doesn't take up layout space, so leave room for it. If a badge would overlap
another element, use a dot or place the badge separately at the trailing edge.

The badge itself is visual-only. Keep the control's accessible name stable
and use `aria-describedby` to convey the full count or explain what the dot
means. Keep the description synchronized with the badge and remove the
association when the badge clears. The badge doesn't take focus or announce
updates on its own.

```tsx
import { useId } from "react";

import { Badge, BadgedBox } from "#/shared/components/badge";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

function InboxButton({ unread }: { unread: number }) {
  const descriptionId = useId();
  const hasUnread = unread > 0;

  return (
    <>
      <IconButton
        aria-label="Inbox"
        aria-describedby={hasUnread ? descriptionId : undefined}
        color="standard"
        icon={
          <BadgedBox badge={hasUnread && <Badge>{unread}</Badge>}>
            <MdSymbol>mail</MdSymbol>
          </BadgedBox>
        }
      />
      <span id={descriptionId} hidden>
        {unread.toLocaleString("en")} unread messages
      </span>
    </>
  );
}
```

In production, keep the name and description in a nearby
[copy module](production-copy.md).

See the [Material 3 badge specs](https://m3.material.io/components/badges/specs)
and [accessibility guidance](https://m3.material.io/components/badges/accessibility).

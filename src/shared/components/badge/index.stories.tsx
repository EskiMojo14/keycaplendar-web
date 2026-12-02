import { useId, useState } from "react";
import type { ReactNode } from "react";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { Badge, BadgedBox } from "./index";

const meta = preview.meta({
  title: "Components/Badge",
  component: Badge,
  parameters: {
    controls: { include: ["children"] },
    docs: {
      description: {
        component:
          "A Material 3 notification dot, count, or short status. Use BadgedBox to position it on an icon and describe the badge on the associated control.",
      },
    },
  },
});

export const Dot = meta.story({
  parameters: { controls: { disable: true } },
});

export const Count = meta.story({
  args: { children: 7 },
  argTypes: { children: { control: { type: "number", min: 0, step: 1 } } },
});

export const Overflow = meta.story({
  args: { children: 1420 },
  argTypes: { children: { control: { type: "number", min: 0, step: 1 } } },
});

export const Status = meta.story({
  args: { children: "New" },
  argTypes: { children: { control: "text" } },
});

interface BadgedButtonExampleProps {
  name: string;
  description: string;
  icon: ReactNode;
  badge: ReactNode;
}

function BadgedButtonExample({ name, description, icon, badge }: BadgedButtonExampleProps) {
  const [unread, setUnread] = useState(true);
  const descriptionId = useId();

  return (
    <>
      <IconButton
        aria-label={name}
        aria-describedby={unread ? descriptionId : undefined}
        color="standard"
        icon={<BadgedBox badge={unread && badge}>{icon}</BadgedBox>}
        onClick={() => setUnread(false)}
      />
      <span id={descriptionId} hidden>
        {description}
      </span>
    </>
  );
}

export const OnIcons = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 24, padding: 8, paddingInlineEnd: 32 }}>
      <BadgedButtonExample
        name="Notifications"
        description="New notification"
        icon={<MdSymbol>notifications</MdSymbol>}
        badge={<Badge />}
      />
      <BadgedButtonExample
        name="Inbox"
        description="7 unread messages"
        icon={<MdSymbol>mail</MdSymbol>}
        badge={<Badge>{7}</Badge>}
      />
      <BadgedButtonExample
        name="Chat"
        description="1,420 unread messages"
        icon={<MdSymbol>chat</MdSymbol>}
        badge={<Badge>{1420}</Badge>}
      />
      <BadgedButtonExample
        name="Updates"
        description="New update"
        icon={<MdSymbol>update</MdSymbol>}
        badge={<Badge>New</Badge>}
      />
    </div>
  ),
});

import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";

import { CollectionCreator } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Features/Collections/Creator",
  component: CollectionCreator,
  args: { creator: { name: "Alex Morgan", color: "teal" }, preview: false },
  parameters: { controls: { include: ["creator", "preview"] } },
});

export const Initial = meta.story({});

export const Picture = meta.story({
  args: { creator: { name: "Alex Morgan", avatarUrl: katLichThumbnail, color: "teal" } },
});

export const Unnamed = meta.story({ args: { creator: { name: null, color: "teal" } } });

export const Preview = meta.story({ args: { preview: true } });

import { test } from "vite-plus/test";

import { InternalLinkFab } from "#/shared/components/buttons/fab";

import { InternalLinkIconButton } from ".";

test("internal icon links retain route parameter validation", () => {
  <InternalLinkIconButton
    to="/manage/keysets/edit/$id"
    params={{ id: "example" }}
    tooltip="Edit keyset"
    icon={null}
  />;
  <InternalLinkFab
    to="/manage/keysets/edit/$id"
    params={{ id: "example" }}
    tooltip="Edit keyset"
    icon={null}
  />;
  // @ts-expect-error The edit route requires an ID.
  <InternalLinkIconButton to="/manage/keysets/edit/$id" tooltip="Edit keyset" icon={null} />;
  // @ts-expect-error The edit route requires an ID.
  <InternalLinkFab to="/manage/keysets/edit/$id" tooltip="Edit keyset" icon={null} />;
});

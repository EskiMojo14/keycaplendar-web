import BEMHelper from "react-bem-helper";

import { Avatar } from "#/shared/components/avatar";
import type { PublicProfile } from "#/shared/lib/auth/account";

import * as copy from "./copy";

const bem = BEMHelper("collection-creator");

export interface CollectionCreatorProps {
  creator: PublicProfile;
  /** Sets it apart from the text around it, to show someone how others will see them. */
  preview?: boolean;
}

/** Names who made a shared collection, exactly as its visitors see them. */
export function CollectionCreator({ creator, preview = false }: CollectionCreatorProps) {
  const name = creator.name ?? copy.unnamed;
  return (
    <p {...bem({ modifiers: { preview } })}>
      <Avatar name={name} src={creator.avatarUrl} color={creator.color} aria-hidden="true" />
      <span {...bem("name")}>{copy.createdBy(name)}</span>
    </p>
  );
}

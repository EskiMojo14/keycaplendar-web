import { keysetShareUrl } from "#/routes/(keysets)/-keyset-share-url";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { useShare } from "#/shared/components/buttons/share-button/use-share";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

export interface KeysetShareActionProps {
  keysetId: string;
  /** The set's name, used in its link and accessible label. */
  name: string;
}

function useKeysetShare({ keysetId, name }: KeysetShareActionProps) {
  const { nativeShare, sharing, share } = useShare(keysetShareUrl(keysetId, name));
  return {
    sharing,
    share: () => void share(),
    label: nativeShare ? copy.share : copy.copyLink,
    accessibleLabel: nativeShare ? copy.shareLabel(name) : copy.copyLinkLabel(name),
    icon: <MdSymbol>{nativeShare ? "share" : "content_copy"}</MdSymbol>,
  };
}

/** Shares a keyset's page, or copies its link where sharing is unavailable, with a visible label. */
export function KeysetShareButton(props: KeysetShareActionProps) {
  const { sharing, share, label, accessibleLabel, icon } = useKeysetShare(props);
  return (
    <Button icon={icon} loading={sharing} aria-label={accessibleLabel} onClick={share}>
      {label}
    </Button>
  );
}

/** Shares a keyset's page, or copies its link where sharing is unavailable, as an icon button. */
export function KeysetShareIconButton(props: KeysetShareActionProps) {
  const { sharing, share, label, accessibleLabel, icon } = useKeysetShare(props);
  return (
    <IconButton
      icon={icon}
      loading={sharing}
      tooltip={label}
      tooltipAsLabel={false}
      aria-label={accessibleLabel}
      onClick={share}
    />
  );
}

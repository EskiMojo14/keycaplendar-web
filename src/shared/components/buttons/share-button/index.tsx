import { IconButton, type IconButtonProps } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";
import { useShare } from "./use-share";

export interface ShareButtonProps extends Omit<
  IconButtonProps,
  | "icon"
  | "loading"
  | "onClick"
  | "selected"
  | "selectionSound"
  | "aria-label"
  | "aria-labelledby"
  | "tooltip"
> {
  url: string;
}

export function ShareButton({ url, tooltipAsLabel = false, ...props }: ShareButtonProps) {
  const { nativeShare, sharing, share } = useShare(url);
  const label = nativeShare ? copy.share : copy.copyLink;

  return (
    <IconButton
      {...props}
      tooltip={label}
      tooltipAsLabel={tooltipAsLabel}
      aria-label={nativeShare ? copy.shareLabel : copy.copyLinkLabel}
      loading={sharing}
      icon={nativeShare ? <MdSymbol>share</MdSymbol> : <MdSymbol>content_copy</MdSymbol>}
      onClick={() => void share()}
    />
  );
}

import { useCanGoBack, useRouter } from "@tanstack/react-router";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

export function DetailBack() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (
    <IconButton
      color="standard"
      aria-label={copy.back}
      tooltip={copy.back}
      tooltipOpts={{ placement: "bottom" }}
      icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
      onClick={() => {
        if (canGoBack) {
          router.history.back();
        } else {
          void router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
        }
      }}
    />
  );
}

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";
import { useGoBack } from "./use-go-back";

export function DetailBack() {
  const goBack = useGoBack();
  return (
    <IconButton
      color="standard"
      tooltip={copy.back}
      tooltipOpts={{ placement: "bottom" }}
      icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
      onClick={goBack}
    />
  );
}

import * as copy from "#/routes/_signed-in/my-sets/collections/-copy";
import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

export function CollectionBack() {
  return (
    <InternalLinkIconButton
      to="/my-sets/collections"
      icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
      tooltip={copy.back}
      tooltipOpts={{ placement: "bottom" }}
      color="standard"
      activeOptions={{ exact: true }}
    />
  );
}

import * as copy from "#/routes/updates/-copy";
import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

export function UpdatesBack() {
  return (
    <InternalLinkIconButton
      to="/updates"
      icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
      tooltip={copy.back}
      tooltipOpts={{ placement: "bottom" }}
      color="standard"
      activeOptions={{ exact: true }}
    />
  );
}

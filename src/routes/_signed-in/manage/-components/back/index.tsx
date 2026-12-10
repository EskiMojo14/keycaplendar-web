import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

export function ManageBack() {
  return (
    <InternalLinkIconButton
      to="/manage"
      icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
      tooltip="Back to Manage"
      tooltipAsLabel
      tooltipOpts={{ placement: "bottom" }}
      color="standard"
      activeOptions={{ exact: true }}
    />
  );
}

import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

export interface ManageBackProps {
  className?: string;
}

export function ManageBack({ className }: ManageBackProps) {
  return (
    <InternalLinkIconButton
      className={className}
      to="/manage"
      icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
      tooltip="Back to Manage"
      tooltipOpts={{ placement: "bottom" }}
      color="standard"
      activeOptions={{ exact: true }}
    />
  );
}

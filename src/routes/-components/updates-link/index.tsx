import * as copy from "#/routes/updates/-copy";
import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

/** The app bar's link to the Updates page. */
export function UpdatesLink() {
  return (
    <InternalLinkIconButton
      to="/updates"
      icon={<MdSymbol>campaign</MdSymbol>}
      tooltip={copy.title}
      tooltipOpts={{ placement: "bottom" }}
      color="standard"
    />
  );
}

import * as copy from "#/routes/updates/-copy";
import { Badge, BadgedBox } from "#/shared/components/badge";
import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

interface UpdatesLinkProps {
  /** Whether there's a post the visitor hasn't seen. */
  hasUnseen: boolean;
}

/** The app bar's link to the Updates page. */
export function UpdatesLink({ hasUnseen }: UpdatesLinkProps) {
  return (
    <InternalLinkIconButton
      to="/updates"
      icon={
        <BadgedBox badge={hasUnseen && <Badge />}>
          <MdSymbol>campaign</MdSymbol>
        </BadgedBox>
      }
      tooltip={copy.title}
      tooltipOpts={{ placement: "bottom" }}
      aria-description={hasUnseen ? copy.unseen : undefined}
      color="standard"
    />
  );
}

import * as copy from "#/routes/updates/-copy";
import { Badge, BadgedBox } from "#/shared/components/badge";
import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

interface UpdatesLinkProps {
  /** How many posts are new to the visitor, or `null` if they haven't seen any yet. */
  unseen: number | null;
}

/** The app bar's link to the Updates page. */
export function UpdatesLink({ unseen }: UpdatesLinkProps) {
  const hasUnseen = unseen !== 0;
  return (
    <InternalLinkIconButton
      to="/updates"
      icon={
        <BadgedBox badge={hasUnseen && <Badge>{unseen ?? undefined}</Badge>}>
          <MdSymbol>campaign</MdSymbol>
        </BadgedBox>
      }
      tooltip={copy.title}
      tooltipOpts={{ placement: "bottom" }}
      aria-description={hasUnseen ? copy.unseen(unseen) : undefined}
      color="standard"
    />
  );
}

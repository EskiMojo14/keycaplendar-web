import { useParams } from "@tanstack/react-router";
import BEMHelper from "react-bem-helper";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { InternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

const bem = BEMHelper("review-back");

/**
 * The review page's app bar back. Where only the open item shows, it returns
 * to the queue; where the queue shows, it returns to Manage.
 */
export function ReviewBack() {
  const open = useParams({ strict: false, select: (params) => params.type !== undefined });
  if (!open) return <ManageBack />;
  return (
    <>
      <ManageBack {...bem({ modifiers: "manage" })} />
      <InternalLinkIconButton
        {...bem({ modifiers: "queue" })}
        to="/manage/review"
        search
        icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
        tooltip={copy.back}
        tooltipOpts={{ placement: "bottom" }}
        color="standard"
        // Without exact matching, the open item's URL would mark it current.
        activeOptions={{ exact: true }}
      />
    </>
  );
}

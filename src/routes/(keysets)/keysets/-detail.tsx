import BEMHelper from "react-bem-helper";

import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { Keyset } from "#/shared/lib/keysets";

const bem = BEMHelper("keyset-detail");

interface KeysetDetailProps {
  keyset: Pick<Keyset, "id" | "profile" | "colorway" | "seed_color" | "designers">;
}

export function KeysetDetail({ keyset }: KeysetDetailProps) {
  const palette = keyset.seed_color?.slice(1);
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  return (
    <div {...bem()} data-palette={palette}>
      {palette && (
        <link rel="stylesheet" href={`/palettes/v1/${palette}.css`} precedence="palette" />
      )}
      <div {...bem("content")}>
        {designers && (
          <p
            {...bem("designer")}
            style={{ "--keyset-detail-transition": `${transitionName}-designer` }}
          >
            {designers}
          </p>
        )}
        <h2 {...bem("name")} style={{ "--keyset-detail-transition": `${transitionName}-name` }}>
          {keyset.profile} {keyset.colorway}
        </h2>
      </div>
    </div>
  );
}

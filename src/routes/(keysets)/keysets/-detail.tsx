import BEMHelper from "react-bem-helper";

import type { Keyset } from "#/shared/lib/keysets";

const bem = BEMHelper("keyset-detail");

interface KeysetDetailProps {
  keyset: Pick<Keyset, "profile" | "colorway" | "seed_color">;
}

export function KeysetDetail({ keyset }: KeysetDetailProps) {
  const palette = keyset.seed_color?.slice(1);
  return (
    <div {...bem()} data-palette={palette}>
      {palette && (
        <link rel="stylesheet" href={`/palettes/v1/${palette}.css`} precedence="palette" />
      )}
      <div {...bem("content")}>
        <h1>
          {keyset.profile} {keyset.colorway}
        </h1>
      </div>
    </div>
  );
}

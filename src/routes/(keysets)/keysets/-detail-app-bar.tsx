import { TopAppBar } from "#/shared/components/top-app-bar";
import type { TopAppBarProps } from "#/shared/components/top-app-bar";
import type { Keyset } from "#/shared/lib/keysets";

interface KeysetDetailAppBarProps extends TopAppBarProps {
  keyset: Pick<Keyset, "seed_color">;
}

export function KeysetDetailAppBar({ keyset, ...props }: KeysetDetailAppBarProps) {
  const palette = keyset.seed_color?.slice(1);
  return <TopAppBar {...props} data-palette={palette} />;
}

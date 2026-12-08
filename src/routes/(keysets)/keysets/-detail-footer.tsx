import { Footer } from "#/shared/components/footer";
import type { Keyset } from "#/shared/lib/keysets";

interface KeysetDetailFooterProps {
  keyset: Pick<Keyset, "seed_color">;
}

export function KeysetDetailFooter({ keyset }: KeysetDetailFooterProps) {
  const palette = keyset.seed_color?.slice(1);
  return (
    <div className="keyset-detail-footer" data-palette={palette}>
      <Footer />
    </div>
  );
}

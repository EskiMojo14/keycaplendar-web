import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

export const Route = createFileRoute("/_signed-in/_admin/admin/")({
  head: () => pageMetadata({ ...copy.metadata, canonicalPath: "/admin", noIndex: true }),
  staticData: { appBar: { title: copy.title } },
  component: AdminPage,
});

const adminBackdrop = materialShape("Clover4Leaf");

// oxlint-disable-next-line react/only-export-components
function AdminPage() {
  return (
    <EmptyState
      backdrop={adminBackdrop}
      icon={<MdSymbol>admin_panel_settings</MdSymbol>}
      title={copy.comingSoon}
    />
  );
}

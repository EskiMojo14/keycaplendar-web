import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

const usersBackdrop = materialShape("Pentagon");

export const Route = createFileRoute("/_signed-in/admin/users/")({
  head: () =>
    pageMetadata({
      ...copy.metadata,
      canonicalPath: "/admin/users",
      noIndex: true,
    }),
  component: UsersPage,
});

// oxlint-disable-next-line react/only-export-components
function UsersPage() {
  return (
    <EmptyState
      backdrop={usersBackdrop}
      icon={<MdSymbol>group</MdSymbol>}
      title={copy.title}
      supporting={copy.comingSoon}
    />
  );
}

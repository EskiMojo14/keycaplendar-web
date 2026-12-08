import { materialShape } from "@kyralabs/m3e-shapes";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

const backdrop = materialShape("Puffy");

export function EditorPlaceholder() {
  return (
    <EmptyState
      icon={<MdSymbol>construction</MdSymbol>}
      backdrop={backdrop}
      title={copy.title}
      supporting={copy.supporting}
    />
  );
}

import BEMHelper from "react-bem-helper";

import { ColourChip, DisplayChip } from "#/shared/components/chip";
import { MdSymbol } from "#/shared/components/symbol";
import type { KeysetDetailData } from "#/shared/lib/keysets";

import * as copy from "./copy";

const bem = BEMHelper("keyset-detail");

interface KeysetColoursProps {
  colours: KeysetDetailData["keyset_colors"];
  suspendPalette?: boolean;
}

export function KeysetColours({ colours, suspendPalette = false }: KeysetColoursProps) {
  const groups = Map.groupBy(
    colours.filter((colour) => !colour.is_generic),
    (colour) => colour.system_name,
  );
  if (groups.size === 0) return null;

  return (
    <section>
      <h2 {...bem("colours-heading")}>{copy.colours}</h2>
      {Array.from(groups, ([system, systemColours]) => (
        <section key={system} {...bem("colour-group")}>
          <h3 {...bem("colour-system")}>{system}</h3>
          <ul
            {...bem("colours", {
              copyable: systemColours.some((colour) => colour.allow_copy && colour.hex),
            })}
          >
            {systemColours.map((colour) => (
              <li key={colour.color_code}>
                {colour.hex ? (
                  <ColourChip
                    hex={colour.hex}
                    copyable={colour.allow_copy}
                    suspendPalette={suspendPalette}
                  >
                    {colour.color_code}
                  </ColourChip>
                ) : (
                  <DisplayChip
                    {...bem("unknown-colour")}
                    icon={<MdSymbol>format_color_fill</MdSymbol>}
                  >
                    {colour.color_code}
                  </DisplayChip>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

import { materialShape } from "@kyralabs/m3e-shapes";
import bem from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/data/colours/-copy";
import type { Colour, ColourSystem } from "#/routes/_signed-in/manage/data/colours/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

interface ColourSystemsListProps {
  systems: ReadonlyArray<ColourSystem>;
  onCreate: () => void;
  onEdit: (system: ColourSystem) => void;
  onDelete: (system: ColourSystem) => void;
}

interface ColourListProps {
  colours: ReadonlyArray<Colour>;
  onEdit: (colour: Colour) => void;
  onDelete: (colour: Colour) => void;
}

const listBem = bem("data-management-list");
const backdrop = materialShape("Cookie6Sided");

export function ColourSystemsList({ systems, onCreate, onEdit, onDelete }: ColourSystemsListProps) {
  if (!systems.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>palette</MdSymbol>}
        title={copy.emptyTitle}
        supporting={copy.emptyDescription}
        action={
          <Button color="outlined" onClick={onCreate}>
            {copy.createSystem}
          </Button>
        }
      />
    );
  }
  return (
    <List {...listBem()}>
      {systems.map((system) => (
        <ListItem
          key={system.name}
          supporting={copy.systemDescription(system.is_generic)}
          leading={<MdSymbol>palette</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={copy.editSystemLabel(system.name)}
                tooltipAsLabel
                disabled={system.is_generic}
                onClick={() => onEdit(system)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={copy.deleteSystemLabel(system.name)}
                tooltipAsLabel
                disabled={system.is_generic}
                onClick={() => onDelete(system)}
              />
            </>
          }
        >
          {system.name}
        </ListItem>
      ))}
    </List>
  );
}

export function ColourList({ colours, onEdit, onDelete }: ColourListProps) {
  const groups = new Map<string, Array<Colour>>();
  const extendedColorHexes = new Set<string>();
  for (const colour of colours) {
    const group = groups.get(colour.system_name) ?? [];
    group.push(colour);
    groups.set(colour.system_name, group);
    if (colour.hex) extendedColorHexes.add(colour.hex.slice(1));
  }
  return (
    <>
      {Array.from(extendedColorHexes, (hex) => (
        <link
          key={hex}
          rel="stylesheet"
          href={`/extended-colors/v1/${hex}.css`}
          precedence="extended-color"
        />
      ))}
      {Array.from(groups, ([system, items]) => (
        <section key={system} className="data-management-colour-group">
          <h3>{system}</h3>
          <List {...listBem()}>
            {items.map((colour) => (
              <ListItem
                key={colour.code}
                supporting={colour.hex ?? undefined}
                leading={
                  colour.hex ? (
                    <span
                      className="data-management-colour-swatch"
                      style={{ backgroundColor: colour.hex }}
                      aria-hidden="true"
                    />
                  ) : (
                    <MdSymbol>format_color_fill</MdSymbol>
                  )
                }
                trailing={
                  <>
                    <IconButton
                      width="narrow"
                      className={colour.hex ? "data-management-colour-edit-button" : undefined}
                      data-extended-color={colour.hex?.slice(1)}
                      icon={<MdSymbol>edit</MdSymbol>}
                      tooltip={copy.editColourLabel(system, colour.code)}
                      tooltipAsLabel
                      onClick={() => onEdit(colour)}
                    />
                    <IconButton
                      width="narrow"
                      color="outlined"
                      className="data-management-delete-button"
                      icon={<MdSymbol>delete</MdSymbol>}
                      tooltip={copy.deleteColourLabel(system, colour.code)}
                      tooltipAsLabel
                      onClick={() => onDelete(colour)}
                    />
                  </>
                }
              >
                {colour.code}
              </ListItem>
            ))}
          </List>
        </section>
      ))}
    </>
  );
}

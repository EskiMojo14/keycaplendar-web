import { materialShape } from "@kyralabs/m3e-shapes";
import { useState } from "react";
import bem from "react-bem-helper";

import { DataPagination } from "#/routes/_signed-in/manage/data/-components/pagination";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/colours/-copy";
import type { Colour, ColourSystem } from "#/routes/_signed-in/manage/data/colours/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { List, ListItem } from "#/shared/components/list";
import { useColorStyle } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";
import { Tab, TabList, TabPanel, TabPanels, Tabs } from "#/shared/components/tabs";
import { paletteLink } from "#/shared/lib/palette/palette-link";
import { sortByRainbow } from "#/shared/lib/palette/rainbow";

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
          supporting={system.is_generic ? copy.genericSystem : undefined}
          leading={<MdSymbol>palette</MdSymbol>}
          trailing={
            <>
              <IconButton
                width="narrow"
                icon={<MdSymbol>edit</MdSymbol>}
                tooltip={dataCopy.edit}
                tooltipAsLabel={false}
                aria-label={copy.editSystemLabel(system.name)}
                disabled={system.is_generic}
                onClick={() => onEdit(system)}
              />
              <IconButton
                width="narrow"
                color="outlined"
                className="data-management-delete-button"
                icon={<MdSymbol>delete</MdSymbol>}
                tooltip={dataCopy.deleteAction}
                tooltipAsLabel={false}
                aria-label={copy.deleteSystemLabel(system.name)}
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
  const [selectedSystem, setSelectedSystem] = useState("");
  const groups = Map.groupBy(colours, (colour) => colour.system_name);
  const activeSystem = groups.has(selectedSystem)
    ? selectedSystem
    : (groups.keys().next().value ?? "");
  return (
    <Tabs variant="secondary" value={activeSystem} onValueChange={setSelectedSystem}>
      <TabList aria-label={copy.systemsHeading}>
        {Array.from(groups.keys(), (system) => (
          <Tab key={system} value={system}>
            {system}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {Array.from(groups, ([system, items]) => (
          <TabPanel key={system} value={system} tabIndex={-1}>
            <div className="data-management-colour-group">
              <DataPagination items={sortByRainbow(items)}>
                {(visible) => (
                  <ColourGroupList colours={visible} onEdit={onEdit} onDelete={onDelete} />
                )}
              </DataPagination>
            </div>
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>
  );
}

function ColourGroupList({ colours, onEdit, onDelete }: ColourListProps) {
  const { colorStyle: style } = useColorStyle();
  const paletteHexes = new Set<string>();
  for (const colour of colours) {
    if (colour.hex) paletteHexes.add(colour.hex.slice(1));
  }
  return (
    <>
      {Array.from(paletteHexes, (hex) => (
        <link
          key={hex}
          rel="stylesheet"
          href={paletteLink({ primary: `#${hex}`, style }).href}
          precedence="palette"
        />
      ))}
      <List {...listBem()}>
        {colours.map((colour) => (
          <ListItem
            key={colour.code}
            // Each colour themes its own item, so its actions preview the colour.
            data-palette={
              colour.hex ? paletteLink({ primary: colour.hex, style }).selector : undefined
            }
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
                  icon={<MdSymbol>edit</MdSymbol>}
                  tooltip={dataCopy.edit}
                  tooltipAsLabel={false}
                  aria-label={copy.editColourLabel(colour.system_name, colour.code)}
                  onClick={() => onEdit(colour)}
                />
                <IconButton
                  width="narrow"
                  color="outlined"
                  className="data-management-delete-button"
                  icon={<MdSymbol>delete</MdSymbol>}
                  tooltip={dataCopy.deleteAction}
                  tooltipAsLabel={false}
                  aria-label={copy.deleteColourLabel(colour.system_name, colour.code)}
                  onClick={() => onDelete(colour)}
                />
              </>
            }
          >
            {colour.code}
          </ListItem>
        ))}
      </List>
    </>
  );
}

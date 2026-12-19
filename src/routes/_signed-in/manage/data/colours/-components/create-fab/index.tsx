import * as copy from "#/routes/_signed-in/manage/data/colours/-copy";
import { FabMenu, FabMenuItem } from "#/shared/components/buttons/fab-menu";
import { MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

// Kept apart from the forms: the route's static data renders it, which would
// otherwise put the colour picker in every page's bundle.
export function CreateColourFab() {
  const dispatch = useAppDispatch();
  const createColour = () => dispatch(modalOpened("colour"));
  const createSystem = () => dispatch(modalOpened("colourSystem"));
  return (
    <FabMenu
      color="tertiary"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      aria-label={copy.createMenu}
      mobileMenu={
        <>
          <FabMenuItem icon={<MdSymbol>format_color_fill</MdSymbol>} onClick={createColour}>
            {copy.colour}
          </FabMenuItem>
          <FabMenuItem icon={<MdSymbol>palette</MdSymbol>} onClick={createSystem}>
            {copy.system}
          </FabMenuItem>
        </>
      }
      webMenu={
        <>
          <MenuItem icon={<MdSymbol>format_color_fill</MdSymbol>} onClick={createColour}>
            {copy.colour}
          </MenuItem>
          <MenuItem icon={<MdSymbol>palette</MdSymbol>} onClick={createSystem}>
            {copy.system}
          </MenuItem>
        </>
      }
    />
  );
}

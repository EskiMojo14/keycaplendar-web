import * as copy from "#/routes/_signed-in/manage/data/manufacturers/-copy";
import { Fab } from "#/shared/components/buttons/fab";
import { MdSymbol } from "#/shared/components/symbol";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

// Kept apart from the form: the route's static data renders it, which would
// otherwise put the form in every page's bundle.
export function CreateManufacturerFab() {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={copy.create}
      onClick={() => dispatch(modalOpened("manufacturer"))}
    />
  );
}

import type { DataModal } from "#/routes/_signed-in/manage/data/-modal";
import { Fab } from "#/shared/components/buttons/fab";
import { MdSymbol } from "#/shared/components/symbol";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

interface CreateDataFabProps {
  modal: DataModal;
  label: string;
}

// Kept apart from the forms: each route's static data renders it, which would
// otherwise put them in every page's bundle.
export function CreateDataFab({ modal, label }: CreateDataFabProps) {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={label}
      onClick={() => dispatch(modalOpened(modal))}
    />
  );
}

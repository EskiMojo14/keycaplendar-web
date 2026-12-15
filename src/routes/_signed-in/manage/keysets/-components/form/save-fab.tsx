import { keysetFormId } from "#/routes/_signed-in/manage/keysets/-constants";
import { Fab } from "#/shared/components/buttons/fab";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

export const keysetSaveFab = (
  <Fab
    type="submit"
    form={keysetFormId}
    tooltip={copy.save}
    icon={<MdSymbol>save</MdSymbol>}
    color="tertiary-container"
    size="medium"
  />
);

import { useState } from "react";

import { PreferencesDialog } from "#/shared/components/prefs/dialog";

/** Opens the Preferences dialog without the application shell that owns the account menu. */
export function PreferencesAction() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Preferences
      </button>
      <PreferencesDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

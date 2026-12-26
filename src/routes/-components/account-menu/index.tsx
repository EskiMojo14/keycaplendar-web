import { useId, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Avatar } from "#/shared/components/avatar";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { lazyDialog } from "#/shared/components/lazy-dialog";
import { InternalLinkMenuItem, Menu, MenuGroup, MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import type { Account } from "#/shared/lib/auth/account";

import * as copy from "./copy";

const PreferencesDialog = lazyDialog(async () => {
  const dialog = await import("#/shared/components/prefs/dialog");
  return dialog.PreferencesDialog;
});
const accountMenuBem = BEMHelper("account-menu");

interface AccountMenuProps {
  account: Account | null;
  /** Whether a session exists whose account details have not loaded yet. */
  accountLoading?: boolean;
  signingOut?: boolean;
  /** Whether a dialog chosen from the menu is still loading. */
  dialogLoading?: boolean;
  /** Called when the user reaches for the menu, to prepare what its items open. */
  onPrepare?: () => void;
  onEditProfile: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

/**
 * The app bar's account button and menu. One menu serves every account state, so an open menu or
 * Preferences dialog, and the button that focus returns to, survive the account changing.
 */
export function AccountMenu({
  account,
  accountLoading = false,
  signingOut = false,
  dialogLoading = false,
  onPrepare,
  onEditProfile,
  onSignOut,
  onDeleteAccount,
}: AccountMenuProps) {
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [preferencesLoading, setPreferencesLoading] = useState(false);
  const identityId = useId();
  const prepare = () => {
    PreferencesDialog.preload();
    onPrepare?.();
  };

  return (
    <>
      <Menu
        align="end"
        // The trigger is a render prop, not a component type.
        // oxlint-disable-next-line react/no-unstable-nested-components
        trigger={(props) => (
          <IconButton
            {...props}
            {...accountMenuBem({ element: "action", extra: props.className })}
            color="standard"
            onPointerEnter={prepare}
            onFocus={prepare}
            tooltip={copy.label}
            tooltipOpts={{ placement: "bottom" }}
            icon={
              account ? (
                <Avatar
                  name={account.name}
                  src={account.avatarUrl}
                  color={account.metadata.avatar_color}
                  size="small"
                />
              ) : (
                <MdSymbol>settings_account_box</MdSymbol>
              )
            }
            loading={(account !== null && signingOut) || dialogLoading || preferencesLoading}
          />
        )}
      >
        <MenuGroup aria-labelledby={account ? identityId : undefined}>
          {account && (
            <div {...accountMenuBem({ element: "identity" })} id={identityId}>
              <div {...accountMenuBem({ element: "name" })}>{account.name}</div>
              {account.email && (
                <div {...accountMenuBem({ element: "email" })}>{account.email}</div>
              )}
            </div>
          )}
          <MenuItem
            icon={<MdSymbol>settings</MdSymbol>}
            aria-haspopup="dialog"
            onClick={() => setPreferencesOpen(true)}
          >
            {copy.preferences}
          </MenuItem>
          {!account && !accountLoading && (
            <InternalLinkMenuItem to="/sign-in" icon={<MdSymbol>login</MdSymbol>}>
              {copy.signIn}
            </InternalLinkMenuItem>
          )}
          {account && (
            <MenuItem
              icon={<MdSymbol>edit</MdSymbol>}
              aria-haspopup="dialog"
              disabled={signingOut}
              onClick={onEditProfile}
            >
              {copy.editProfile}
            </MenuItem>
          )}
        </MenuGroup>
        {account && (
          <MenuGroup aria-label={copy.manageGroup}>
            <MenuItem icon={<MdSymbol>logout</MdSymbol>} disabled={signingOut} onClick={onSignOut}>
              {copy.signOut}
            </MenuItem>
            <MenuItem
              {...accountMenuBem({ element: "delete" })}
              icon={<MdSymbol>person_remove</MdSymbol>}
              aria-haspopup="dialog"
              disabled={signingOut}
              onClick={onDeleteAccount}
            >
              {copy.deleteAccount}
            </MenuItem>
          </MenuGroup>
        )}
      </Menu>
      <PreferencesDialog
        open={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
        onLoadingChange={setPreferencesLoading}
      />
    </>
  );
}

import { useLayoutEffect, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/_admin/users/-copy";
import { Avatar } from "#/shared/components/avatar";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { useConfirm } from "#/shared/components/confirm/context";
import { ExpandableListItem, List, ListItem } from "#/shared/components/list";
import { useColorStyle } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import type { AutocompleteFieldOption } from "#/shared/components/text-field/autocomplete-field";
import type { ExtendedColor } from "#/shared/constants/colors";
import { usePrepareSoundEffect } from "#/shared/lib/feedback/sounds";
import { dateTime } from "#/shared/lib/intl/dates";
import { harmonizedColorsHref, paletteLink } from "#/shared/lib/palette/palette-link";

import { useAvatarPaletteSeed } from "./avatar-palette";

const userItemBem = BEMHelper("admin-user-item");

export interface AdminUser {
  id: string;
  name?: string | null;
  email: string | null;
  avatarUrl?: string;
  avatarColor?: ExtendedColor;
  /** Whether the user has chosen their own display name or picture. */
  hasCustomProfile: boolean;
  createdAt: string | null;
  lastSignInAt: string | null;
  isAdmin: boolean;
  isEditor: boolean;
  designerUsername: string | null;
}

export interface AdminUserDraft {
  isEditor: boolean;
  designerUsername: string | null;
}

interface AdminUserItemProps {
  user: AdminUser;
  draft: AdminUserDraft;
  designers: ReadonlyArray<AutocompleteFieldOption>;
  onChange: (draft: AdminUserDraft) => void;
  onAdminChange: (isAdmin: boolean) => void;
  onDelete: () => void;
  onResetProfile: () => void;
  isCurrentUser?: boolean;
  saving?: boolean;
  open?: boolean;
}

interface EditorConfirmation {
  userId: string;
  isEditor: boolean;
  controller: AbortController;
}

export function AdminUserItem({
  user,
  draft,
  designers,
  onChange,
  onAdminChange,
  onDelete,
  onResetProfile,
  isCurrentUser = false,
  saving = false,
  open,
}: AdminUserItemProps) {
  const [detailsMounted, setDetailsMounted] = useState(open ?? false);
  const confirm = useConfirm();
  const prepareSoundEffect = usePrepareSoundEffect();
  const avatarPalette = useAvatarPaletteSeed(user.avatarUrl, user.avatarColor);
  const editorTooltipRef = useRef<HTMLDivElement>(null);
  const editorConfirmation = useRef<EditorConfirmation | null>(null);
  const adminConfirmation = useRef<{
    userId: string;
    isAdmin: boolean;
    controller: AbortController;
  } | null>(null);
  const deleteConfirmation = useRef<{ userId: string; controller: AbortController } | null>(null);
  const resetConfirmation = useRef<{ userId: string; controller: AbortController } | null>(null);
  const latest = useRef({
    user,
    draft,
    saving,
    isCurrentUser,
    onChange,
    onAdminChange,
    onDelete,
    onResetProfile,
  });
  const name = user.name?.trim() || undefined;
  const email = user.email?.trim() || undefined;
  let displayName = email ?? copy.userItem.noEmail;
  let supporting: string | undefined;
  if (name && name !== email) {
    displayName = name;
    supporting = email ?? copy.userItem.noEmail;
  }

  useLayoutEffect(() => {
    latest.current = {
      user,
      draft,
      saving,
      isCurrentUser,
      onChange,
      onAdminChange,
      onDelete,
      onResetProfile,
    };
    const pending = editorConfirmation.current;
    if (
      pending &&
      (pending.userId !== user.id || pending.isEditor !== draft.isEditor || user.isAdmin || saving)
    ) {
      pending.controller.abort();
    }
    const pendingDelete = deleteConfirmation.current;
    if (pendingDelete && (pendingDelete.userId !== user.id || saving)) {
      pendingDelete.controller.abort();
    }
    const pendingReset = resetConfirmation.current;
    if (pendingReset && (pendingReset.userId !== user.id || saving || !user.hasCustomProfile)) {
      pendingReset.controller.abort();
    }
    const pendingAdmin = adminConfirmation.current;
    if (
      pendingAdmin &&
      (pendingAdmin.userId !== user.id ||
        pendingAdmin.isAdmin !== user.isAdmin ||
        saving ||
        isCurrentUser)
    ) {
      pendingAdmin.controller.abort();
    }
  }, [user, draft, saving, isCurrentUser, onChange, onAdminChange, onDelete, onResetProfile]);

  async function confirmProfileReset() {
    if (resetConfirmation.current) return;
    const pending = { userId: user.id, controller: new AbortController() };
    resetConfirmation.current = pending;
    const confirmed = await confirm({
      heroIcon: <MdSymbol>restart_alt</MdSymbol>,
      title: copy.userItem.resetProfile.title(displayName),
      description: copy.userItem.resetProfile.description,
      confirmLabel: copy.userItem.resetProfile.label,
      destructive: true,
      signal: pending.controller.signal,
    });
    if (resetConfirmation.current === pending) resetConfirmation.current = null;
    const current = latest.current;
    if (
      confirmed &&
      !pending.controller.signal.aborted &&
      current.user.id === pending.userId &&
      current.user.hasCustomProfile &&
      !current.saving
    ) {
      current.onResetProfile();
    }
  }

  async function confirmAdminChange() {
    if (adminConfirmation.current) return;
    prepareSoundEffect();
    const pending = { userId: user.id, isAdmin: user.isAdmin, controller: new AbortController() };
    adminConfirmation.current = pending;
    const grant = !pending.isAdmin;
    const action = grant ? copy.userItem.adminAccess.grant : copy.userItem.adminAccess.remove;
    const confirmed = await confirm({
      heroIcon: <MdSymbol>admin_panel_settings</MdSymbol>,
      title: action.title(displayName),
      description: action.description,
      confirmLabel: action.label,
      destructive: !grant,
      signal: pending.controller.signal,
    });
    if (adminConfirmation.current === pending) adminConfirmation.current = null;
    const current = latest.current;
    if (
      confirmed &&
      !pending.controller.signal.aborted &&
      current.user.id === pending.userId &&
      current.user.isAdmin === pending.isAdmin &&
      !current.isCurrentUser &&
      !current.saving
    ) {
      current.onAdminChange(grant);
    }
  }

  async function confirmDeletion() {
    if (deleteConfirmation.current) return;
    const pending = { userId: user.id, controller: new AbortController() };
    deleteConfirmation.current = pending;
    const confirmed = await confirm({
      heroIcon: <MdSymbol>person_remove</MdSymbol>,
      title: copy.userItem.delete.title(displayName),
      description: copy.userItem.delete.description(email !== displayName ? email : undefined),
      confirmLabel: copy.userItem.delete.label,
      destructive: true,
      signal: pending.controller.signal,
    });
    if (deleteConfirmation.current === pending) deleteConfirmation.current = null;
    const current = latest.current;
    if (
      confirmed &&
      !pending.controller.signal.aborted &&
      current.user.id === pending.userId &&
      !current.saving
    ) {
      current.onDelete();
    }
  }

  async function confirmEditorChange() {
    if (editorConfirmation.current) return;
    prepareSoundEffect();
    editorTooltipRef.current?.hidePopover();
    const pending = {
      userId: user.id,
      isEditor: draft.isEditor,
      controller: new AbortController(),
    };
    editorConfirmation.current = pending;
    const grant = !pending.isEditor;
    const confirmed = await confirm({
      heroIcon: grant ? <MdSymbol>edit</MdSymbol> : <MdSymbol>edit_off</MdSymbol>,
      title: grant
        ? copy.userItem.editorAccess.grant.title(displayName)
        : copy.userItem.editorAccess.remove.title(displayName),
      description: grant
        ? copy.userItem.editorAccess.grant.description
        : copy.userItem.editorAccess.remove.description,
      confirmLabel: grant
        ? copy.userItem.editorAccess.grant.label
        : copy.userItem.editorAccess.remove.label,
      signal: pending.controller.signal,
    });
    if (editorConfirmation.current === pending) editorConfirmation.current = null;
    const current = latest.current;
    if (
      !confirmed ||
      pending.controller.signal.aborted ||
      current.user.id !== pending.userId ||
      current.user.isAdmin ||
      current.saving ||
      current.draft.isEditor !== pending.isEditor
    ) {
      return;
    }
    current.onChange({ ...current.draft, isEditor: grant });
  }

  let noDesignerValue = "__none__";
  while (designers.some((option) => option.value === noDesignerValue)) noDesignerValue += "_";
  const designerOptions = [
    { value: noDesignerValue, label: copy.userItem.designer.none },
    ...designers,
  ];
  const { colorStyle: style } = useColorStyle();
  const palette = avatarPalette && paletteLink({ primary: avatarPalette.seed, style });
  const containerProps = {
    "data-palette": palette?.selector,
    style: { "--user-transition-name": `user-${user.id}` },
  };
  return (
    <ExpandableListItem
      {...userItemBem()}
      containerProps={containerProps}
      open={open}
      onToggle={(event) => {
        if (event.target === event.currentTarget && event.currentTarget.open) {
          setDetailsMounted(true);
        }
      }}
      threeLine={user.isAdmin || user.isEditor}
      overline={
        user.isAdmin
          ? copy.userItem.adminLabel
          : user.isEditor
            ? copy.userItem.editorLabel
            : undefined
      }
      leading={
        <Avatar
          name={displayName}
          src={user.avatarUrl}
          color={user.avatarColor}
          aria-hidden="true"
        />
      }
      headline={displayName}
      supporting={supporting}
      trailingAction={
        <IconButton
          width="narrow"
          color="outlined"
          tooltip={copy.userItem.editorAccess.tooltip}
          tooltipAsLabel={false}
          aria-label={copy.userItem.editorAccess.label(displayName)}
          aria-description={
            draft.isEditor
              ? copy.userItem.editorAccess.remove.label
              : copy.userItem.editorAccess.grant.label
          }
          popoverRef={editorTooltipRef}
          selected={draft.isEditor}
          selectionSound={false}
          disabled={saving || user.isAdmin}
          onClick={() => void confirmEditorChange()}
          icon={draft.isEditor ? <MdSymbol>edit</MdSymbol> : <MdSymbol>edit_off</MdSymbol>}
        />
      }
    >
      {palette && <link rel="stylesheet" href={palette.href} precedence="palette" />}
      {/* Only the coloured initial uses harmonised colours; an avatar image hides it. */}
      {avatarPalette && !avatarPalette.fromImage && (
        <link
          rel="stylesheet"
          href={harmonizedColorsHref({ primary: avatarPalette.seed, style })}
          precedence="palette"
        />
      )}
      {(detailsMounted || open) && (
        <List aria-label={copy.userItem.detailsLabel(displayName)}>
          <ListItem
            leading={<MdSymbol>calendar_today</MdSymbol>}
            supporting={
              user.createdAt ? (
                <time dateTime={user.createdAt}>
                  {copy.userItem.timestampUtc(dateTime.format(new Date(user.createdAt)))}
                </time>
              ) : (
                copy.userItem.created.unavailable
              )
            }
          >
            {copy.userItem.created.label}
          </ListItem>
          <ListItem
            leading={<MdSymbol>login</MdSymbol>}
            supporting={
              user.lastSignInAt ? (
                <time dateTime={user.lastSignInAt}>
                  {copy.userItem.timestampUtc(dateTime.format(new Date(user.lastSignInAt)))}
                </time>
              ) : (
                copy.userItem.lastSignIn.never
              )
            }
          >
            {copy.userItem.lastSignIn.label}
          </ListItem>
          <li {...userItemBem({ element: "designer" })}>
            <AutocompleteField
              variant="outlined"
              label={copy.userItem.designer.label}
              leadingIcon={<MdSymbol>brush</MdSymbol>}
              supportingText={copy.userItem.designer.description}
              options={designerOptions}
              value={draft.designerUsername ?? noDesignerValue}
              aria-disabled={saving}
              onValueChange={(designerUsername) =>
                onChange({
                  ...draft,
                  designerUsername:
                    !designerUsername || designerUsername === noDesignerValue
                      ? null
                      : designerUsername,
                })
              }
            />
          </li>
          <li {...userItemBem({ element: "actions" })}>
            <Button
              color="tonal"
              aria-label={copy.userItem.adminAccess.accessibleLabel(displayName)}
              selected={user.isAdmin}
              selectionSound={false}
              disabled={saving || isCurrentUser}
              onClick={() => void confirmAdminChange()}
              icon={<MdSymbol>admin_panel_settings</MdSymbol>}
            >
              {copy.userItem.adminAccess.label}
            </Button>
            <Button
              color="outlined"
              aria-label={copy.userItem.resetProfile.accessibleLabel(displayName)}
              disabled={saving || !user.hasCustomProfile}
              onClick={() => void confirmProfileReset()}
              icon={<MdSymbol>restart_alt</MdSymbol>}
            >
              {copy.userItem.resetProfile.label}
            </Button>
            <Button
              {...userItemBem({ element: "delete" })}
              color="outlined"
              aria-label={copy.userItem.delete.accessibleLabel(displayName)}
              disabled={saving}
              onClick={() => void confirmDeletion()}
              icon={<MdSymbol>person_remove</MdSymbol>}
            >
              {copy.userItem.delete.label}
            </Button>
          </li>
        </List>
      )}
    </ExpandableListItem>
  );
}

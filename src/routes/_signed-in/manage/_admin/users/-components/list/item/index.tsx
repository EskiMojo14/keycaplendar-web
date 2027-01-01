import { useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/_admin/users/-copy";
import { Avatar } from "#/shared/components/avatar";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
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
import { useGuardedConfirm } from "./use-guarded-confirm";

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
  const prepareSoundEffect = usePrepareSoundEffect();
  const avatarPalette = useAvatarPaletteSeed(user.avatarUrl, user.avatarColor);
  const editorTooltipRef = useRef<HTMLDivElement>(null);
  const name = user.name?.trim() || undefined;
  const email = user.email?.trim() || undefined;
  let displayName = email ?? copy.userItem.noEmail;
  let supporting: string | undefined;
  if (name && name !== email) {
    displayName = name;
    supporting = email ?? copy.userItem.noEmail;
  }

  const confirmProfileReset = useGuardedConfirm({
    guard: JSON.stringify([user.id, saving, user.hasCustomProfile]),
    onConfirm: onResetProfile,
  });
  const confirmAdminChange = useGuardedConfirm({
    guard: JSON.stringify([user.id, saving, user.isAdmin, isCurrentUser]),
    onConfirm: () => onAdminChange(!user.isAdmin),
  });
  const confirmDeletion = useGuardedConfirm({
    guard: JSON.stringify([user.id, saving]),
    onConfirm: onDelete,
  });
  const confirmEditorChange = useGuardedConfirm({
    guard: JSON.stringify([user.id, saving, user.isAdmin, draft.isEditor]),
    onConfirm: () => onChange({ ...draft, isEditor: !draft.isEditor }),
  });

  function requestProfileReset() {
    void confirmProfileReset({
      heroIcon: <MdSymbol>restart_alt</MdSymbol>,
      title: copy.userItem.resetProfile.title(displayName),
      description: copy.userItem.resetProfile.description,
      confirmLabel: copy.userItem.resetProfile.label,
      destructive: true,
    });
  }

  function requestAdminChange() {
    prepareSoundEffect();
    const action = user.isAdmin
      ? copy.userItem.adminAccess.remove
      : copy.userItem.adminAccess.grant;
    void confirmAdminChange({
      heroIcon: <MdSymbol>admin_panel_settings</MdSymbol>,
      title: action.title(displayName),
      description: action.description,
      confirmLabel: action.label,
      destructive: user.isAdmin,
    });
  }

  function requestDeletion() {
    void confirmDeletion({
      heroIcon: <MdSymbol>person_remove</MdSymbol>,
      title: copy.userItem.delete.title(displayName),
      description: copy.userItem.delete.description(email !== displayName ? email : undefined),
      confirmLabel: copy.userItem.delete.label,
      destructive: true,
    });
  }

  function requestEditorChange() {
    prepareSoundEffect();
    editorTooltipRef.current?.hidePopover();
    const action = draft.isEditor
      ? copy.userItem.editorAccess.remove
      : copy.userItem.editorAccess.grant;
    void confirmEditorChange({
      heroIcon: draft.isEditor ? <MdSymbol>edit_off</MdSymbol> : <MdSymbol>edit</MdSymbol>,
      title: action.title(displayName),
      description: action.description,
      confirmLabel: action.label,
    });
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
          onClick={requestEditorChange}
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
              onClick={requestAdminChange}
              icon={<MdSymbol>admin_panel_settings</MdSymbol>}
            >
              {copy.userItem.adminAccess.label}
            </Button>
            <Button
              color="outlined"
              aria-label={copy.userItem.resetProfile.accessibleLabel(displayName)}
              disabled={saving || !user.hasCustomProfile}
              onClick={requestProfileReset}
              icon={<MdSymbol>restart_alt</MdSymbol>}
            >
              {copy.userItem.resetProfile.label}
            </Button>
            <Button
              {...userItemBem({ element: "delete" })}
              color="outlined"
              aria-label={copy.userItem.delete.accessibleLabel(displayName)}
              disabled={saving}
              onClick={requestDeletion}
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

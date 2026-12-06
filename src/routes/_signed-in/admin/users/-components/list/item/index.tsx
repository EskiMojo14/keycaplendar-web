import { useLayoutEffect, useRef } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/admin/users/-copy";
import { Avatar } from "#/shared/components/avatar";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { useConfirm } from "#/shared/components/confirm/context";
import { ExpandableListItem, List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import type { AutocompleteFieldOption } from "#/shared/components/text-field/autocomplete-field";
import type { ExtendedColor } from "#/shared/constants/colors";

const userItemBem = BEMHelper("admin-user-item");
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export interface AdminUser {
  id: string;
  name?: string | null;
  email: string | null;
  avatarUrl?: string;
  avatarColor?: ExtendedColor;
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
  saving = false,
  open,
}: AdminUserItemProps) {
  const confirm = useConfirm();
  const editorTooltipRef = useRef<HTMLDivElement>(null);
  const editorConfirmation = useRef<EditorConfirmation | null>(null);
  const latest = useRef({ user, draft, saving, onChange });
  const name = user.name?.trim() || undefined;
  const email = user.email?.trim() || undefined;
  let displayName = email ?? copy.userItem.noEmail;
  let supporting: string | undefined;
  if (name && name !== email) {
    displayName = name;
    supporting = email ?? copy.userItem.noEmail;
  }

  useLayoutEffect(() => {
    latest.current = { user, draft, saving, onChange };
    const pending = editorConfirmation.current;
    if (
      pending &&
      (pending.userId !== user.id || pending.isEditor !== draft.isEditor || user.isAdmin || saving)
    ) {
      pending.controller.abort();
    }
  }, [user, draft, saving, onChange]);

  async function confirmEditorChange() {
    if (editorConfirmation.current) return;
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
  const containerStyle = { "--user-transition-name": `user-${user.id}` };
  return (
    <ExpandableListItem
      {...userItemBem()}
      containerStyle={containerStyle}
      open={open}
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
        !user.isAdmin && (
          <IconButton
            width="narrow"
            color="outlined"
            aria-label={copy.userItem.editorAccess.label(displayName)}
            tooltip={
              draft.isEditor
                ? copy.userItem.editorAccess.remove.label
                : copy.userItem.editorAccess.grant.label
            }
            popoverRef={editorTooltipRef}
            selected={draft.isEditor}
            disabled={saving}
            onClick={() => void confirmEditorChange()}
            icon={draft.isEditor ? <MdSymbol>edit</MdSymbol> : <MdSymbol>edit_off</MdSymbol>}
          />
        )
      }
    >
      <List aria-label={copy.userItem.detailsLabel(displayName)}>
        <ListItem
          leading={<MdSymbol>calendar_today</MdSymbol>}
          supporting={
            user.createdAt ? (
              <time dateTime={user.createdAt}>
                {copy.userItem.timestampUtc(dateFormatter.format(new Date(user.createdAt)))}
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
                {copy.userItem.timestampUtc(dateFormatter.format(new Date(user.lastSignInAt)))}
              </time>
            ) : (
              copy.userItem.lastSignIn.never
            )
          }
        >
          {copy.userItem.lastSignIn.label}
        </ListItem>
        {user.isAdmin && (
          <ListItem
            leading={<MdSymbol>admin_panel_settings</MdSymbol>}
            supporting={copy.userItem.adminAccess.description}
          >
            {copy.userItem.adminAccess.label}
          </ListItem>
        )}
        <li {...userItemBem({ element: "designer" })}>
          <AutocompleteField
            label={copy.userItem.designer.label}
            leadingIcon={<MdSymbol>brush</MdSymbol>}
            supportingText={copy.userItem.designer.description}
            options={designerOptions}
            value={draft.designerUsername ?? noDesignerValue}
            disabled={saving}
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
      </List>
    </ExpandableListItem>
  );
}

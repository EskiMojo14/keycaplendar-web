import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense } from "react";
import bem from "react-bem-helper";

import { AdminUserItem } from "#/routes/_signed-in/admin/users/-components/list/item";
import type {
  AdminUser,
  AdminUserDraft,
} from "#/routes/_signed-in/admin/users/-components/list/item";
import * as copy from "#/routes/_signed-in/admin/users/-copy";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state/index.tsx";
import { List } from "#/shared/components/list";
import { LoadingPlaceholder } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import type { AutocompleteFieldOption } from "#/shared/components/text-field/autocomplete-field";
import { showSnackbar } from "#/shared/lib/snackbar";
import type { createClient } from "#/shared/lib/supabase";
import { useAppDispatch } from "#/shared/store/hooks";

import {
  adminDesignerOptions,
  adminDesignersKey,
  adminUsersKey,
  adminUsersOptions,
} from "./queries";

const listBem = bem("users-list");

const usersBackdrop = materialShape("Pentagon");

const routeApi = getRouteApi("/_signed-in/admin/users/");

export function UserList() {
  const { sortBy, sortDir, query = "", filter } = routeApi.useSearch();
  const { supabase, account } = routeApi.useRouteContext();
  const roles = [...(filter ?? [])].toSorted();
  if (!account) throw new Error("An account is required to list users.");
  const filters = { accountId: account.id, query, roles, sortBy, sortDir };
  const resetKey = JSON.stringify(filters);
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => resetKey}
          onCatch={(error) => console.error("Could not load users.", error)}
          errorComponent={UserListError}
        >
          <Suspense fallback={<LoadingPlaceholder label={copy.list.loading} />}>
            <UserListResults supabase={supabase} filters={filters} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function UserListError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={usersBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.list.errorTitle}
      supporting={<span role="alert">{copy.list.errorDescription}</span>}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.list.retry}
        </Button>
      }
    />
  );
}

interface UserListResultsProps {
  supabase: ReturnType<typeof createClient>;
  filters: Parameters<typeof adminUsersOptions>[1];
}

function UserListResults({ supabase, filters }: UserListResultsProps) {
  const usersQuery = useSuspenseInfiniteQuery(adminUsersOptions(supabase, filters));
  const designersQuery = useSuspenseQuery(adminDesignerOptions(supabase, filters.accountId));
  const users = usersQuery.data.pages.flatMap((page) => page.users);

  return (
    <div {...listBem()}>
      {!users.length ? (
        <EmptyState
          backdrop={usersBackdrop}
          icon={<MdSymbol>group_off</MdSymbol>}
          title={copy.emptyState.title}
          supporting={copy.emptyState.description}
        />
      ) : (
        <List aria-label={copy.title}>
          {users.map((user) => {
            const item: AdminUser = {
              id: user.id,
              name: user.name,
              email: user.email,
              avatarUrl: user.avatar_url ?? undefined,
              avatarColor: user.avatar_color ?? undefined,
              createdAt: user.created_at,
              lastSignInAt: user.last_sign_in_at,
              isAdmin: user.is_admin,
              isEditor: user.is_editor,
              designerUsername: user.designer_username,
            };
            const designers = designersQuery.data
              .filter((designer) => !designer.auth_user_id || designer.auth_user_id === user.id)
              .map((designer) => ({ value: designer.username, label: designer.username }));
            return <UserRow key={item.id} user={item} designers={designers} supabase={supabase} />;
          })}
        </List>
      )}
      {usersQuery.isFetchNextPageError && <p role="alert">{copy.list.moreError}</p>}
      {usersQuery.hasNextPage && (
        <Button
          color="outlined"
          loading={usersQuery.isFetchingNextPage}
          onClick={() => void usersQuery.fetchNextPage()}
        >
          {usersQuery.isFetchNextPageError ? copy.list.retry : copy.list.loadMore}
        </Button>
      )}
    </div>
  );
}

interface UserRowProps {
  user: AdminUser;
  designers: ReadonlyArray<AutocompleteFieldOption>;
  supabase: ReturnType<typeof createClient>;
}

function UserRow({ user, designers, supabase }: UserRowProps) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const mutation = useMutation({
    mutationFn: async (draft: AdminUserDraft) => {
      if (draft.isEditor !== user.isEditor) {
        const action = draft.isEditor ? "grant_editor" : "revoke_editor";
        const { error } = await supabase.rpc(action, { target_user_id: user.id });
        if (error) throw error;
      } else if (draft.designerUsername !== user.designerUsername) {
        const { error } = await supabase.rpc("admin_set_user_designer", {
          p_user_id: user.id,
          ...(draft.designerUsername !== null && { p_designer_username: draft.designerUsername }),
        });
        if (error) throw error;
      }
    },
    onError: (error) => {
      console.error("Could not update user access.", error);
      dispatch(showSnackbar({ message: copy.list.saveError, sound: "error" }));
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminUsersKey }),
        queryClient.invalidateQueries({ queryKey: adminDesignersKey }),
      ]);
    },
  });
  return (
    <AdminUserItem
      user={user}
      draft={{ isEditor: user.isEditor, designerUsername: user.designerUsername }}
      designers={designers}
      saving={mutation.isPending}
      onChange={(draft) => mutation.mutate(draft)}
    />
  );
}

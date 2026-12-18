import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import {
  CatchBoundary,
  getRouteApi,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, useEffect } from "react";
import bem from "react-bem-helper";

import { AdminUserItem } from "#/routes/_signed-in/manage/_admin/users/-components/list/item";
import type {
  AdminUser,
  AdminUserDraft,
} from "#/routes/_signed-in/manage/_admin/users/-components/list/item";
import * as copy from "#/routes/_signed-in/manage/_admin/users/-copy";
import { getAllDesigners } from "#/routes/_signed-in/manage/data/designers/-query";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { List } from "#/shared/components/list";
import { LoadingPlaceholder } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import type { AutocompleteFieldOption } from "#/shared/components/text-field/autocomplete-field";
import { deleteUserFn, getCurrentAccount } from "#/shared/lib/auth";
import { avatarStorageUrl } from "#/shared/lib/auth/account";
import { resetUserProfileFn } from "#/shared/lib/auth/profile";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";
import { getPreferences } from "#/shared/lib/preferences";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient } from "#types/supabase";

import {
  adminDesignerOptions,
  adminDesignersKey,
  adminUsersKey,
  adminUsersOptions,
  normalizeUserListFilters,
} from "./queries";
import type { AdminUsersPage } from "./queries";

const listBem = bem("users-list");

const usersBackdrop = materialShape("Pentagon");

const routeApi = getRouteApi("/_signed-in/manage/_admin/users/");

export function UserList() {
  const search = routeApi.useSearch();
  const { supabase, account } = routeApi.useRouteContext();
  const filters = {
    accountId: account.id,
    ...normalizeUserListFilters(search),
  };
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
  supabase: AppSupabaseClient;
  filters: Parameters<typeof adminUsersOptions>[1];
}

function UserListResults({ supabase, filters }: UserListResultsProps) {
  const usersQuery = useSuspenseInfiniteQuery(adminUsersOptions(supabase, filters));
  const designersQuery = useSuspenseQuery(adminDesignerOptions(supabase, filters.accountId));
  const users = usersQuery.data.pages.flatMap((page) => page.users);

  useQueryErrorSnackbar(
    usersQuery.isRefetchError,
    usersQuery.errorUpdatedAt,
    copy.list.refreshUsersError,
    usersQuery.refetch,
  );
  useQueryErrorSnackbar(
    designersQuery.isRefetchError,
    designersQuery.errorUpdatedAt,
    copy.list.refreshDesignersError,
    designersQuery.refetch,
  );
  useQueryErrorSnackbar(
    usersQuery.isFetchNextPageError,
    usersQuery.errorUpdatedAt,
    copy.list.moreError,
    usersQuery.fetchNextPage,
  );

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
              avatarUrl: user.avatar_path
                ? avatarStorageUrl(user.avatar_path)
                : (user.avatar_url ?? undefined),
              avatarColor: user.avatar_color ?? undefined,
              hasCustomProfile: user.has_custom_profile ?? false,
              createdAt: user.created_at,
              lastSignInAt: user.last_sign_in_at,
              isAdmin: user.is_admin,
              isEditor: user.is_editor,
              designerUsername: user.designer_username,
            };
            const designers = designersQuery.data
              .filter((designer) => !designer.auth_user_id || designer.auth_user_id === user.id)
              .map((designer) => ({ value: designer.username, label: designer.username }));
            return (
              <UserRow
                key={item.id}
                user={item}
                designers={designers}
                supabase={supabase}
                accountId={filters.accountId}
              />
            );
          })}
        </List>
      )}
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

function useQueryErrorSnackbar(
  failed: boolean,
  errorUpdatedAt: number,
  message: string,
  retry: () => Promise<unknown>,
) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!failed) return undefined;
    const id = dispatch(
      showSnackbar({
        message,
        sound: "error",
        action: { label: copy.list.retry, onClick: () => void retry() },
      }),
    );
    return () => {
      dispatch(snackbarDismissed(id));
    };
    // A failed retry needs a fresh notification even if the query stays in error.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [dispatch, failed, errorUpdatedAt, message, retry]);
}

/** Invalidates the user list and the designer queries that a user's editor access affects. */
async function invalidateUsersAndDesigners(queryClient: QueryClient, supabase: AppSupabaseClient) {
  await promiseAllKeyed({
    users: queryClient.invalidateQueries({ queryKey: adminUsersKey }),
    adminDesigners: queryClient.invalidateQueries({ queryKey: adminDesignersKey }),
    designers: queryClient.invalidateQueries({ queryKey: getAllDesigners(supabase).queryKey }),
  });
}

interface UserRowProps {
  user: AdminUser;
  designers: ReadonlyArray<AutocompleteFieldOption>;
  supabase: AppSupabaseClient;
  accountId: string;
}

function UserRow({ user, designers, supabase, accountId }: UserRowProps) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const deleteUser = useServerFn(deleteUserFn);
  const resetUserProfile = useServerFn(resetUserProfileFn);
  const dispatch = useAppDispatch();
  const playSoundEffect = useSoundEffect();
  const mutation = useMutation({
    mutationFn: async (draft: AdminUserDraft) => {
      if (draft.isEditor !== user.isEditor) {
        const action = draft.isEditor ? "grant_editor" : "revoke_editor";
        const { error } = await supabase.rpc(action, { target_user_id: user.id });
        if (error) throw error;
        return draft.isEditor ? "toggleOn" : "toggleOff";
      } else if (draft.designerUsername !== user.designerUsername) {
        const { error } = await supabase.rpc("admin_set_user_designer", {
          p_user_id: user.id,
          ...(draft.designerUsername !== null && { p_designer_username: draft.designerUsername }),
        });
        if (error) throw error;
      }
      return null;
    },
    onSuccess: (sound) => {
      if (sound) playSoundEffect(sound);
    },
    onError: (error) => {
      console.error("Could not update user access.", error);
      dispatch(showSnackbar({ message: copy.list.saveError, sound: "error" }));
    },
    onSettled: async () => {
      await invalidateUsersAndDesigners(queryClient, supabase);
    },
  });
  const deletion = useMutation({
    mutationFn: () => deleteUser({ data: { userId: user.id } }),
    onSuccess: async (result) => {
      if (result.status === "last-admin") {
        dispatch(showSnackbar({ message: copy.list.lastAdminError, sound: "error" }));
        return;
      }
      if (user.id === accountId) {
        const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
        if (signOutError)
          console.warn("Could not clear the deleted account's session.", signOutError);
        queryClient.removeQueries({ queryKey: getCurrentAccount().queryKey });
        queryClient.removeQueries({ queryKey: getPreferences().queryKey });
        dispatch(showSnackbar({ message: copy.list.deleted }));
        try {
          await router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
          await router.invalidate();
        } catch (error) {
          console.error("Could not refresh navigation after deleting the account.", error);
          window.location.assign("/");
        }
        return;
      }
      await queryClient.cancelQueries({ queryKey: adminUsersKey });
      queryClient.setQueriesData<InfiniteData<AdminUsersPage>>(
        { queryKey: adminUsersKey },
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              users: page.users.filter((item) => item.id !== user.id),
            })),
          },
      );
      dispatch(showSnackbar({ message: copy.list.deleted }));
      await invalidateUsersAndDesigners(queryClient, supabase);
    },
    onError: (error) => {
      console.error("Could not delete the user.", error);
      dispatch(showSnackbar({ message: copy.list.deleteError, sound: "error" }));
    },
  });
  const profileReset = useMutation({
    mutationFn: () => resetUserProfile({ data: { userId: user.id } }),
    onSuccess: async () => {
      dispatch(showSnackbar({ message: copy.list.profileReset, sound: "none" }));
      await queryClient.invalidateQueries({ queryKey: adminUsersKey });
      if (user.id === accountId) {
        await queryClient.invalidateQueries({
          queryKey: getCurrentAccount().queryKey,
          refetchType: "none",
        });
        await router.invalidate();
      }
    },
    onError: (error) => {
      console.error("Could not reset the profile.", error);
      dispatch(showSnackbar({ message: copy.list.resetProfileError, sound: "error" }));
    },
  });
  const adminAccess = useMutation({
    mutationFn: async (isAdmin: boolean) => {
      const { error } = await supabase.rpc("admin_set_user_admin", {
        p_user_id: user.id,
        p_is_admin: isAdmin,
      });
      if (error) throw error;
    },
    onSuccess: async (_result, isAdmin) => {
      playSoundEffect(isAdmin ? "toggleOn" : "toggleOff");
      dispatch(showSnackbar({ message: copy.list.adminAccessUpdated, sound: "none" }));
      await queryClient.invalidateQueries({ queryKey: adminUsersKey });
    },
    onError: (error) => {
      console.error("Could not update admin access.", error);
      const lastAdmin =
        "code" in error &&
        error.code === "23001" &&
        error.message === "The last admin cannot be removed";
      dispatch(
        showSnackbar({
          message: lastAdmin ? copy.list.lastAdminAccessError : copy.list.saveError,
          sound: "error",
        }),
      );
    },
  });
  return (
    <AdminUserItem
      user={user}
      isCurrentUser={user.id === accountId}
      draft={{ isEditor: user.isEditor, designerUsername: user.designerUsername }}
      designers={designers}
      saving={
        mutation.isPending || deletion.isPending || adminAccess.isPending || profileReset.isPending
      }
      onChange={(draft) => mutation.mutate(draft)}
      onAdminChange={(isAdmin) => adminAccess.mutate(isAdmin)}
      onDelete={() => deletion.mutate()}
      onResetProfile={() => profileReset.mutate()}
    />
  );
}

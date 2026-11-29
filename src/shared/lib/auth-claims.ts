import { isAuthApiError, isAuthSessionMissingError } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

type ClaimsResult = Awaited<ReturnType<SupabaseClient["auth"]["getClaims"]>>;

export function signedInFromClaims({ data, error }: ClaimsResult) {
  if (
    error &&
    !isAuthSessionMissingError(error) &&
    !(
      isAuthApiError(error) &&
      (error.code === "refresh_token_not_found" ||
        error.code === "refresh_token_already_used" ||
        error.code === "session_expired" ||
        error.code === "session_not_found")
    )
  ) {
    throw error;
  }
  return Boolean(data?.claims?.sub);
}

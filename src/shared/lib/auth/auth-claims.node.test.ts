import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthSessionMissingError,
} from "@supabase/supabase-js";
import { describe, expect, it } from "vite-plus/test";

import { signedInFromClaims } from "./auth-claims";

describe("session errors", () => {
  it.each([
    new AuthSessionMissingError(),
    ...[
      "refresh_token_not_found",
      "refresh_token_already_used",
      "session_expired",
      "session_not_found",
    ].map((code) => new AuthApiError("Session unavailable", 400, code)),
  ])("treats a terminal session error as signed out", (error) => {
    expect(signedInFromClaims({ data: null, error })).toBe(false);
  });

  it.each([
    new AuthRetryableFetchError("Auth unavailable", 503),
    new AuthApiError("Auth unavailable", 503, "unexpected_failure"),
    new AuthApiError("Unknown client error", 400, "unknown_error"),
  ])("surfaces nonterminal Auth failures", (error) => {
    expect(() => signedInFromClaims({ data: null, error })).toThrow(error);
  });
});

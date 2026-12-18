#!/bin/sh
# Refuses `test:e2e` commands that pass a `--` separator, which `vp run`
# forwards to Playwright literally and so breaks test filtering.
command=$(jq -r '.tool_input.command // ""')

if printf '%s' "$command" | grep -Eq 'test:e2e[[:space:]]+--([[:space:]]|$)'; then
  jq -n '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: "Read docs/e2e-testing.md before running e2e tests. `vp run` forwards a literal `--` to Playwright, which breaks filtering: pass Playwright arguments without it, such as `vp run test:e2e explore -g \"test name\"`. File arguments are regular expressions, so use a plain path fragment rather than a path containing `{-$tab}`."
    }
  }'
fi

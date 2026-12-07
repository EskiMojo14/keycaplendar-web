# Temporary oracle exploration

Complex features can have more input combinations or operation orderings than
we can comfortably list by hand. We use TanStack Oracles to explore those
possibilities and clarify the design, not to maintain a second regression suite.
The lasting results are readable tests, verified fixes and documented contracts.

Use an oracle when the uncertainty justifies it: parsers, queues and stateful
lifecycles are good candidates. Ordinary UI changes and straightforward logic
usually need only their normal tests. An oracle is optional, not a gate for
every production change.

## From a question to permanent coverage

1. **Agree the behaviour.** Write a few plain-language guarantees, called
   _laws_, and settle ambiguous choices with the maintainer. For example:
   dismissing a snackbar action must discard its callback without disturbing
   the remaining queue. Separate required behaviour from incidental details.
2. **Build a temporary exploration.** Put the oracle in
   `test/oracles/<feature>.oracle.node.test.ts`. Keep its input sequences,
   called _histories_, bounded and its expected results independent of the
   implementation. Include known tricky cases rather than relying entirely
   on random inputs. Keep the laws and scenarios understandable to a human.
3. **Investigate the results.** Reproduce each suspected bug against unchanged
   production code. Distinguish implementation bugs from mistakes in the
   oracle or unresolved design questions. For a confirmed bug, write a named
   regular regression test, demonstrate its failure, fix the implementation,
   and verify the test passes.
4. **Challenge the exploration when useful.** The optional gap checker makes
   deliberate code changes, called _mutants_, to see whether the oracle
   notices. A surviving mutant is a prompt to inspect coverage, not proof of a
   production bug or permission to invent a new requirement. Do not spend
   time tuning timing ratios or killing every mutant unless that work protects
   an actual agreed constraint. A clean gap report is not proof of correctness.
5. **Transfer and remove.** Check every confirmed bug and important boundary
   against the regular suite. Reuse existing coverage; add only missing,
   meaningful cases. Document settled contracts in the relevant `/docs` page.
   Then delete the oracle files, models and calibrations before finishing the
   change. Keep a short investigation note in `/notes` only if it remains
   useful, and update its catalog if one is added.

Do not translate the oracle machinery line for line. Prefer named tests and
small tables of equivalent inputs. Keep browser integration tests for visible
interaction and use narrow Node tests for complex pure helpers or real-store
behaviour that does not depend on rendering.

## Retained tooling

Keep `@tanstack/oracles`, `fast-check` and
[`vitest.oracle.config.ts`](../vitest.oracle.config.ts) available so a new
exploration does not require setup again. There are no permanent oracle test
files and no oracle regression or gap-check CI job.

While temporary oracle files exist, run them with:

```sh
vp test --config vitest.oracle.config.ts --pool forks
```

For a gap check, replace the example source path with the owned source file:

```sh
vpx oracle-gaps --package . --source src/path/to/owned.ts --config vitest.oracle.config.ts --pool forks
```

The gap checker currently rejects Vitest's `test.projects` configuration.
The oracle config reuses the main Vite config and replaces its test projects
with the shared Node-project settings and an oracle-only include pattern.
Use forks when an exploration changes `TZ`; changing it in a worker thread
does not reliably change the time zone used by `Date`.

Regular timezone regression tests instead start fresh Node processes with
`TZ` set before loading the helpers. The
[date-picker tests](../src/shared/components/date-time-pickers/date-picker/lib.node.test.ts)
use a small [fixture](../test/node/fixtures/date-picker-time-zone.ts) through the
local Vite+ runtime. They check the process's actual time zone as well as the
returned dates, so a test cannot silently run in the host's zone.

## Completion check

- Every confirmed bug has a readable regression test that caught it before
  the fix and passes afterwards.
- Important agreed boundaries have regular coverage, whether existing or new.
- Changed contracts are documented, and relevant tests and checks pass.
- Temporary oracle files and supporting exploration-only code are removed.
- Installed tooling and the reusable config remain ready for the next
  exploration; the ordinary test suite does not depend on an oracle model.

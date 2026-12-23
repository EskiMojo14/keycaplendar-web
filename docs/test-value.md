# Tests that guard behaviour

Write a test only when it guards intended behaviour: it should fail when that
behaviour regresses, and only then. A test that cannot fail, or that fails when
the code changes but the behaviour doesn't, costs upkeep and guards nothing.
This applies to every kind of test here: unit, browser, type, story play
functions, end-to-end and pgTAP.

## Before adding a test

1. Name the behaviour it guards, in terms of what a user, caller or the
   database sees.
2. Search for an existing test of that behaviour at any level, including
   sibling `*.browser.test.tsx` files, story play functions, E2E tests and
   pgTAP. Extend that test rather than adding a copy.
3. Choose the level that owns the behaviour. See
   [Test boundaries](../AGENTS.md#test-boundaries). Don't repeat the same
   assertion at a second level unless the second level crosses a boundary the
   first does not, such as an E2E test exercising a real server function that
   a story mocks.

## Don't write tests that depend on

**The past.** Don't assert that removed code, files, exports or database
objects stay gone. Bringing one back would be a decision, not a regression.

**Nothing.** Don't write a test that no change to our code can make fail:

- Native browser behaviour, such as a disabled input ignoring clicks, Tab
  reaching a focusable element, a label checking its native checkbox, typing
  into an input, or a link having the `href` it was given.
- Platform and library behaviour, such as `Intl` formatting, `Object.keys`,
  or a dependency's documented API.
- Postgres itself, such as an enum rejecting an unknown value, a primary key
  rejecting a duplicate, a CHECK constraint also applying on `UPDATE`, a
  failed statement rolling back, or rows hidden by row-level security staying
  unchanged.
- A mock: don't assert what a mock of the unit under test returns, or that a
  callback was not called when nothing could call it.
- The type system: a runtime test of a guarantee the types already give. Put
  real compile-time contracts in [type tests](type-testing.md).
- Static content: that supplied props or fixture text render, with no logic
  in between.

**The implementation.** Don't assert private state, internal call order, which
helper ran, CSS values, or policy and function source text. Don't derive the
expected value from the same logic as the code; write the literal result.

**Another test.** If another test already guards the behaviour, don't add a
copy at the same or a lower level.

**Production code added for tests.** Don't export helpers, reset hooks or
accessors only so a test can reach them. Test through the public behaviour.

## Stories

A story documents one distinct visual or interactive state. Its play function
is a test, so the rules above apply to it too.

- Add a story only for a state no other story shows. An arg the controls
  already expose, or a different fixture with the same layout, is not a new
  state.
- Use a play function to reach a state that needs interaction, such as an open
  dialog or menu, or to test behaviour that no browser test covers. Don't
  assert in a play what a sibling `*.browser.test.tsx` already asserts.
- `Story.extend()` inherits the base story's play. For a variant that only
  changes args, globals or layout, use `meta.story()` or set `play: undefined`,
  so the variant doesn't rerun the same test.
- Don't add hidden (`!dev`) interaction stories that test story demo code.
  Test the component itself.

## pgTAP

Test the rules the application relies on: constraints that encode domain
rules, row-level security, permissions, triggers and functions. Each
assertion should guard a different rule; for example, a trigger that lists
columns by name needs a test per column, but a constraint needs only one test
of one write path when another path shares it.

When an assertion's only purpose is to set up a later one, write it as a plain
statement rather than an assertion.

## End-to-end tests

Each E2E test should cover a journey or boundary no other E2E test covers.
Don't repeat a navigation or state check that another test already makes on
the way to its own outcome, and don't reload or sign out at the end of a test
unless that is what it guards.

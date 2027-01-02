# Technical documentation

Long-lived technical documentation for KeycapLendar architecture and
verified project decisions.

- [Inline code snippets](code-snippets.md): Language-tagged, dedented code
  strings and parameterised SQL.
- [Data authorization](data-authorization.md): Catalog roles, row-level
  security, private designer identity links, SDK RPCs, user profiles, legacy
  saved sets, custom and shared collections, account deletion, and admin bootstrap.
- [Server responses](server-responses.md): CDN caching of signed-out
  documents, complete server renders, and `Server-Timing` diagnostics.
- [Dependency updates](dependency-updates.md): Dependabot and toolchain bump
  workflows, required CI checks, and automerge.
- [Database migrations](database-migrations.md): How migrations reach
  production, the workflow's required settings, and ordering with deploys.
- [Legacy migration](legacy-migration.md): Repeatable import of keysets and
  saved sets from the legacy Firebase project, its mapping and review issues.
- [Deploy previews](deploy-previews.md): Which pull requests get Netlify
  Deploy Previews, and opting pull requests in with a label.
- [Project board](project-board.md): Which issues and pull requests are
  tracked, what each status means, and updating the board with `gh`.
- [Intentional omissions](intentional-omissions.md): Features left out on purpose,
  so they aren't reported as gaps.
- [Production data locally](production-data.md): Replacing the local database
  with production data, and what it holds.
- [Catalogue seed](catalogue-seed.md): Repeatable sample import, production
  precautions, and isolated verification.
- [Linting conventions](linting.md): Import boundaries and custom Oxlint rules
  for runtime environment access, production copy, browser assertions,
  grouped event listeners, and shared `Intl` instances.
- [Production copy](production-copy.md): Where to keep user-facing text and
  accessibility announcements, count-dependent wording, and formatting numbers,
  dates, and lists.
- [Updates](updates.md): Writing news posts in MDX, their metadata, and how
  their content loads.
- [Legal pages](legal-pages.md): Where the privacy policy and terms of service
  are written, and what to change when replacing their placeholders.
- [Route metadata](route-metadata.md): Page and tab metadata, shared social
  tags, indexing policy, and document-head inheritance.
- [Route components](route-components.md): Placement of route-specific components
  and their sidecar files.
- [State management](state-management.md): Redux store creation, typed hooks,
  listener middleware, TanStack Router integration, and preference injection.
- [Snackbars](snackbars.md): Choosing snackbars versus inline feedback, queued
  messages, actions, timing, and MD3 styling.
- [Banners](banners.md): When to use a banner, the queue and callbacks, and its
  MD3 adaptation of the MD2 banner.
- [Design references](design-references.md): Jetpack Compose, official MD3 guidelines,
  Material Web as a second opinion, and Kyra Labs M3 Expressive Web.
- [Component tokens](component-tokens.md): Which values components expose as
  `--md-comp-*` tokens, naming them, and overriding them from other components
  and routes.
- [Shape foundations](../src/shared/styles/shape.mdx): Corner tokens, Material
  shape presets, image clipping, how much of an image each shape shows, outlines,
  and morphing in Storybook.
- [Statistics](statistics.md): On-demand statistics in Postgres, anchor dates,
  the shared filters and years, and how statistics views are routed.
- [Keyset status colours](keyset-status-colours.md): The colour family of each
  keyset status, shared by chips and charts, and the chart tones that keep
  neighbouring statuses distinguishable.
- [Image palettes](image-palettes.md): Extract and store seed colours, and
  prefer cacheable palette, extended-colour and harmonised-colour stylesheets
  for dynamic themes. Also covers what the dim colour roles are for.
- [Foreground grade](foreground-grade.md): Lower font and icon grade for light
  foregrounds via generated palette lightness flags and a PostCSS plugin.
- [Stylesheet loading](stylesheet-loading.md): Load shared and route-specific
  CSS without relying on application JavaScript; story- and test-only exceptions.
- [`:has()` performance](has-selectors.md): Avoid `:has()` forms that restyle the
  whole page, and what to use instead.
- [Absolutely positioned elements](positioned-elements.md): Contain absolutely
  positioned and visually hidden elements so they can't escape the content
  scroller and extend the page.
- [Initial load and hydration](initial-load.md): What every page loads before
  hydrating, keeping route options and module evaluation light, lazy features
  and popups, starting data early, font and artwork size, and checking preloads
  and hydration time.
- [Browser polyfills](browser-polyfills.md): Shared feature detection and awaited
  initialization in the root route, browser tests and Storybook.
- [Tests that guard behaviour](test-value.md): What not to test, avoiding
  duplicates across test levels, and when stories, play functions, pgTAP and
  end-to-end tests add value.
- [Browser testing](browser-testing.md): Rendering, imports, spies and
  user-visible assertions for isolated browser integration tests.
- [Type testing](type-testing.md): Static tests for inference and compile-time
  contracts, including how to run the typecheck project.
- [Temporary oracle exploration](oracle-exploration.md): Plan and explore
  complex behaviour, then transfer findings into readable tests and remove
  the temporary oracles.
- [End-to-end testing](e2e-testing.md): Playwright Test setup, local and CI
  commands, object-model rules, and conventions for full-app browser tests.
- [Storybook controls](storybook-controls.md): Story titles, grouping and
  controls for the args each story uses.
- [Favicons](favicons.md): SVG-first browser icons, PNG/ICO alternatives, and
  the iOS home-screen icon.
- [Component density](density.md): Height scaling, nested presets, Storybook
  controls, and layout-independent 48x48px hit targets.
- [Elevation](elevation.md): MD3's six elevation levels, box and silhouette shadow tokens,
  component state mappings, and spring transitions.
- [Progress and loading buttons](progress.md): Circular and linear MD3 progress,
  accessible values, reduced motion, and loading states for native/link buttons.
- [Loading indicator](loading-indicator.md): MD3 Expressive's seven morphing
  shapes, contained styling, shared loading placeholders, spring motion, and short-wait guidance.
- [Tooltips](tooltips.md): Button hints, required icon labels, accessibility, MD3 styling,
  browser fallbacks, and upstream provenance.
- [Menus](menus.md): MD3 vertical command menus, standard/vibrant colors, gap groups
  and dividers, anchored popovers, keyboard navigation, and browser fallbacks.
- [Sorting controls](sorting.md): Controlled sort popovers, field-specific
  order labels and defaults, and consumer-owned state.
- [Catalogue results](catalogue-results.md): Shared server-side grouping, ordering,
  infinite pagination, recent keysets, designer/vendor occurrences, saved-set access
  control and moving between keysets from their details.
- [Supabase pagination](supabase-pagination.md): Collect or iterate query results
  in 1,000-row ranges, including ordering, cancellation and offset limitations.
- [Link buttons](link-buttons.md): Button-family organization, native external
  anchors, typed internal navigation, reusable sharing with clipboard fallback,
  custom icon shapes, and disabled behavior.
- [Haptics](haptics.md): Shared `web-haptics` instance, which interactions give
  feedback, and how to test it.
- [Sounds](sounds.md): Preference-gated Material sound effects, which
  interactions play them, loading, browser support, and testing.
- [Floating action button](fab.md): Icon-only primary actions, sizes, colors,
  responsive FAB menus, accessibility, and placement.
- [Button groups](button-groups.md): Standard and connected MD3 layouts,
  caller-controlled selection, width/shape motion, and keyboard navigation.
- [Split buttons](split-buttons.md): Independent primary/menu actions, MD3
  sizes and colors, optical centering, open-state motion and keyboard access.
- [Switches](switches.md): MD3 switch on a native checkbox, optional on/off
  icons, required names, label-hosted ripple, haptics, and fixed sizing.
- [Checkboxes and radio buttons](selection-controls.md): Native selection
  controls, mixed and error states, form grouping, and MD3 measurements.
- [Selection typography](selection-typography.md): Emphasized text tokens for
  selected states and layout-stable labels with `WillEmphasize`.
- [Text pulse](text-pulse.md): One-shot text emphasis, continuous work labels,
  replay boundaries, and accessible, restrained use.
- [Field requirements](field-requirements.md): Choosing asterisks, "Optional" or "Required"
  to identify required fields, and the context that applies it to a form.
- [Text fields](text-fields.md): Filled-by-default MD3 Expressive inputs, outlined fields in dialogs, sheets and expanded list items,
  bounded auto-growing textareas, floating labels, supporting/error text, native forms and accessible icon actions.
- [Search bar](search-bar.md): Controlled search input, adaptive suggestions and trailing actions.
- [Native forms](native-forms.md): Native inputs, controlled composite fields,
  Formisch refs, and native validity for date and time drafts.
- [Markdown editor](markdown-editor.md): Controlled Markdown editing with separate
  Edit/Preview tabs, safe GFM rendering and shared MD3 components.
- [Markdown preview](markdown-preview.md): Shared Markdown display, safe GFM
  rendering, typography and overflow containment inside and outside the editor.
- [File inputs](file-inputs.md): Native file selection with a styled drop zone,
  form submission, validation feedback, and disabled behaviour.
- [Autocomplete fields](autocomplete-fields.md): Typed outlined or filled single/multiple
  pickers, vertical-menu color schemes, label filtering, freeform autocomplete,
  and native required validation.
- [Chips](chips.md): Separate MD3 chip families, controlled selection, removal
  actions, native links, keyboard access, and hit-target spacing.
- [Avatars](avatars.md): Named profile images, initial fallback, and sizing.
- [Badges](badges.md): Notification dots, counts, short labels, icon placement,
  and accessible descriptions.
- [Color pickers](color-pickers.md): Form-compatible HCT color picker with hex and
  channel fields, seed presets, gradient sliders, and unbounded ripples.
- [Date and time pickers](date-time-pickers.md): MD3 modal, docked, and range
  date pickers; selectable day/month/quarter/year precision and imprecise dates; clock-dial and text-input
  time pickers; en-GB formatting and timezone-independent string values.
- [Cards](cards.md): MD3 surface variants, composable content, native whole-card
  and bounded primary actions, independent controls, state elevation,
  and accessibility.
- [Carousels](carousels.md): MD3 Expressive layouts, item actions, navigation,
  spring motion, reduced-motion behaviour, and usage.
- [Lists](lists.md): Expressive standard and segmented rows, independent actions,
  controlled selection, expansion, keyboard behavior, and MD3 measurements.
- [Data tables](data-tables.md): MD2 data tables adapted to MD3, TanStack Table
  columns and sorting, numeric columns, sticky headers, and React Compiler
  behaviour.
- [Dialogs](dialogs.md): Controlled native modal dialogs, why they never nest, queued confirmations, dismissal policy,
  cancelable close requests, return values, accessible content, and animation fallback.
- [Side sheets](side-sheets.md): Responsive standard and modal supplementary content,
  layout, dismissal and focus behaviour.
- [Panes](panes.md): Rounded scrolling content panes from 905px, their scroll
  restoration, and side sheets as panes beside them.
- [Empty states](empty-states.md): Required icon/title slots, optional supporting
  content/actions, responsive layout, and heading semantics.
- [Tabs](tabs.md): Primary/secondary local tabs and native route navigation,
  keyboard selection, panel loading boundaries, scoped motion, scrollable overflow,
  and upstream provenance.
- [Top app bar](top-app-bar.md): Sticky small app bar with route-driven titles,
  optional navigation, search, actions, and tabs.
- [Toolbars](toolbars.md): Docked and floating action surfaces, orientation,
  colours, FABs and keyboard access.
- [Responsive navigation](navigation.md): Native-link navigation rail and mobile
  bottom bar, responsive application layout, global route transitions, focus,
  root fallbacks, and keyboard access.
- [Sliders](sliders.md): Single-value and range sliders with M3 Expressive
  sizes, continuous and discrete values, accessible thumb labels, and keyboard
  interaction.

# Progress indicators and loading buttons

`CircularProgress` and `LinearProgress` implement MD3's flat and expressive
wavy progress indicators. Use circular progress in compact or centered spaces,
and linear progress along the edge of the loading container. Both use a named
native `<progress>` element for semantics and separate, decorative visuals for
the MD3 track and gaps.

```tsx
import { CircularProgress, LinearProgress } from "#/shared/components/progress";

<CircularProgress label="Loading events" />;
<LinearProgress label="Uploading calendar" value={42} max={100} />;
<CircularProgress label="Syncing" shape="wavy" />;
<LinearProgress label="Uploading calendar" shape="wavy" value={42} max={100} />;
```

The default `shape` is `"flat"`; opt into `"wavy"` when the more expressive
motion suits the experience.

Omit `value` when completion is unknown. Supplying it switches to determinate
progress; `max` defaults to 1. Finite values clamp to `0..max`. A non-finite value
or a non-positive/non-finite maximum throws a `RangeError` instead of displaying
misleading progress. Change from indeterminate to determinate when a reliable
completion value becomes available.

For short, unknown waits of 200ms–5s, the separate
[expressive loading indicator](loading-indicator.md) morphs through Material
shapes. Progress indicators remain appropriate for longer tasks and for work
that will become determinate. Don't transition the expressive loading indicator
into determinate progress; start with indeterminate progress instead.

Supply a meaningful `label`, such as the operation being tracked. The indicators
are not focusable. Announce completion with an application-owned status message
rather than moving focus to the indicator. For multiple related activities,
prefer one indicator for their overall progress.

## Appearance and motion

- Active strokes use `--md-sys-color-primary`; tracks use
  `--md-sys-color-secondary-container`.
- Circular progress defaults to 40px flat or 48px wavy. Set
  `--md-comp-circular-progress-size` for other sizes; MD3 recommends 24–240px for
  standalone indicators. The wavy stroke scales with the size unless
  `--md-comp-circular-progress-thickness` overrides it; thickness must be smaller than
  the size. For the MD3 thick example, set the size to 52px and thickness to
  8px. `track={false}` hides either track.
- Linear progress fills its container and defaults to 4px stroke thickness. Set
  `--md-comp-linear-progress-thickness` to change it. Wavy indicators reserve another
  6px for the wave, so their default height is 10px (14px with an 8px stroke).
  The determinate stop indicator remains 4px; it is absent for indeterminate and
  completed progress. Allow at least 40px width and 4px padding at each end.
  At very low measured values, the active indicator remains a dot (4px at the
  default thickness) rather than disappearing below a pixel.
- Linear indicators mirror with RTL; circular indicators remain clockwise.
- Flat linear surfaces use the project-wide squircle corners where supported;
  wavy linear and circular progress use rounded SVG stroke caps.
- Wavy linear indicators use a 40px wavelength when measured and 20px when
  indeterminate. The default circular wavelength is 15px and scales with the
  indicator. Waves travel by one wavelength per second. Measured indicators
  flatten at or below 10% and at or above 95%, transitioning into or out of the
  wave between those thresholds. Indeterminate waves stay at full amplitude.
- Measured value changes use the default effects spring without overshooting.
  Flat and wavy circular indeterminate indicators share Material's six-second
  sweep and rotations; wavy linear indicators follow its two-segment cycle.
  Continuous loops use fixed timings and easing: a perpetual loop has no spring settling endpoint.
- Reduced motion freezes the decorative waves, skips value transitions, removes
  circular sweeping, and keeps only slow rotation or linear travel so ongoing
  work remains distinguishable. Forced-colors mode uses system colors.

Styles load through the shared stylesheet, never component JavaScript.
Wavy geometry uses the existing `@kyralabs/m3e-shapes` dependency and starts
with server-rendered SVG; a resize-aware animation updates the decorative paths.
Storybook includes **Components / Progress / Circular** and **Linear** examples.

## Loading buttons

All native, external-link, and internal-link versions of `Button` and
`IconButton`, as well as `Fab`, accept a controlled `loading` boolean and an
optional `loadingShape`:

```tsx
<Button loading={isSaving} onClick={save}>
  Save changes
</Button>;

<InternalLinkButton to="/" loading={isPreparing} loadingShape="wavy" size="large">
  Open calendar
</InternalLinkButton>;
```

Loading centers an indeterminate circular indicator, removes its track, and
inherits the button's label/icon color for contrast. `loadingShape` defaults
to `"flat"`; set it to `"wavy"` for a more expressive indicator. MD3 recommends
flat indicators in very small buttons, where waves are difficult to see. The
indicator's size follows the button's icon token: 20/20/24/32/40px for text
buttons and 20/24/24/32/40px for icon buttons from XS through XL, clamped to fit
compact-density containers. FABs use 24/28/36px for baseline/medium/large.
This scaling is a project convention; MD3 requires the color treatment and
track removal, not a fixed in-button size. The original content
keeps its layout space and accessible name, so width and focus remain stable.
The indicator is decorative inside the button; `aria-busy` communicates activity
without exposing a second progressbar.

Loading also sets `aria-disabled`, blocks click/keyboard/auxiliary navigation,
and suppresses ripples while preserving the active color treatment and selection.
Links temporarily remove their destination and restore it when loading ends.
Controls stay in the tab order unless explicitly given `disabled` or a custom
`tabIndex`. Loading does not start a request, manage errors, or clear itself.
Keep that lifecycle in the caller, and provide completion/error feedback there.

Use in-button indicators for short, indeterminate actions, not every button in a
list. MD3 recommends no indicator for work under 200ms; for longer tasks, consider
a dedicated progress indicator. The component adds no artificial delay.

## Sources and upstream provenance

- [MD3 progress guidelines](https://m3.material.io/components/progress-indicators/guidelines),
  including progress indicators in buttons and RTL behavior.
- [MD3 progress specifications](https://m3.material.io/components/progress-indicators/specs).
- [Android Compose wavy progress defaults](https://developer.android.com/develop/ui/compose/components/progress)
  and [Kyra Labs progress implementation](https://m3e.kyralabs.dev/components/progress/)
  for wave geometry and animation details.
- Adapted from
  [EskiMojo14/eskimojo's progress components](https://github.com/EskiMojo14/eskimojo/tree/20f7ad2d1bebd7495eb4025840b34aaf70a2272d/src/shared/components/progress)
  and progress-value helper at revision
  `20f7ad2d1bebd7495eb4025840b34aaf70a2272d`.
  The [MIT notice](../src/shared/components/progress/LICENSE) is retained.

Local changes use the project's imports and shape tokens, retain a minimum
active dot and a 4px stop when track thickness changes, slow essential activity
feedback under reduced motion, and integrate loading with all button variants.
When refreshing, compare against
the pinned revision and retain these changes rather than replacing files wholesale.

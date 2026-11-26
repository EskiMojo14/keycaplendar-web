# Progress indicators and loading buttons

`CircularProgress` and `LinearProgress` implement MD3's flat progress indicators.
Use circular progress in compact or centered spaces, and linear progress along
the edge of the loading container. Both use a named native `<progress>` element
for semantics and separate, decorative visuals for the MD3 track and gaps.

```tsx
import { CircularProgress, LinearProgress } from "#/shared/components/progress";

<CircularProgress label="Loading events" />;
<LinearProgress label="Uploading calendar" value={42} max={100} />;
```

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
- Circular progress defaults to 40px. Set `--circular-progress-size` for other
  sizes; MD3 recommends 24–240px for standalone indicators. `track={false}` hides
  its track.
- Linear progress fills its container and defaults to 4px thickness. Set
  `--linear-progress-thickness` to change it. The determinate stop indicator
  remains 4px; it is absent for indeterminate and completed progress. Allow at
  least 40px width and 4px padding at each end. At very low measured values, the
  active indicator retains a 4px dot rather than disappearing below a pixel.
- Linear indicators mirror with RTL; circular indicators remain clockwise.
- The project-wide bevel is preserved, including circular stroke caps where
  `corner-shape` is supported. Other browsers retain rounded circular caps.
- Measured value changes use the default effects spring without overshooting.
  Continuous indeterminate loops retain the upstream MD3 cycle timings and
  linear/legacy easing: a perpetual loop has no spring settling endpoint.
- Reduced motion skips value transitions, removes circular sweeping, and keeps
  only a slow rotation or linear travel so ongoing work remains distinguishable.
  Forced-colors mode uses system colors.

Styles load through the shared stylesheet, never component JavaScript.
Storybook includes **Components / Progress / Circular** and **Linear** examples.

## Loading buttons

All native, external-link, and internal-link versions of `Button` and
`IconButton` accept a controlled `loading` boolean:

```tsx
<Button loading={isSaving} onClick={save}>
  Save changes
</Button>;

<InternalLinkButton to="/" loading={isPreparing}>
  Open calendar
</InternalLinkButton>;
```

Loading centers a flat, indeterminate circular indicator, removes its track,
and inherits the button's label/icon color for contrast. Its size follows the
button's icon token: 20/20/24/32/40px for text buttons and 20/24/24/32/40px for
icon buttons from XS through XL, clamped to fit compact-density containers.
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

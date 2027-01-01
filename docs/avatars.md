# Avatars

`Avatar` represents a person or entity with an optional image and a required
name.

```tsx
import { Avatar } from "#/shared/components/avatar";

<Avatar name="Alex Morgan" src={avatarUrl} />;
```

While an image loads, or if `src` is missing, empty, or fails to load, the first
character of the trimmed name is displayed in uppercase. The image is shown
only after it loads successfully. A changed source is attempted independently.
The avatar exposes the full name as its image label in both states. If the name
is already conveyed by surrounding content, pass `aria-hidden="true"` to avoid
repeating it.

Standalone avatars use the full corner-radius token, squircle corners and theme
colors. [Input chips](chips.md) use a smaller radius for their avatars. Choose
`size="extra-small"` (20px) for extra-small icon buttons, `size="small"`
(24px) for input chips and small icon buttons, or `size="medium"` (40px,
the default) for lists and bylines. The browser clamps the full radius to the avatar size. The
initial uses label-medium, label-large, or title-medium typography respectively,
with matching letter spacing. Set `--md-comp-avatar-container-size` to override the dimensions
when needed; the typography still follows the selected variant. Icon
buttons and input chips hide their icon/avatar slots from assistive technology;
give the button its own accessible label and the chip a visible name.

Set `color` to any extended color name, such as `red`, `deep-purple`, or
`blue-grey`, to use its [harmonised](image-palettes.md#harmonised-extended-colours)
styled container and matching foreground tokens. The default
remains the theme's tertiary container. The selected colors follow the active
theme and contrast preference, and appear while the initial is shown.

Native span props, including `className`, `style`, and `ref`, apply to the root.
The component does not upload or retrieve profile data.

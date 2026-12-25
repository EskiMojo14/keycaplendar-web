import { code } from "#/utils";

// Matches the ID and rules in react-aria's `usePress`.
const stylesheet = code.css`
  @layer {
    [data-react-aria-pressable] {
      touch-action: pan-x pan-y pinch-zoom;
    }
  }
`;

/**
 * Renders the stylesheet react-aria otherwise adds when its first pressable control mounts. Adding
 * a cascade layer to a loaded page makes the browser restyle and lay out the whole document, which
 * delayed opening sheets that contain such controls.
 */
export function PressableStyle() {
  return <style id="react-aria-pressable-style">{stylesheet}</style>;
}

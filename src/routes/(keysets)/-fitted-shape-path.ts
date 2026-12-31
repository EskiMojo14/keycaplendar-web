import {
  materialShape,
  polygonToPath,
  toSvgPathData,
  type MaterialShapeName,
} from "@kyralabs/m3e-shapes";

/**
 * Path data for a Material shape stretched to the edges of a `0 0 1 1` box. Removing the preset's
 * padding hides less of an image clipped to it.
 */
export function fittedShapePath(name: MaterialShapeName) {
  const shape = materialShape(name);
  const bounds: [number, number, number, number] = [0, 0, 0, 0];
  shape.calculateBounds(bounds, false);
  const [left, top, right, bottom] = bounds;
  const fitted = shape.transformed((x, y) => [
    (x - left) / (right - left),
    (y - top) / (bottom - top),
  ]);
  return toSvgPathData(polygonToPath(fitted));
}

import { unsafeKeys } from "#/utils";

const scales = {
  brand: {
    start: 300,
    end: 900,
  },
  plain: {
    start: 300,
    end: 700,
  },
};

export const typeScale = {
  "display-large": {
    ...scales.brand,
    fallback: 400,
  },
  "display-medium": {
    ...scales.brand,
    fallback: 400,
  },
  "display-small": {
    ...scales.brand,
    fallback: 400,
  },
  "headline-large": {
    ...scales.brand,
    fallback: 400,
  },
  "headline-medium": {
    ...scales.brand,
    fallback: 400,
  },
  "headline-small": {
    ...scales.brand,
    fallback: 400,
  },
  "body-large": {
    ...scales.plain,
    fallback: 400,
  },
  "body-medium": {
    ...scales.plain,
    fallback: 400,
  },
  "body-small": {
    ...scales.plain,
    fallback: 400,
  },
  "label-large": {
    ...scales.plain,
    fallback: 500,
  },
  "label-medium": {
    ...scales.plain,
    fallback: 500,
  },
  "label-small": {
    ...scales.plain,
    fallback: 500,
  },
  "title-large": {
    ...scales.plain,
    fallback: 400,
  },
  "title-medium": {
    ...scales.plain,
    fallback: 400,
  },
  "title-small": {
    ...scales.plain,
    fallback: 400,
  },
};

export const typeTokens = unsafeKeys(typeScale);

export type TypeToken = (typeof typeTokens)[number];

import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from "react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AriaSliderProps } from "react-aria";
import { mergeProps, useFocusRing, useSlider, useSliderThumb } from "react-aria";
import BEMHelper from "react-bem-helper";
import { useSliderState } from "react-stately";
import type { SliderState } from "react-stately";

import { useNativeFormReset } from "#/shared/hooks/use-native-form-reset";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";

import * as copy from "./copy";

const sliderBem = BEMHelper("slider");
const SLIDER_END_INSET = 6;
const SLIDER_POINTER_DRAG_THRESHOLD = 4;
const SLIDER_TRACK_GAP = 8;
const SLIDER_HAPTIC_INTERVAL = 50;

function useSliderHaptics(step?: number) {
  const triggerHaptic = useHapticFeedback();
  const lastFeedback = useRef(-Infinity);

  return () => {
    if (step === undefined || step <= 0) return;
    const now = performance.now();
    // Drop rapid ticks rather than deferring haptics beyond the browser's user gesture.
    if (now - lastFeedback.current < SLIDER_HAPTIC_INTERVAL) return;
    lastFeedback.current = now;
    triggerHaptic("selection");
  };
}

export type SliderSize = "xs" | "s" | "m" | "l" | "xl";
export type SliderVariant = "standard" | "centered";

type SliderNameProps =
  | { label: ReactNode; "aria-label"?: string; "aria-labelledby"?: string }
  | { label?: never; "aria-label": string; "aria-labelledby"?: string }
  | { label?: never; "aria-label"?: never; "aria-labelledby": string };

type SliderOptions = Omit<
  AriaSliderProps<number>,
  | "aria-label"
  | "aria-labelledby"
  | "defaultValue"
  | "label"
  | "name"
  | "onChange"
  | "onChangeEnd"
  | "value"
> & {
  formatOptions?: Intl.NumberFormatOptions;
  className?: string;
  onValueChange: (value: number) => void;
  onValueChangeFinished?: (value: number) => void;
  size?: SliderSize;
  style?: CSSProperties;
  value: number;
};

export type SliderProps = SliderNameProps &
  SliderOptions & {
    icon?: ReactNode;
    minValueIcon?: ReactNode;
    variant?: SliderVariant;
  };

type RangeSliderOptions = Omit<
  AriaSliderProps<[number, number]>,
  | "aria-label"
  | "aria-labelledby"
  | "defaultValue"
  | "label"
  | "name"
  | "onChange"
  | "onChangeEnd"
  | "orientation"
  | "value"
> & {
  formatOptions?: Intl.NumberFormatOptions;
  className?: string;
  onValueChange: (value: [number, number]) => void;
  onValueChangeFinished?: (value: [number, number]) => void;
  size?: SliderSize;
  style?: CSSProperties;
  thumbLabels?: [string, string];
  value: [number, number];
};

export type RangeSliderProps = SliderNameProps & RangeSliderOptions;

interface SliderVisualProps {
  inputRef: RefObject<HTMLInputElement | null>;
  ariaProps: AriaSliderProps<number | [number, number]>;
  className?: string;
  centered: boolean;
  disabled: boolean;
  icon?: ReactNode;
  minValueIcon?: ReactNode;
  label?: ReactNode;
  maxValue: number;
  minValue: number;
  orientation: "horizontal" | "vertical";
  range: boolean;
  size: SliderSize;
  state: SliderState;
  step?: number;
  style?: CSSProperties;
  thumbLabels: [string, string];
}

interface SliderThumbProps {
  inputRef?: RefObject<HTMLInputElement | null>;
  index: number;
  /** IDs of the elements naming the slider, when it has no name of its own. */
  labelledBy?: string;
  state: SliderState;
  thumbLabel?: string;
  trackRef: RefObject<HTMLDivElement | null>;
}

interface SliderStyle extends CSSProperties {
  "--_slider-segment-end-gap": string;
  "--_slider-segment-size": string;
  "--_slider-segment-start": string;
  "--_slider-segment-start-gap": string;
}

interface SliderTrackSegment {
  active: boolean;
  endAtThumb: boolean;
  endPercent: number;
  startAtThumb: boolean;
  startPercent: number;
}

interface SliderThumbStyle extends CSSProperties {
  "--_slider-thumb-position": string;
}

interface SliderPointerOrigin {
  pointerId: number;
  x: number;
  y: number;
}

interface SliderDecorationStyle extends CSSProperties {
  "--_slider-decoration-mask": string;
  "--_slider-icon-thumb-position": string;
}

function getTrackSegments(
  fillStart: number,
  fillEnd: number,
  thumbPositions: Array<number>,
): Array<SliderTrackSegment> {
  const positions = [0, 1, fillStart, fillEnd, ...thumbPositions].toSorted((a, b) => a - b);
  const boundaries = positions.filter((position, index) => position !== positions[index - 1]);
  const segments: Array<SliderTrackSegment> = [];

  for (let index = 1; index < boundaries.length; index += 1) {
    const startPercent = boundaries[index - 1];
    const endPercent = boundaries[index];
    if (startPercent === undefined || endPercent === undefined) continue;
    const midpoint = (startPercent + endPercent) / 2;

    segments.push({
      active: midpoint > fillStart && midpoint < fillEnd,
      endAtThumb: thumbPositions.includes(endPercent),
      endPercent,
      startAtThumb: thumbPositions.includes(startPercent),
      startPercent,
    });
  }

  return segments;
}

function getEffectiveStep(minValue: number, maxValue: number, step?: number) {
  const range = maxValue - minValue;

  if (!Number.isFinite(minValue) || !Number.isFinite(maxValue) || range <= 0) {
    throw new RangeError("Slider maxValue must be greater than minValue.");
  }

  if (step !== undefined && (!Number.isFinite(step) || step < 0)) {
    throw new RangeError("Slider step must be a non-negative finite number.");
  }

  return step || range / 100;
}

function getStopPositions(minValue: number, maxValue: number, step?: number) {
  if (step === undefined || step <= 0) return [1];

  const range = maxValue - minValue;
  const segmentCount = Math.floor(range / step);
  const skip = Math.max(1, Math.ceil(segmentCount / 100));
  const stops: Array<number> = [];

  for (let index = skip; index < segmentCount; index += skip) {
    stops.push((index * step) / range);
  }

  stops.push(1);
  return stops;
}

function getRailPosition(percent: number) {
  return `calc(var(--_slider-end-inset) + ${percent} * (100% - 2 * var(--_slider-end-inset)))`;
}

function SliderThumb({
  index,
  inputRef: suppliedRef,
  labelledBy,
  state,
  thumbLabel,
  trackRef,
}: SliderThumbProps) {
  const localRef = useRef<HTMLInputElement>(null);
  const inputRef = suppliedRef ?? localRef;
  const { focusProps, isFocusVisible } = useFocusRing();
  const { inputProps, isDisabled, isDragging, thumbProps } = useSliderThumb(
    {
      "aria-label": thumbLabel,
      index,
      isDisabled: state.isDisabled,
      inputRef,
      trackRef,
    },
    state,
  );
  // React Aria names thumbs after the group, but name computation doesn't follow the group's own
  // aria-labelledby and falls back to its contents, so reference the naming elements directly.
  const inputLabelledBy = labelledBy && thumbLabel ? `${inputProps.id} ${labelledBy}` : labelledBy;
  const percent = state.getThumbPercent(index);
  const thumbStyle: SliderThumbStyle = {
    "--_slider-thumb-position": `${percent * 100}%`,
  };
  const valueLabel = state.getThumbValueLabel(index);

  return (
    <div
      {...thumbProps}
      {...sliderBem({
        element: "thumb",
        modifier: {
          disabled: isDisabled,
          dragging: isDragging,
        },
      })}
      data-dragging={isDragging || undefined}
      data-focus-visible={isFocusVisible || undefined}
      style={thumbStyle}
    >
      <span
        {...sliderBem({ element: "handle", modifier: { "at-end": percent === 1 } })}
        aria-hidden="true"
      />
      <span {...sliderBem({ element: "value-indicator" })} aria-hidden="true">
        {valueLabel}
      </span>
      <input
        {...mergeProps(inputProps, focusProps)}
        aria-labelledby={inputLabelledBy ?? inputProps["aria-labelledby"]}
        {...sliderBem({ element: "input" })}
        ref={inputRef}
      />
    </div>
  );
}

function SliderVisual({
  inputRef,
  ariaProps,
  className,
  centered,
  disabled,
  icon,
  minValueIcon,
  label,
  maxValue,
  minValue,
  orientation,
  range,
  size,
  state,
  step,
  style,
  thumbLabels,
}: SliderVisualProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [pointerOrigin, setPointerOrigin] = useState<SliderPointerOrigin | null>(null);
  const [isPointerMoving, setIsPointerMoving] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const slider = useSlider(ariaProps, state, trackRef);
  const labelledBy = label || ariaProps["aria-label"] ? undefined : ariaProps["aria-labelledby"];
  const iconToRender =
    state.getThumbValue(0) === minValue && minValueIcon !== undefined ? minValueIcon : icon;
  const hasInsetIcon =
    Boolean(iconToRender) &&
    !centered &&
    orientation === "horizontal" &&
    size !== "xs" &&
    size !== "s";
  const iconSize = size === "xl" ? 32 : 24;
  const iconInset = size === "xl" ? 8 : 6;
  const thumbPercent = state.getThumbPercent(0);

  useLayoutEffect(() => {
    if (!hasInsetIcon) return undefined;

    const track = trackRef.current;
    if (!track) return undefined;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setTrackWidth(entry.contentRect.width);
    });
    observer.observe(track);
    setTrackWidth(track.getBoundingClientRect().width);

    return () => observer.disconnect();
  }, [hasInsetIcon]);

  const iconNeedsInactiveTrack =
    hasInsetIcon &&
    trackWidth > 0 &&
    SLIDER_END_INSET + thumbPercent * trackWidth < iconSize + iconInset + SLIDER_TRACK_GAP;
  const trackPointerProps = {
    onPointerDownCapture: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (inputRef.current?.matches(":disabled")) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      setPointerOrigin({
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      });
      setIsPointerMoving(false);
    },
    onPointerMoveCapture: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!pointerOrigin || pointerOrigin.pointerId !== event.pointerId || isPointerMoving) return;

      const distanceX = event.clientX - pointerOrigin.x;
      const distanceY = event.clientY - pointerOrigin.y;
      // Ignore small pointer jitter so a track click transitions instead of snapping.
      if (distanceX ** 2 + distanceY ** 2 < SLIDER_POINTER_DRAG_THRESHOLD ** 2) return;

      setIsPointerMoving(true);
    },
    onPointerUpCapture: () => {
      setPointerOrigin(null);
      setIsPointerMoving(false);
    },
    onPointerCancelCapture: () => {
      setPointerOrigin(null);
      setIsPointerMoving(false);
    },
  };
  const startPercent = range
    ? state.getThumbPercent(0)
    : centered
      ? Math.min(state.getValuePercent(0), state.getThumbPercent(0))
      : 0;
  const endPercent = range
    ? state.getThumbPercent(1)
    : centered
      ? Math.max(state.getValuePercent(0), state.getThumbPercent(0))
      : state.getThumbPercent(0);
  const thumbPositions = range
    ? [state.getThumbPercent(0), state.getThumbPercent(1)]
    : [state.getThumbPercent(0)];
  const trackSegments = getTrackSegments(startPercent, endPercent, thumbPositions);
  const stopPositions = getStopPositions(minValue, maxValue, step);
  if (range || centered || (step !== undefined && step > 0)) stopPositions.unshift(0);
  const maskStops = ["#000 0"];
  for (const percent of thumbPositions) {
    const position = getRailPosition(percent);
    maskStops.push(
      `#000 calc(${position} - var(--md-comp-slider-track-space))`,
      `transparent calc(${position} - var(--md-comp-slider-track-space))`,
      `transparent calc(${position} + var(--md-comp-slider-track-space))`,
      `#000 calc(${position} + var(--md-comp-slider-track-space))`,
    );
  }
  maskStops.push("#000 100%");
  const decorationStyle: SliderDecorationStyle = {
    "--_slider-decoration-mask": `linear-gradient(var(--_slider-mask-direction), ${maskStops.join(", ")})`,
    "--_slider-icon-thumb-position": getRailPosition(thumbPercent),
  };
  const modifiers = [
    `size-${size}`,
    range && "range",
    centered && "centered",
    orientation === "vertical" && "vertical",
    disabled && "disabled",
    Boolean(iconToRender) && "with-icon",
  ].filter((modifier): modifier is string => Boolean(modifier));

  return (
    <div
      {...slider.groupProps}
      {...sliderBem({ modifiers, extra: className ?? "" })}
      data-pointer-moving={isPointerMoving || undefined}
      data-icon-placement={
        hasInsetIcon ? (iconNeedsInactiveTrack ? "inactive" : "active") : undefined
      }
      style={style}
    >
      {label !== undefined && label !== null && (
        <label {...slider.labelProps} {...sliderBem({ element: "label" })}>
          {label}
        </label>
      )}
      <div {...slider.trackProps} {...sliderBem({ element: "track" })} {...trackPointerProps}>
        <span
          {...sliderBem({ element: "track-surface" })}
          style={decorationStyle}
          aria-hidden="true"
        >
          {trackSegments.map((segment, index) => {
            const start =
              segment.startPercent === 0 && !segment.startAtThumb
                ? "0px"
                : getRailPosition(segment.startPercent);
            const end =
              segment.endPercent === 1 && !segment.endAtThumb
                ? "100%"
                : getRailPosition(segment.endPercent);
            const segmentStyle: SliderStyle = {
              "--_slider-segment-end-gap": segment.endAtThumb
                ? "var(--md-comp-slider-track-space)"
                : "0px",
              "--_slider-segment-size": `calc(${end} - ${start})`,
              "--_slider-segment-start": start,
              "--_slider-segment-start-gap": segment.startAtThumb
                ? "var(--md-comp-slider-track-space)"
                : "0px",
            };

            // Stable ordered keys let each segment transition between value positions.
            return (
              <span
                key={index}
                {...sliderBem({
                  element: "track-segment",
                  modifier: { active: segment.active },
                })}
                style={segmentStyle}
              />
            );
          })}
          <span {...sliderBem({ element: "decorations" })}>
            {stopPositions.map((percent) => {
              const position = getRailPosition(percent);

              return (
                <span
                  key={percent}
                  {...sliderBem({
                    element: "stop",
                    modifier: {
                      active: percent >= startPercent && percent <= endPercent,
                    },
                  })}
                  style={
                    orientation === "vertical"
                      ? { insetBlockEnd: `calc(${position} - 2px)` }
                      : { insetInlineStart: position }
                  }
                />
              );
            })}
          </span>
          {iconToRender && <span {...sliderBem({ element: "icon" })}>{iconToRender}</span>}
        </span>
        <div {...sliderBem({ element: "rail" })} ref={trackRef}>
          <SliderThumb
            inputRef={inputRef}
            index={0}
            labelledBy={labelledBy}
            state={state}
            thumbLabel={range ? thumbLabels[0] : undefined}
            trackRef={trackRef}
          />
          {range && (
            <SliderThumb
              index={1}
              labelledBy={labelledBy}
              state={state}
              thumbLabel={thumbLabels[1]}
              trackRef={trackRef}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function Slider({
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  formatOptions,
  icon,
  minValueIcon,
  isDisabled = false,
  label,
  maxValue = 1,
  minValue = 0,
  onValueChange,
  onValueChangeFinished,
  orientation = "horizontal",
  size = "xs",
  step,
  style,
  className,
  value,
  variant = "standard",
  ...props
}: SliderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const giveStepFeedback = useSliderHaptics(step);
  // The parent owns the value, so a native reset leaves it unchanged.
  const resetting = useNativeFormReset(inputRef, () => {});
  const effectiveStep = getEffectiveStep(minValue, maxValue, step);
  const numberFormatter = useMemo(
    () =>
      // oxlint-disable-next-line project/prefer-shared-intl -- Callers choose the options.
      new Intl.NumberFormat("en-GB", {
        maximumFractionDigits: 2,
        ...formatOptions,
      }),
    [formatOptions],
  );
  const state = useSliderState({
    ...props,
    value,
    onChange: (next) => {
      if (resetting.current || inputRef.current?.matches(":disabled")) return;
      if (next !== value) giveStepFeedback();
      onValueChange(next);
    },
    onChangeEnd: (next) => {
      if (!inputRef.current?.matches(":disabled")) onValueChangeFinished?.(next);
    },
    isDisabled,
    minValue,
    maxValue,
    orientation,
    step: effectiveStep,
    numberFormatter,
  });
  const ariaProps: AriaSliderProps<number | [number, number]> = {
    ...props,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    label,
    isDisabled,
    minValue,
    maxValue,
    orientation,
    step: effectiveStep,
  };

  return (
    <SliderVisual
      inputRef={inputRef}
      ariaProps={ariaProps}
      className={className}
      centered={variant === "centered"}
      disabled={isDisabled}
      icon={icon}
      minValueIcon={minValueIcon}
      label={label}
      maxValue={maxValue}
      minValue={minValue}
      orientation={orientation}
      range={false}
      size={size}
      state={state}
      step={step}
      style={style}
      thumbLabels={[copy.rangeStart, copy.rangeEnd]}
    />
  );
}

export function RangeSlider({
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  formatOptions,
  isDisabled = false,
  label,
  maxValue = 1,
  minValue = 0,
  onValueChange,
  onValueChangeFinished,
  size = "xs",
  step,
  style,
  className,
  thumbLabels = [copy.rangeStart, copy.rangeEnd],
  value,
  ...props
}: RangeSliderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const giveStepFeedback = useSliderHaptics(step);
  // React Aria resets each thumb from the same stale value; keep the parent's value instead.
  const resetting = useNativeFormReset(inputRef, () => {});
  const effectiveStep = getEffectiveStep(minValue, maxValue, step);
  const numberFormatter = useMemo(
    () =>
      // oxlint-disable-next-line project/prefer-shared-intl -- Callers choose the options.
      new Intl.NumberFormat("en-GB", {
        maximumFractionDigits: 2,
        ...formatOptions,
      }),
    [formatOptions],
  );
  const state = useSliderState({
    ...props,
    value,
    onChange: (next) => {
      if (resetting.current || inputRef.current?.matches(":disabled")) return;
      if (next[0] !== value[0] || next[1] !== value[1]) giveStepFeedback();
      onValueChange(next);
    },
    onChangeEnd: (next) => {
      if (!inputRef.current?.matches(":disabled")) onValueChangeFinished?.(next);
    },
    isDisabled,
    minValue,
    maxValue,
    orientation: "horizontal",
    step: effectiveStep,
    numberFormatter,
  });
  const ariaProps: AriaSliderProps<number | [number, number]> = {
    ...props,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    label,
    isDisabled,
    minValue,
    maxValue,
    orientation: "horizontal",
    step: effectiveStep,
  };

  return (
    <SliderVisual
      inputRef={inputRef}
      ariaProps={ariaProps}
      className={className}
      centered={false}
      disabled={isDisabled}
      label={label}
      maxValue={maxValue}
      minValue={minValue}
      orientation="horizontal"
      range
      size={size}
      state={state}
      step={step}
      style={style}
      thumbLabels={thumbLabels}
    />
  );
}

import type { ChangeEvent } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";

const sliderBem = BEMHelper("color-slider");

export interface ColorSliderProps {
  label: string;
  valueText?: string;
  min: number;
  max: number;
  /** An integer matching the native range's step. */
  value: number;
  /** Comma-separated `linear-gradient` color stops for the track. */
  gradient: string;
  onValueChange: (value: number) => void;
}

export function ColorSlider({
  gradient,
  label,
  max,
  min,
  onValueChange,
  value,
  valueText,
}: ColorSliderProps) {
  const { handlers, ripple } = useRipple<HTMLInputElement>({}, true);
  const fraction = (value - min) / (max - min);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onValueChange(event.currentTarget.valueAsNumber);
  };

  return (
    <div
      {...sliderBem()}
      style={{ "--_color-slider-track": gradient, "--_color-slider-fraction": fraction }}
    >
      <input
        {...sliderBem({ element: "input" })}
        {...handlers}
        type="range"
        aria-label={label}
        aria-valuetext={valueText}
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={handleChange}
      />
      <span {...sliderBem({ element: "handle" })} aria-hidden="true">
        <span {...sliderBem({ element: "state" })}>{ripple}</span>
        <span {...sliderBem({ element: "thumb" })} />
      </span>
    </div>
  );
}

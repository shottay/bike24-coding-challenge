"use client";

import { useId, type CSSProperties } from "react";
import styles from "./QuantitySlider.module.css";

export interface QuantitySliderProps {
  readonly id?: string;
  readonly label: string;
  readonly value: number;
  readonly min?: number;
  readonly max: number;
  readonly step?: number;
  readonly disabled?: boolean;
  readonly hint?: string;
  readonly onChange: (nextValue: number) => void;
  readonly formatValueText?: (value: number, max: number) => string;
  readonly className?: string;
}

type SliderCSSProperties = CSSProperties & {
  "--attr-min": number;
  "--attr-max": number;
  "--control-value": number;
};

export function QuantitySlider({
  id,
  label,
  value,
  min = 0,
  max,
  step = 1,
  disabled = false,
  hint,
  onChange,
  formatValueText,
  className,
}: QuantitySliderProps) {
  const generatedId = useId();
  const sliderId = id ?? generatedId;
  const hintId = `${sliderId}-hint`;

  const clampedValue = Math.min(max, Math.max(min, Math.round(value)));
  const safeAttrMax = max > min ? max : min + 1;
  const valueText = formatValueText
    ? formatValueText(clampedValue, max)
    : `${clampedValue} of ${max}`;

  const sliderStyle: SliderCSSProperties = {
    "--attr-min": min,
    "--attr-max": safeAttrMax,
    "--control-value": clampedValue,
  };

  const containerClasses = [styles.container, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={containerClasses}>
      <div className={styles.labelRow}>
        <label htmlFor={sliderId} className={styles.label}>
          {label}
        </label>
        <span className={styles.valueOutput}>
          {clampedValue} / {max}
        </span>
      </div>

      {hint ? (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      ) : null}

      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampedValue}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        aria-valuetext={valueText}
        className={styles.input}
        style={sliderStyle}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />

      <div className={styles.bounds} aria-hidden="true">
        <span>{min}</span>
        <span>Max {max}</span>
      </div>
    </div>
  );
}

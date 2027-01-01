import type { ReactNode } from "react";
import chevronDown from "../assets/icons/chevron-down.svg";
import chevronSmall from "../assets/icons/chevron-small.svg";
import chevronUp from "../assets/icons/chevron-up.svg";
import muted from "../assets/icons/muted.svg";
import next from "../assets/icons/next.svg";
import pause from "../assets/icons/pause.svg";
import play from "../assets/icons/play.svg";
import previous from "../assets/icons/previous.svg";
import repeat from "../assets/icons/repeat.svg";
import search from "../assets/icons/search.svg";
import volume from "../assets/icons/volume.svg";

/** Exported from Figma, with their size there. The two volume icons are drawn to match. */
const ICONS = {
  "chevron-down": [chevronDown, 16],
  "chevron-small": [chevronSmall, 13],
  "chevron-up": [chevronUp, 20],
  muted: [muted, 19],
  next: [next, 19],
  pause: [pause, 22],
  play: [play, 22],
  previous: [previous, 19],
  repeat: [repeat, 15],
  search: [search, 16],
  volume: [volume, 19],
} as const;

/** Drawn as a mask, so the icon takes the text colour of either theme. */
export function Icon({ name }: { name: keyof typeof ICONS }) {
  const [url, side] = ICONS[name];
  return <span className="icon" aria-hidden="true" style={{ width: side, height: side, maskImage: `url("${url}")` }} />;
}

type SegmentedProps<T extends string | number> = {
  label: string;
  options: readonly { value: T; label: string; name?: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
};

export function Segmented<T extends string | number>({ label, options, value, onChange, disabled, className = "" }: SegmentedProps<T>) {
  return (
    <div className={`segmented ${className}`} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-label={option.name}
          aria-pressed={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, children, note }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; note?: string }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="switch-text">
        {children}
        {note && <span className="switch-note">{note}</span>}
      </span>
      <span className="switch-track" />
    </button>
  );
}

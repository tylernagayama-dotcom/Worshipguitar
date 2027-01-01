import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatTime, type SongModel, type Span } from "../music/songModel";
import type { Clock, Practice } from "../player/usePractice";
import { NORMAL_VOLUME, type Volume } from "../player/volume";
import { rangeOf, selectionName } from "../practice/selection";
import { LOOPS_PER_STEP, SPEEDS } from "../practice/trainer";
import { Icon, Segmented, Switch } from "./controls";
import { useCompact } from "./hooks";

type Props = { song: SongModel; practice: Practice };

export function PlaybackBar({ song, practice }: Props) {
  const compact = useCompact();
  const { selection, status, looping, tempo } = practice;
  const range = rangeOf(song, selection);
  const step = song.steps[practice.stepIndex]!;
  const section = selection.kind === "section" ? selection.index : step.section;
  const goTo = (index: number) => {
    const target = Math.min(song.sections.length - 1, Math.max(0, index));
    // Listening to the full song, these only move. Otherwise they change the part.
    if (selection.kind === "song") practice.seek(song.steps.findIndex((s) => s.section === target));
    else practice.select({ kind: "section", index: target });
  };

  const track = (
    <div className="track">
      <p className="track-title">{song.info.title}</p>
      <p className="track-part" data-testid="track-part">
        {selectionName(song, selection)} · {formatTime(range?.startTime ?? 0)}–{formatTime(range?.endTime ?? song.endTime)}
      </p>
    </div>
  );
  const transport = (
    <div className="transport">
      <button type="button" className="icon-button" aria-label="Previous section" onClick={() => goTo(section - 1)}>
        <Icon name="previous" />
      </button>
      <button
        type="button"
        className="play"
        aria-label={status === "loading" ? "Loading sound" : status === "failed" ? "Sound unavailable" : status === "playing" ? "Pause" : "Play"}
        disabled={status === "loading" || status === "failed"}
        onClick={practice.playPause}
      >
        {status === "loading" ? <span className="spinner" /> : <Icon name={status === "playing" ? "pause" : "play"} />}
      </button>
      <button type="button" className="icon-button" aria-label="Next section" onClick={() => goTo(section + 1)}>
        <Icon name="next" />
      </button>
      <VolumeControl volume={practice.volume} onChange={practice.setVolume} />
    </div>
  );
  const timeline = <Timeline song={song} clock={practice.clock} range={range} looping={looping} onSeek={practice.seek} />;
  const settings = (
    <div className="practice-settings">
      <SpeedMenu practice={practice} compact={compact} />
      <button type="button" className="button loop" aria-pressed={looping} aria-label="Loop" onClick={() => practice.setLooping(!looping)}>
        <Icon name="repeat" />
        {looping ? "Loop on" : "Loop off"}
      </button>
    </div>
  );

  return (
    <footer className="playback" aria-label="Playback">
      {tempo.training && (
        <div className="trainer" data-testid="trainer">
          <p role="status">
            <strong>{tempo.speed}×</strong>{" "}
            {tempo.speed === 1 ? "Full speed. Well done." : `Loop ${tempo.loops + 1} of ${LOOPS_PER_STEP}, then a little faster`}
          </p>
          {tempo.speed < 1 && (
            <button type="button" className="button" onClick={practice.hold}>
              Not yet
            </button>
          )}
        </div>
      )}
      {compact ? (
        <div className="bar">
          <div className="bar-top">
            {track}
            {settings}
          </div>
          {timeline}
          {transport}
        </div>
      ) : (
        <div className="bar">
          {track}
          <div className="bar-middle">
            {transport}
            {timeline}
          </div>
          {settings}
        </div>
      )}
    </footer>
  );
}

function VolumeControl({ volume, onChange }: { volume: Volume; onChange: (volume: Volume) => void }) {
  const silent = volume.muted || volume.level === 0;
  const shown = Math.round(volume.muted ? 0 : volume.level * 100);
  return (
    <div className="volume">
      <button
        type="button"
        className="icon-button"
        aria-label={silent ? "Turn sound on" : "Mute"}
        // Sound that was dragged down to nothing comes back at the normal volume.
        onClick={() => onChange({ level: volume.level || NORMAL_VOLUME, muted: !silent })}
      >
        <Icon name={silent ? "muted" : "volume"} />
      </button>
      <div className="slider">
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={shown}
          aria-label="Volume"
          aria-valuetext={`${shown}%`}
          onChange={(e) => onChange({ level: Number(e.target.value) / 100, muted: false })}
        />
        <i className="rail" />
        <i className="rail-done" style={{ width: `${shown}%` }} />
        <i className="handle" style={{ left: `${shown}%` }} />
      </div>
    </div>
  );
}

type TimelineProps = { song: SongModel; clock: Clock; range: Span | null; looping: boolean; onSeek: (step: number) => void };

function Timeline({ song, clock, range, looping, onSeek }: TimelineProps) {
  const time = useSyncExternalStore(clock.subscribe, clock.get);
  const [dragged, setDragged] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const shown = dragged ?? time;
  const percent = (ms: number) => `${(ms / song.endTime) * 100}%`;

  // React's onChange follows the drag. The browser's own "change" event marks the release.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const commit = () => {
      const ms = Number(el.value);
      setDragged(null);
      onSeek(Math.max(0, song.steps.findLastIndex((s) => s.startTime <= ms + 1)));
    };
    el.addEventListener("change", commit);
    return () => el.removeEventListener("change", commit);
  }, [onSeek, song]);

  return (
    <div className="timeline">
      <span data-testid="time">{formatTime(shown)}</span>
      <div className="slider">
        <input
          ref={input}
          type="range"
          min={0}
          max={Math.floor(song.endTime)}
          step={1}
          value={Math.round(shown)}
          aria-label="Position in the song"
          aria-valuetext={`${formatTime(shown)} of ${formatTime(song.endTime)}`}
          onChange={(e) => setDragged(Number(e.target.value))}
          onKeyDown={(e) => {
            const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
            if (!by) return;
            e.preventDefault();
            const at = Math.max(0, song.steps.findLastIndex((s) => s.startTime <= time + 1));
            onSeek(Math.min(song.steps.length - 1, Math.max(0, at + by)));
          }}
        />
        <i className="rail" />
        {range && (
          <i
            className="rail-range"
            data-testid="loop-range"
            data-looping={looping}
            style={{ left: percent(range.startTime), width: percent(range.endTime - range.startTime) }}
          />
        )}
        <i className="rail-done" style={{ width: percent(shown) }} />
        <i className="handle" style={{ left: percent(shown) }} />
      </div>
      <span>{formatTime(song.endTime)}</span>
    </div>
  );
}

function SpeedMenu({ practice, compact }: { practice: Practice; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const { tempo } = practice;

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>(".speed-menu [aria-pressed=true]")?.focus();
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      opener.current?.focus();
    };
    addEventListener("pointerdown", outside);
    addEventListener("focusin", outside);
    addEventListener("keydown", escape);
    return () => {
      removeEventListener("pointerdown", outside);
      removeEventListener("focusin", outside);
      removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="speed" ref={root}>
      <button
        ref={opener}
        type="button"
        className="button speed-button"
        aria-expanded={open}
        aria-label={`Speed: ${tempo.speed}×`}
        onClick={() => setOpen(!open)}
      >
        {tempo.speed}×{compact ? "" : " speed"}
        <Icon name="chevron-small" />
      </button>
      {open && (
        <div className="speed-menu" role="group" aria-label="Speed and practice help">
          <Segmented
            label="Speed"
            options={SPEEDS.map((speed) => ({ value: speed, label: `${speed}×` }))}
            value={tempo.speed}
            onChange={practice.setSpeed}
          />
          <Switch on={tempo.training} onChange={practice.setTraining} note="Starts at 0.5× and rises one step after every three loops.">
            Speed trainer
          </Switch>
          <Switch on={practice.countIn} onChange={practice.setCountIn} note="One bar of clicks before you start.">
            Count-in
          </Switch>
        </div>
      )}
    </div>
  );
}

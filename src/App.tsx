import { useState } from "react";
import { Fretboard } from "./fretboard/Fretboard";
import { fingerName, type SoundingNote } from "./music/notes";
import { useTabPlayer, type PlayerStatus } from "./player/useTabPlayer";
import { testPattern } from "./songs/testPattern";

const SPEEDS = [0.5, 1];
const PLAY_LABEL: Record<PlayerStatus, string> = {
  loading: "Loading sound…",
  ready: "Play",
  playing: "Pause",
  failed: "Sound unavailable",
};

function describe(note: SoundingNote): string {
  const place = note.fret === 0 ? "open" : `fret ${note.fret}`;
  const finger = note.finger === null ? "" : ` · ${fingerName(note.finger)}`;
  return `${note.name} · ${note.string.name} string, ${place}${finger}`;
}

export function App() {
  const [speed, setSpeed] = useState(1);
  const { host, status, notes, playPause, stop } = useTabPlayer(testPattern, speed);

  return (
    <main>
      <p className="brand">Worship Guitar</p>
      <h1>Test pattern</h1>
      <p className="muted">Phase 1: hear it and see it</p>

      <Fretboard notes={notes} />

      <p className="readout">
        <span className="muted">Current note</span>{" "}
        <span data-testid="readout">{notes.length > 0 ? notes.map(describe).join(", ") : "–"}</span>
      </p>

      <div className="controls">
        <button className="play" onClick={playPause} disabled={status === "loading" || status === "failed"}>
          {PLAY_LABEL[status]}
        </button>
        <button onClick={stop} disabled={status === "loading" || status === "failed"}>
          Back to start
        </button>
        <div className="segmented" role="group" aria-label="Speed">
          {SPEEDS.map((s) => (
            <button key={s} aria-pressed={s === speed} onClick={() => setSpeed(s)}>
              {s}×
            </button>
          ))}
        </div>
      </div>

      {status === "failed" && <p role="alert">The guitar sound did not load. Check your connection and reload the page.</p>}

      <h2>Tab</h2>
      <p className="muted">Normal tab: high e on top, read left to right.</p>
      <div ref={host} className="tab" />
    </main>
  );
}

import { useState } from "react";
import privateSongs from "virtual:private-songs";
import { Fretboard, type LabelMode } from "./fretboard/Fretboard";
import type { SoundingNote } from "./music/notes";
import { buildSong, following, formatTime, nextPicked, type Step } from "./music/songModel";
import { usePractice } from "./player/usePractice";
import { rangeOf } from "./practice/selection";
import { practicePattern } from "./songs/practicePattern";
import { Icon, Segmented, Switch } from "./ui/controls";
import { useCompact, useSpaceBar } from "./ui/hooks";
import { PhraseCard } from "./ui/PhraseCard";
import { PlaybackBar } from "./ui/PlaybackBar";
import { TabStrip } from "./ui/TabStrip";

// Until the song list arrives, the local site opens the first private song.
const song = buildSong(privateSongs[0] ?? practicePattern);
const LABELS = [
  { value: "note", label: "Note" },
  { value: "fret", label: "Fret #", name: "Fret number" },
  { value: "nashville", label: "Nash#", name: "Nashville number" },
] as const;
const OCTAVES = [
  { value: -1, label: "−1", name: "Down one octave" },
  { value: 0, label: "Original", name: "Original octave" },
  { value: 1, label: "+1", name: "Up one octave" },
] as const;

function describe(note: SoundingNote): string {
  const place = note.fret === 0 ? "open" : `fret ${note.fret}`;
  const slide = note.slideTo === null ? "" : `, slide to fret ${note.slideTo}`;
  return `${note.name}  ·  ${note.string.name} string, ${place}${slide}  ·  Nashville ${note.nashville}`;
}

/** In a long rest, the card shows the phrase to get ready for. */
function phraseFor(step: Step): number {
  if (step.phrase >= 0) return step.phrase;
  const coming = song.phrases.findIndex((p) => p.start >= step.start);
  return coming >= 0 ? coming : song.phrases.length - 1;
}

export function App() {
  const compact = useCompact();
  const practice = usePractice(song);
  const [labels, setLabels] = useState<LabelMode>("note");
  const [showHand, setShowHand] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useSpaceBar(practice.playPause);

  const { selection, looping, status } = practice;
  const step = song.steps[practice.stepIndex]!;
  const range = rangeOf(song, selection);
  const next = nextPicked(song.steps, step.index, range, looping);
  const phrase = selection.kind === "phrase" ? selection.index : phraseFor(step);
  const readout = step.notes.length > 0 ? step.notes.map(describe).join(", ") : "Rest";
  const original = song.key === song.info.originalKey;

  // Keys and octaves arrive in phase 4.
  const keyMenu = (
    <button type="button" className="button key" disabled title="Changing key comes later">
      Key: {song.key}
      {original && " (Original)"}
      <Icon name="chevron-down" />
    </button>
  );
  const labelMode = <Segmented label="Note labels" options={LABELS} value={labels} onChange={setLabels} />;
  const octave = <Segmented className="octave" label="Octave" options={OCTAVES} value={0} onChange={() => {}} disabled />;
  const hand = (
    <Switch on={showHand} onChange={setShowHand}>
      Show hand
    </Switch>
  );
  const brand = <p className="brand">Worship Guitar</p>;

  return (
    <>
      <main>
        <header className="top">
          {!compact && brand}
          <button type="button" className="button search" disabled title="Search arrives with the song list">
            <Icon name="search" />
            Search
          </button>
        </header>

        <div className="song">
          {compact && brand}
          <h1>{song.info.title}</h1>
          <p>Lead guitar practice</p>
        </div>

        <section className="neck-area" aria-label="Fretboard">
          {compact ? (
            <div className="settings">
              <button type="button" className="settings-toggle" aria-expanded={settingsOpen} aria-controls="settings" onClick={() => setSettingsOpen(!settingsOpen)}>
                <span>
                  <strong>Fretboard settings</strong>
                  <span className="settings-summary">
                    Key {song.key} · {LABELS.find((l) => l.value === labels)!.label} · Original octave · Hand {showHand ? "on" : "off"}
                  </span>
                </span>
                <Icon name="chevron-up" />
              </button>
              {settingsOpen && (
                <div id="settings" className="settings-panel">
                  <div><span>Song key</span>{keyMenu}</div>
                  <div><span>Note labels</span>{labelMode}</div>
                  <div><span>Octave</span>{octave}</div>
                  <div><span>Fingering</span>{hand}</div>
                </div>
              )}
            </div>
          ) : (
            <div className="display-controls">
              {keyMenu}
              <div>
                {labelMode}
                <div className="octave-group"><span>Octave</span>{octave}</div>
                {hand}
              </div>
            </div>
          )}

          <Fretboard
            step={step}
            next={next}
            following={following(song.steps, step.index, range, looping)}
            labels={labels}
            showHand={showHand}
            clock={practice.clock}
            speed={practice.tempo.speed}
            strike={status === "playing" && !practice.counting ? practice.strikes : null}
          />

          <p className="readout">
            <span>{practice.counting ? "Count-in" : "Current note"}</span>
            <span data-testid="readout">{readout}</span>
          </p>
          <p className="visually-hidden" aria-live="polite">
            {status === "playing" ? "" : readout}
          </p>
        </section>

        <TabStrip
          song={song}
          api={practice.api}
          host={practice.host}
          stepIndex={step.index}
          playing={status === "playing"}
          onSeek={practice.seek}
          onClear={practice.clear}
          onLoop={(from, to) => {
            practice.select({ kind: "stretch", from, to });
            practice.setLooping(true);
          }}
        />

        <PhraseCard
          phrases={song.phrases}
          index={phrase}
          looping={selection.kind === "phrase" && looping}
          onSelect={(index) => practice.select({ kind: "phrase", index })}
          onLoop={(on) => {
            if (on && selection.kind !== "phrase") practice.select({ kind: "phrase", index: phrase });
            practice.setLooping(on);
          }}
        />

        <section className="parts" aria-labelledby="parts-title">
          <div className="parts-heading">
            <h2 id="parts-title">Part selection</h2>
            <p>Select a part to play.</p>
          </div>
          <div className="parts-row">
            <button type="button" aria-pressed={selection.kind === "song"} onClick={() => practice.select({ kind: "song" })}>
              <span>Full song</span>
              <span>0:00</span>
            </button>
            {song.sections.map((section, index) => (
              <button
                key={section.start}
                type="button"
                aria-pressed={selection.kind === "section" && selection.index === index}
                onClick={() => practice.select({ kind: "section", index })}
              >
                <span>{section.name}</span>
                <span>{formatTime(section.startTime)}</span>
              </button>
            ))}
          </div>
        </section>

        {status === "failed" && (
          <p role="alert">The guitar sound did not load. Check your connection and reload the page.</p>
        )}
      </main>
      <PlaybackBar song={song} practice={practice} />
    </>
  );
}

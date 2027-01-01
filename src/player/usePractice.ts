import {
  AlphaTabApi,
  AttributionPosition,
  AttributionSide,
  LayoutMode,
  model,
  NotationElement,
  PlayerMode,
  ScrollMode,
  StaveProfile,
  synth,
  type Settings,
} from "@coderline/alphatab";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { SLIDE_SHARE } from "../fretboard/pose";
import { stepAt, stepForBeats, type SongModel, type Span } from "../music/songModel";
import { rangeOf, type Selection } from "../practice/selection";
import { tempoReducer, type Speed } from "../practice/trainer";
import { applyPlayback, moveTo, setRange, webAudio } from "./commands";
import { createTone, echoSeconds, type Tone } from "./tone";
import { savedVolume, saveVolume } from "./volume";

export type PlayerStatus = "loading" | "ready" | "playing" | "failed";

/** Song time in milliseconds. Kept outside React state because it changes many times a second. */
export type Clock = { get: () => number; subscribe: (changed: () => void) => () => void };

function createClock() {
  let time = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => time,
    set: (next: number) => {
      time = next;
      listeners.forEach((changed) => changed());
    },
    subscribe: (changed: () => void) => {
      listeners.add(changed);
      return () => listeners.delete(changed);
    },
  };
}

/** The tab is drawn with the colours of the current theme. */
function applyTheme(settings: Settings) {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => model.Color.fromJson(css.getPropertyValue(name).trim())!;
  const { resources } = settings.display;
  resources.mainGlyphColor = color("--text");
  resources.secondaryGlyphColor = color("--text-2");
  resources.staffLineColor = color("--button-border");
  resources.barSeparatorColor = color("--button-border");
  resources.barNumberColor = color("--accent");
  resources.scoreInfoColor = color("--text");
  const font = (size: number) => new model.Font("Inter Variable", size, model.FontStyle.Plain, model.FontWeight.Bold);
  resources.tablatureFont = font(13);
  resources.elementFonts.set(NotationElement.EffectMarker, font(13));
  resources.elementFonts.set(NotationElement.EffectTempo, font(12));
}

/**
 * Plays a song with alphaTab and keeps what the visitor is practising.
 *
 * The current step comes from alphaTab's own beat events and there is no second
 * timer, so dots cannot drift from the sound. alphaTab only sends those events
 * for a score it has drawn, and asks for that drawing and its logo to stay
 * visible, so `host` is the tab strip on the page.
 */
export function usePractice(song: SongModel) {
  const host = useRef<HTMLDivElement>(null);
  const [api, setApi] = useState<AlphaTabApi | null>(null);
  // Kept apart on purpose. While loading, alphaTab reports "paused" before it can
  // play, and it can report "ready" again after playing has started.
  const [load, setLoad] = useState<"loading" | "ready" | "failed">("loading");
  const [playing, setPlaying] = useState(false);
  const [counting, setCounting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  /** Goes up with every beat played, so a repeated note is seen as struck again. */
  const [strikes, setStrikes] = useState(0);
  const [tone, setTone] = useState<Tone | null>(null);
  const [selection, setSelection] = useState<Selection>({ kind: "song" });
  const [looping, setLoopingState] = useState(false);
  const [countIn, setCountIn] = useState(false);
  const [tempo, dispatch] = useReducer(tempoReducer, { speed: 1, training: false, loops: 0 });
  const [volume, setVolume] = useState(savedVolume);
  const [clock] = useState(createClock);
  /** What the player should do once its sound has loaded. */
  const wanted = useRef<{ range: Span | null; tick: number }>({ range: null, tick: 0 });

  useEffect(() => {
    if (!host.current) return;
    const player = new AlphaTabApi(host.current, {
      core: { fontDirectory: `${import.meta.env.BASE_URL}font/` },
      display: {
        layoutMode: LayoutMode.Horizontal,
        staveProfile: StaveProfile.Tab,
        scale: 1.1,
        padding: [0, 8, 0, 8],
        attributionPosition: AttributionPosition.FirstBar,
        attributionSide: AttributionSide.Below,
      },
      notation: {
        // The page already shows the title.
        elements: new Map([
          [NotationElement.ScoreTitle, false],
          [NotationElement.GuitarTuning, false],
          [NotationElement.TrackNames, false],
        ]),
      },
      player: {
        playerMode: PlayerMode.EnabledSynthesizer,
        soundFont: `${import.meta.env.BASE_URL}soundfont/default.sf3`,
        scrollMode: ScrollMode.Off,
        enableUserInteraction: false,
        slide: { shiftSlideDurationRatio: SLIDE_SHARE },
      },
    });
    const isPlaying = () => player.playerState === synth.PlayerState.Playing;

    let prepared = false;
    player.playerReady.on(() => {
      setLoad("ready");
      if (prepared) return;
      prepared = true;
      const { range, tick } = wanted.current;
      if (range) setRange(player, range);
      if (tick > 0) moveTo(player, tick);
      const output = webAudio(player);
      if (output?.context) {
        const pedals = createTone(output.context);
        output.destination = pedals.input;
        setTone(pedals);
      }
    });
    player.soundFontLoadFailed.on(() => setLoad("failed"));
    player.error.on((error) => console.error("alphaTab:", error));
    player.playerStateChanged.on((e) => {
      const started = e.state === synth.PlayerState.Playing;
      setPlaying(started);
      setCounting(started && player.countInVolume > 0);
      // At the end alphaTab jumps back to the start while it still says "playing".
      if (e.stopped) setStepIndex(stepAt(song.steps, wanted.current.range?.start ?? 0));
    });
    player.playerPositionChanged.on((e) => {
      clock.set(Math.min(song.endTime, song.timeAt(e.currentTick)));
      if (!e.isSeek) setCounting(false);
      if (!isPlaying()) setStepIndex(stepAt(song.steps, e.currentTick));
    });
    player.activeBeatsChanged.on((e) => {
      const index = stepForBeats(song.steps, e.activeBeats, player.tickPosition);
      setStepIndex(index);
      // A held-over note, or one reached by a slide, is not picked, so its string just rings on.
      const { notes } = song.steps[index]!;
      if (notes.length === 0 || notes.some((n) => !n.slidInto && !n.tied)) setStrikes((n) => n + 1);
    });
    // Sent at the end of every pass through a loop too.
    player.playerFinished.on(() => {
      if (player.isLooping) dispatch({ type: "loopFinished" });
    });

    applyTheme(player.settings);
    player.updateSettings();
    player.renderScore(song.score, [song.track]);
    setApi(player);

    const light = matchMedia("(prefers-color-scheme: light)");
    const repaint = () => {
      applyTheme(player.settings);
      player.updateSettings();
      player.render();
    };
    light.addEventListener("change", repaint);

    return () => {
      light.removeEventListener("change", repaint);
      setApi(null);
      setTone(null);
      player.destroy();
    };
  }, [song, clock]);

  useEffect(() => {
    if (api) applyPlayback(api, tempo.speed, looping, countIn);
  }, [api, tempo.speed, looping, countIn]);

  useEffect(() => tone?.setEcho(echoSeconds(song.score.tempo, tempo.speed)), [tone, song, tempo.speed]);
  useEffect(() => tone?.setSpace(!counting), [tone, counting]);
  useEffect(() => {
    tone?.setVolume(volume);
    saveVolume(volume);
  }, [tone, volume]);

  const ready = load === "ready";

  /** Shows a place at once. While playing, alphaTab reports the move itself. */
  const show = useCallback(
    (tick: number) => {
      wanted.current.tick = tick;
      if (playing) return;
      clock.set(song.timeAt(tick));
      setStepIndex(stepAt(song.steps, tick));
    },
    [clock, playing, song],
  );

  const setLooping = useCallback((on: boolean) => {
    setLoopingState(on);
    // The trainer counts loops, so it cannot run without one.
    if (!on) dispatch({ type: "train", on: false });
  }, []);

  const select = useCallback(
    (next: Selection) => {
      const range = rangeOf(song, next);
      setSelection(next);
      dispatch({ type: "hold" });
      wanted.current.range = range;
      if (api && ready) {
        setRange(api, range);
        if (!range) moveTo(api, 0);
      }
      show(range?.start ?? 0);
    },
    [api, ready, show, song],
  );

  /** Drops the chosen part without moving. */
  const clear = useCallback(() => {
    setSelection({ kind: "song" });
    setLooping(false);
    wanted.current.range = null;
    if (api && ready) setRange(api, null);
  }, [api, ready, setLooping]);

  /** Moves to a step. Leaving the chosen part turns the loop off. */
  const seek = useCallback(
    (index: number) => {
      const { start } = song.steps[index]!;
      const { range } = wanted.current;
      if (range && (start < range.start || start >= range.end)) clear();
      if (api && ready) moveTo(api, start);
      show(start);
    },
    [api, clear, ready, show, song],
  );

  const playPause = useCallback(() => {
    if (api && ready) api.playPause();
  }, [api, ready]);

  const setSpeed = useCallback((speed: Speed) => dispatch({ type: "speed", speed }), []);
  const hold = useCallback(() => dispatch({ type: "hold" }), []);
  const setTraining = useCallback((on: boolean) => {
    dispatch({ type: "train", on });
    if (on) setLoopingState(true);
  }, []);

  const status: PlayerStatus = ready && playing ? "playing" : load;
  return {
    host, api, status, counting, clock, stepIndex, strikes, selection, looping, tempo, countIn, volume, setVolume,
    playPause, select, seek, clear, setLooping, setSpeed, setTraining, hold, setCountIn,
  };
}

export type Practice = ReturnType<typeof usePractice>;

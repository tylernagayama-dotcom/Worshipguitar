import { AlphaTabApi, LayoutMode, model, NotationElement, PlayerMode, ScrollMode, StaveProfile, synth } from "@coderline/alphatab";
import { useCallback, useEffect, useRef, useState } from "react";
import { readNotes, type SoundingNote } from "../music/notes";

export type PlayerStatus = "loading" | "ready" | "playing" | "failed";

/**
 * Plays a score with alphaTab. The sounding notes come from alphaTab's own beat
 * events and there is no second timer, so dots cannot drift from the sound.
 *
 * alphaTab only sends those events for a score it has drawn, and its licence
 * notes ask for the drawn score to stay visible. So `host` must be on the page.
 */
export function useTabPlayer(tex: string, speed: number) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<AlphaTabApi | null>(null);
  // Kept apart on purpose. While loading, alphaTab reports "paused" before it can
  // play, and it can report "ready" again after playing has started.
  const [load, setLoad] = useState<"loading" | "ready" | "failed">("loading");
  const [playing, setPlaying] = useState(false);
  const [notes, setNotes] = useState<SoundingNote[]>([]);

  useEffect(() => {
    if (!host.current) return;
    const color = (hex: string) => model.Color.fromJson(hex)!;
    const player = new AlphaTabApi(host.current, {
      core: { fontDirectory: `${import.meta.env.BASE_URL}font/` },
      display: {
        layoutMode: LayoutMode.Page,
        staveProfile: StaveProfile.Tab,
        resources: {
          mainGlyphColor: color("#f3f3f3"),
          secondaryGlyphColor: color("#c5c5c5"),
          staffLineColor: color("#818181"),
          barSeparatorColor: color("#818181"),
          barNumberColor: color("#a8cbb3"),
          scoreInfoColor: color("#f3f3f3"),
        },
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
      },
    });
    api.current = player;

    player.playerReady.on(() => setLoad("ready"));
    player.soundFontLoadFailed.on(() => setLoad("failed"));
    player.error.on((error) => console.error("alphaTab:", error));
    player.playerStateChanged.on((e) => {
      setPlaying(e.state === synth.PlayerState.Playing);
      // Pausing keeps the note on screen; stopping or finishing clears it.
      if (e.stopped) setNotes([]);
    });
    player.activeBeatsChanged.on((e) => setNotes(readNotes(e.activeBeats)));
    player.tex(tex);

    return () => {
      api.current = null;
      player.destroy();
    };
  }, [tex]);

  useEffect(() => {
    if (api.current) api.current.playbackSpeed = speed;
  }, [speed, tex]);

  const playPause = useCallback(() => api.current?.playPause(), []);
  const stop = useCallback(() => api.current?.stop(), []);

  const status: PlayerStatus = load === "ready" && playing ? "playing" : load;

  return { host, status, notes, playPause, stop };
}

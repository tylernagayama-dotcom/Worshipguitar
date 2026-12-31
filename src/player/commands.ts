import type { AlphaTabApi, synth } from "@coderline/alphatab";
import type { Span } from "../music/songModel";

// alphaTab is steered by assigning to its properties. That happens only here.

export function applyPlayback(api: AlphaTabApi, speed: number, looping: boolean, countIn: boolean) {
  api.playbackSpeed = speed;
  api.isLooping = looping;
  api.countInVolume = countIn ? 1 : 0;
}

/** Setting a range also moves to its start. */
export function setRange(api: AlphaTabApi, range: Span | null) {
  api.playbackRange = range && { startTick: range.start, endTick: range.end };
}

export function moveTo(api: AlphaTabApi, tick: number) {
  api.tickPosition = tick;
}

export function setScrollHandler(api: AlphaTabApi, handler: AlphaTabApi["customScrollHandler"]) {
  api.customScrollHandler = handler;
}

/** The Web Audio output, where effects can be added. */
export function webAudio(api: AlphaTabApi): synth.IWebAudioSynthOutput | null {
  const output = api.player?.output;
  return output && "destination" in output ? (output as synth.IWebAudioSynthOutput) : null;
}

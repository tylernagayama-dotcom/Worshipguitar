import { loudness, type Volume } from "./volume";

/**
 * The guitar tone: a crunchy overdrive, a speaker cabinet, an echo and a soft
 * room, in that order, like a small worship pedalboard. Turn these to taste.
 */
export const TONE = {
  /** alphaTab's guitar is very quiet (about 6% of full level), so lift it into the overdrive first. */
  boost: 10,
  /** Middle frequencies pushed into the overdrive, in decibels. This is the bark of a tube amp. */
  bark: 7,
  /** How hard the overdrive is pushed. 1 is almost clean, 10 is rock. */
  drive: 7,
  /** Lopsided clipping, as in a tube amp. 0 is even and smoother. */
  grit: 0.25,
  /** Loudness after the overdrive, going into the echo and room. */
  level: 1.5,
  /** Treble is rolled off above this, as a guitar speaker does. */
  brightness: 4800,
  /**
   * The final volume, after every effect. This makes the tone as loud as
   * alphaTab's plain clean guitar. Change it alone to turn the guitar up or down.
   */
  volume: 0.0447,
  /** Loudness of the echoes and the room, next to the guitar itself at 1. */
  echo: 0.2,
  room: 0.24,
  /** How much of each echo comes back as the next one. */
  repeats: 0.28,
  roomSeconds: 2.2,
};

/** Soft clipping that keeps quiet notes at their own level. Grit makes one side clip sooner. */
export function overdriveCurve(drive: number, grit = 0, points = 1025): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 2 - 1;
    const push = x > 0 ? drive * (1 + grit) : drive * (1 - grit);
    curve[i] = Math.tanh(x * push) / push;
  }
  return curve;
}

/** A dotted eighth note, the usual worship echo, so repeats land in time at any speed. */
export const echoSeconds = (beatsPerMinute: number, speed: number) => (60 / (beatsPerMinute * speed)) * 0.75;

/** The sound of a room, made from fading noise so no recording is needed. */
function room(context: BaseAudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * TONE.roomSeconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const left = 1 - i / length;
      // The tail gets darker as it fades, as it does in a real room.
      smooth += (Math.random() * 2 - 1 - smooth) * (0.15 + 0.5 * left);
      data[i] = smooth * left ** 3;
    }
  }
  return buffer;
}

export type Tone = {
  input: AudioNode;
  setEcho: (seconds: number) => void;
  /** Off during the count-in, so the clicks stay clear. */
  setSpace: (on: boolean) => void;
  /** The visitor's volume. It comes last, so the crunch stays the same at any volume. */
  setVolume: (volume: Volume) => void;
};

export function createTone(context: BaseAudioContext): Tone {
  const gain = (value: number) => new GainNode(context, { gain: value });
  const filter = (type: BiquadFilterType, frequency: number, more: BiquadFilterOptions = {}) =>
    new BiquadFilterNode(context, { type, frequency, Q: 0.7, ...more });

  // Low notes turn muddy when they are overdriven, so thin them first.
  const input = filter("highpass", 110);
  const bark = filter("peaking", 800, { gain: TONE.bark });
  const drive = new WaveShaperNode(context, { curve: overdriveCurve(TONE.drive, TONE.grit), oversample: "4x" });
  // The cabinet: some body, some bite, and a steep fall above.
  const cabinet = [
    filter("highpass", 75),
    filter("peaking", 180, { gain: 2 }),
    filter("peaking", 2600, { gain: 4, Q: 0.9 }),
    filter("lowpass", TONE.brightness),
    filter("lowpass", TONE.brightness),
  ];
  const limiter = new DynamicsCompressorNode(context, { threshold: -8, ratio: 6, attack: 0.004, release: 0.2 });
  const level = gain(TONE.level);
  input.connect(bark).connect(gain(TONE.boost)).connect(drive);
  cabinet.reduce<AudioNode>((from, part) => from.connect(part), drive).connect(level).connect(limiter);
  const output = gain(TONE.volume);
  limiter.connect(output).connect(context.destination);

  const space = gain(1);
  level.connect(space);

  const echo = new DelayNode(context, { maxDelayTime: 3, delayTime: 0.5 });
  const echoTone = filter("lowpass", 2400);
  space.connect(echo).connect(echoTone);
  echoTone.connect(gain(TONE.repeats)).connect(echo);
  const echoes = gain(TONE.echo);
  echoTone.connect(echoes).connect(limiter);

  const reverb = new ConvolverNode(context, { buffer: room(context) });
  // A short gap before the room answers keeps the picked note clear.
  const wait = new DelayNode(context, { delayTime: 0.03 });
  space.connect(wait).connect(filter("highpass", 220)).connect(reverb);
  echoes.connect(wait);
  reverb.connect(gain(TONE.room)).connect(limiter);

  return {
    input,
    setEcho: (seconds) => void echo.delayTime.setTargetAtTime(Math.min(3, seconds), context.currentTime, 0.05),
    setSpace: (on) => void space.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, 0.005),
    setVolume: ({ level: share, muted }) =>
      void output.gain.setTargetAtTime(muted ? 0 : TONE.volume * loudness(share), context.currentTime, 0.015),
  };
}

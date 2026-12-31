/**
 * The guitar tone: a light overdrive, an echo and a soft room, in that order,
 * like a small worship pedalboard. Turn these numbers to taste.
 */
export const TONE = {
  /** alphaTab's guitar is very quiet (about 8% of full level), so lift it into the overdrive first. */
  boost: 9,
  /**
   * The final volume, after every effect. This makes the tone as loud as
   * alphaTab's plain guitar (20.4 dB down). Change it alone to turn the guitar up or down.
   */
  volume: 0.0955,
  /** Loudness after the overdrive, going into the echo and room. */
  level: 1.1,
  /** How hard the overdrive is pushed. 1 is almost clean, 10 is rock. */
  drive: 4,
  /** Treble is rolled off above this, as a guitar speaker does. */
  brightness: 4200,
  /** Loudness of the echoes and the room, next to the guitar itself at 1. */
  echo: 0.2,
  room: 0.24,
  /** How much of each echo comes back as the next one. */
  repeats: 0.28,
  roomSeconds: 2.2,
};

/** Soft clipping that keeps quiet notes at their own level. */
export function overdriveCurve(drive: number, points = 1025): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / drive;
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
};

export function createTone(context: BaseAudioContext): Tone {
  const gain = (value: number) => new GainNode(context, { gain: value });
  const filter = (type: BiquadFilterType, frequency: number, more: BiquadFilterOptions = {}) =>
    new BiquadFilterNode(context, { type, frequency, Q: 0.7, ...more });

  const input = filter("highpass", 80);
  const drive = new WaveShaperNode(context, { curve: overdriveCurve(TONE.drive), oversample: "4x" });
  const warmth = filter("peaking", 750, { gain: 2.5 });
  const speaker = filter("lowpass", TONE.brightness);
  const limiter = new DynamicsCompressorNode(context, { threshold: -8, ratio: 6, attack: 0.004, release: 0.2 });
  const level = gain(TONE.level);
  input.connect(gain(TONE.boost)).connect(drive).connect(warmth).connect(speaker).connect(level).connect(limiter);
  limiter.connect(gain(TONE.volume)).connect(context.destination);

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
  };
}

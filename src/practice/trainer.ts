export const SPEEDS = [0.5, 0.75, 0.9, 1] as const;
export type Speed = (typeof SPEEDS)[number];
export const LOOPS_PER_STEP = 3;

/** Speed, and how many loops the trainer has counted at it. */
export type Tempo = { speed: Speed; training: boolean; loops: number };
export type TempoAction =
  | { type: "speed"; speed: Speed }
  | { type: "train"; on: boolean }
  | { type: "loopFinished" }
  /** "Not yet", or a new stretch to practise: count three loops again at this speed. */
  | { type: "hold" };

export function tempoReducer(state: Tempo, action: TempoAction): Tempo {
  switch (action.type) {
    case "speed":
      return { ...state, speed: action.speed, loops: 0 };
    case "train":
      return { speed: action.on ? SPEEDS[0] : state.speed, training: action.on, loops: 0 };
    case "hold":
      return { ...state, loops: 0 };
    case "loopFinished": {
      if (!state.training || state.speed === 1) return state;
      const loops = state.loops + 1;
      if (loops < LOOPS_PER_STEP) return { ...state, loops };
      return { ...state, speed: SPEEDS[SPEEDS.indexOf(state.speed) + 1]!, loops: 0 };
    }
  }
}

import { clipPercent } from './slider';

export type Phase = 'before' | 'transforming' | 'revealed';

export interface State {
  phase: Phase;
  themeId: string | null;
  slider: number; // 0..100
}

export type Event =
  | { type: 'select'; themeId: string }
  | { type: 'done' }
  | { type: 'reset' }
  | { type: 'slide'; value: number };

export interface Options {
  reducedMotion: boolean;
  themeIds: string[];
}

export function initialState(): State {
  return { phase: 'before', themeId: null, slider: 50 };
}

export function reduce(state: State, event: Event, opts: Options): State {
  switch (event.type) {
    case 'select':
      if (state.phase === 'transforming' || !opts.themeIds.includes(event.themeId)) return state;
      return {
        phase: opts.reducedMotion ? 'revealed' : 'transforming',
        themeId: event.themeId,
        slider: 50,
      };
    case 'done':
      return state.phase === 'transforming' ? { ...state, phase: 'revealed' } : state;
    case 'reset':
      return state.phase === 'transforming' ? state : initialState();
    case 'slide':
      return state.phase === 'revealed' ? { ...state, slider: clipPercent(event.value) } : state;
    default:
      return state;
  }
}

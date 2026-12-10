import { emptyLane, newStep, type Lane } from './pattern';

const TRACKS = ['kick', 'snare', 'hat', 'perc', 'bass', 'chord'] as const;
const PITCHED = new Set<string>(['bass', 'chord']);

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback;

/** lanes are T1 to T6; extra holds one lane per extra row sent, in the order sent. */
export type GeneratedPattern = { name: string; bpm: number; swing: number; lanes: Lane[]; extra: Lane[] };
/** An extra Sequencer row as the generator sees it. */
export type ExtraTrack = { name: string; pitched: boolean };

/** Turns the model's answer into lanes T1 to T6 and the extra rows, keeping only steps that fit the pattern. Null if nothing plays. */
export function readGenerated(raw: unknown, length: number, extra: ExtraTrack[] = []): GeneratedPattern | null {
  const data = (raw ?? {}) as Record<string, unknown>;
  let total = 0;
  const read = (hits: unknown, note: ((v: unknown) => number) | null) => {
    const lane = emptyLane();
    if (!Array.isArray(hits)) return lane;
    for (const hit of hits) {
      const step = hit?.step;
      if (!Number.isInteger(step) || step < 0 || step >= length) continue;
      if (!lane[step]) total++;
      lane[step] = newStep({ vel: clamp(hit.velocity, 1, 127, 100), ...(note ? { note: note(hit.note) } : {}) });
    }
    return lane;
  };
  const lanes = TRACKS.map((track) => read(data[track], PITCHED.has(track) ? (v) => clamp(v, 24, 96, 48) : null));
  // On an extra row, 60 is the sample's own pitch.
  const extraLanes = extra.map((x, i) => read(data[`extra${i + 1}`], x.pitched ? (v) => clamp(v, 24, 96, 60) : null));
  if (total === 0) return null;
  return {
    name: typeof data.name === 'string' ? data.name : 'Generated pattern',
    bpm: clamp(data.bpm, 40, 300, 124),
    swing: clamp(data.swing, 50, 75, 50),
    lanes,
    extra: extraLanes,
  };
}

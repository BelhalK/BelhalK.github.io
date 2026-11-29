// The four loop metrics from METRICS_DISPLAY.md: key fit, clashes, groove and melody.
// Everything comes from the pattern (plus notes played live), never from audio, so it
// runs in well under a millisecond and can be worked out again on every change.

import { CC, CHOPS_LANE, DEVICE_TRACKS, FM_LANE, LANE_NAMES, MATCH_LANE } from './cycles';
import type { Pattern } from './pattern';

export type Health = 'good' | 'warn' | 'bad' | 'none';
export type Role = 'kick' | 'snare' | 'metal' | 'perc' | 'tone' | 'chord' | 'chops' | 'fm' | 'match';

/** What each lane plays, so the metrics know which notes have a pitch. */
export type LaneInfo = { role: Role; pitched: boolean; transpose: number };

/** A note played over the running loop, already placed on its nearest step. */
export type LiveNote = {
  note: number;
  vel: number;
  /** The step it landed on, or null when the loop was not playing. */
  step: number | null;
  /** How many steps it was (or so far is) held. */
  steps: number;
  /** Early (negative) or late against the grid and swing, in ms. Null when not playing. */
  timingMs: number | null;
  at: number;
};

export type Cell = { lane: number; step: number };

export type Metrics = {
  key: {
    tonic: number | null;
    minor: boolean;
    name: string;
    fit: number | null; // 0-1
    clarity: number; // correlation with the best key profile
    health: Health;
    hint: string;
    /** Weight of each pitch class, 0-1, largest = 1. */
    hist: number[];
    cells: Cell[];
  };
  clash: {
    count: number;
    health: Health;
    hint: string;
    /** Clash strength on each step of the loop. */
    heat: number[];
    worst: { step: number; text: string; score: number } | null;
    cells: Cell[];
  };
  groove: {
    score: number | null; // 0-1
    pulse: number; // 0-1, share of weight on the beats
    synco: number; // 0-1, Longuet-Higgins and Lee, normalised
    lock: number | null; // 0-1
    label: 'stiff' | 'tight' | 'loose' | 'falling over' | '--';
    health: Health;
    hint: string;
    /** Weight landing on each step, 0-1, largest = 1. */
    accents: number[];
    cells: Cell[];
  };
  melody: {
    score: number | null; // 0-1
    /** The lane the line was read from: FM-1, or the busiest pitched lane when FM-1 is empty. */
    lane: number | null;
    notes: number;
    range: number; // semitones from lowest to highest
    jumps: number; // moves wider than a fifth
    biggest: number; // the widest move, semitones
    smooth: number; // 0-1, share of moves of a major third or less
    /** The line's note on each step it starts on, null elsewhere, for drawing its contour. */
    line: (number | null)[];
    health: Health;
    hint: string;
    cells: Cell[];
  };
  length: number;
};

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Note names the way the app shows them: MIDI 60 is C3, as on Elektron gear. */
export const noteLabel = (n: number) => `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 2}`;
export const keyLabel = (tonic: number, minor: boolean) => `${NOTE_NAMES[tonic]} ${minor ? 'minor' : 'major'}`;

const ROLES: Role[] = ['kick', 'snare', 'metal', 'perc', 'tone', 'chord'];

/**
 * Lane roles from the Cycles' machine on each track (the track's own by default) and its
 * Pitch control, which moves Tone and Chord by up to an octave either way.
 */
export function laneInfo(deviceParams: Record<number, Record<number, number>>): LaneInfo[] {
  return LANE_NAMES.map((_, lane) => {
    if (lane < DEVICE_TRACKS) {
      const p = deviceParams[lane];
      const role = ROLES[p?.[CC.machine] ?? lane] ?? 'perc';
      const pitch = p?.[CC.pitch];
      const pitched = role === 'tone' || role === 'chord';
      return { role, pitched, transpose: pitched && pitch !== undefined ? Math.round(((pitch - 64) / 64) * 12) : 0 };
    }
    if (lane === CHOPS_LANE) return { role: 'chops', pitched: false, transpose: 0 };
    if (lane === FM_LANE) return { role: 'fm', pitched: true, transpose: 0 };
    return { role: 'match', pitched: false, transpose: 0 };
  });
}

type Event = { lane: number; step: number; note: number; w: number; micro: number; live: boolean; hold: number | null };

const LIVE_LANE = FM_LANE;
const laneName = (lane: number) => (lane >= MATCH_LANE ? `Match ${lane - MATCH_LANE + 1}` : LANE_NAMES[lane]);

function collect(pattern: Pattern, lanes: LaneInfo[], live: LiveNote[]): Event[] {
  const out: Event[] = [];
  pattern.lanes.forEach((lane, li) => {
    if (pattern.muted[li]) return;
    for (let s = 0; s < pattern.length; s++) {
      const st = lane[s];
      if (!st) continue;
      out.push({ lane: li, step: s, note: st.note + (lanes[li]?.transpose ?? 0), w: (st.vel / 127) * (st.chance / 100), micro: st.micro, live: false, hold: null });
    }
  });
  for (const n of live) {
    if (n.step === null) continue;
    out.push({ lane: LIVE_LANE, step: n.step % pattern.length, note: n.note, w: n.vel / 127, micro: 0, live: true, hold: Math.max(1, n.steps) });
  }
  return out;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const health3 = (v: number, good: number, warn: number): Health => (v >= good ? 'good' : v >= warn ? 'warn' : 'bad');

// ---------- 1. Key fit ----------

// Krumhansl and Kessler's probe-tone ratings, C major and C minor.
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
// Natural minor plus the raised 7th, which minor tunes borrow all the time.
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10, 11];

function pearson(a: number[], b: number[]) {
  const ma = a.reduce((x, y) => x + y, 0) / a.length;
  const mb = b.reduce((x, y) => x + y, 0) / b.length;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

export const inKey = (note: number, tonic: number, minor: boolean) =>
  (minor ? MINOR_SCALE : MAJOR_SCALE).includes((((note - tonic) % 12) + 12) % 12);

export function findKey(hist: number[]) {
  let best = { tonic: 0, minor: false, r: -2 };
  for (let t = 0; t < 12; t++) {
    for (const minor of [false, true]) {
      const profile = (minor ? MINOR : MAJOR);
      const rotated = hist.map((_, pc) => profile[(pc - t + 12) % 12]);
      const r = pearson(hist, rotated);
      if (r > best.r) best = { tonic: t, minor, r };
    }
  }
  return best;
}

/** A key set by hand. Null leaves it to the notes. */
export type SongKey = { tonic: number; minor: boolean } | null;

function keyFit(events: Event[], lanes: LaneInfo[], fixed: SongKey): Metrics['key'] {
  const pitched = events.filter((e) => lanes[e.lane]?.pitched);
  const hist = Array(12).fill(0);
  for (const e of pitched) hist[((e.note % 12) + 12) % 12] += e.w;
  const top = Math.max(...hist);
  const shownHist = hist.map((v) => (top ? v / top : 0));
  if (fixed ? !pitched.length : pitched.length < 2) {
    return { tonic: fixed?.tonic ?? null, minor: fixed?.minor ?? false, name: fixed ? keyLabel(fixed.tonic, fixed.minor) : '--',
      fit: null, clarity: 0, health: 'none', hint: pitched.length ? 'One note: add more to find a key' : 'No pitched notes yet', hist: shownHist, cells: [] };
  }
  const found = findKey(hist);
  const { tonic, minor } = fixed ?? found;
  const r = found.r;
  // A note outside the key weighs more on a strong beat, where it is heard as a choice.
  let total = 0, out = 0;
  const cells: Cell[] = [];
  for (const e of pitched) {
    const strong = e.step % 4 === 0 ? 1.5 : 1;
    total += e.w * strong;
    if (!inKey(e.note, tonic, minor)) {
      out += e.w * strong;
      cells.push({ lane: e.lane, step: e.step });
    }
  }
  const fit = total ? 1 - out / total : 1;
  const distinct = hist.filter((v) => v > 0).length;
  // With the key set by hand, the notes are graded against it, not against a key they choose.
  const unclear = !fixed && distinct >= 4 && r < 0.45;
  const health: Health = unclear ? 'bad' : health3(fit, 0.85, 0.7);
  const name = keyLabel(tonic, minor);
  const hint = unclear ? 'No key clearly wins'
    : cells.length ? `${cells.length} note${cells.length > 1 ? 's' : ''} outside ${name}`
    : !fixed && distinct < 3 ? 'Few notes: key is a guess. Set it'
    : fixed ? `All notes in ${name}`
    : 'All notes in key';
  return { tonic, minor, name, fit, clarity: r, health, hint, hist: shownHist, cells };
}

// ---------- 2. Clashes ----------

const INTERVAL_NAMES: Record<number, string> = { 1: 'b2', 11: 'maj7', 6: 'tritone', 2: '2nd' };

/** How hard two notes fight, from 0 (consonant) up; the bass makes everything worse. */
export function clashScore(a: number, b: number) {
  const d = Math.abs(a - b);
  if (d === 0) return 0;
  const ic = d % 12;
  let s = ic === 1 || ic === 11 ? 1 : ic === 6 ? 0.6 : ic === 2 ? 0.3 : 0;
  const low = Math.min(a, b);
  if (low < 48) {
    // Under C2 two notes less than a fifth apart turn to mud whatever the interval.
    if (Math.max(a, b) < 48 && d < 7) s = Math.max(s, 1);
    s *= 2;
  }
  return s;
}

type Sounding = { lane: number; note: number; start: number; live: boolean };

/** Every pitched note sounding on each step. A note holds until its lane's next note, or its own length. */
function soundingByStep(events: Event[], lanes: LaneInfo[], length: number): Sounding[][] {
  const at: Sounding[][] = Array.from({ length }, () => []);
  const byLane = new Map<number, Event[]>();
  for (const e of events) {
    if (!lanes[e.lane]?.pitched) continue;
    if (e.live) {
      for (let k = 0; k < Math.min(length, e.hold ?? 1); k++) at[(e.step + k) % length].push({ lane: e.lane, note: e.note, start: e.step, live: true });
      continue;
    }
    if (!byLane.has(e.lane)) byLane.set(e.lane, []);
    byLane.get(e.lane)!.push(e);
  }
  for (const [lane, list] of byLane) {
    list.sort((x, y) => x.step - y.step);
    list.forEach((e, i) => {
      const next = i + 1 < list.length ? list[i + 1].step : list[0].step + length;
      for (let s = e.step; s < next; s++) at[s % length].push({ lane, note: e.note, start: e.step, live: false });
    });
  }
  return at;
}

function clashes(events: Event[], lanes: LaneInfo[], length: number): Metrics['clash'] {
  const sounding = soundingByStep(events, lanes, length);
  const heat = Array(length).fill(0);
  let count = 0;
  let worst: Metrics['clash']['worst'] = null;
  const cellKeys = new Set<string>();
  // Round the loop a pair can meet twice (a held note, then the other lane comes in again); it is one clash.
  const seen = new Set<string>();
  for (let s = 0; s < length; s++) {
    const here = sounding[s];
    for (let i = 0; i < here.length; i++) {
      for (let j = i + 1; j < here.length; j++) {
        const a = here[i], b = here[j];
        if (a.lane === b.lane && !a.live && !b.live) continue;
        const score = clashScore(a.note, b.note);
        heat[s] += score;
        // Counted once, on the step where the second note comes in.
        const fresh = a.start === s || b.start === s;
        if (!fresh || score < 0.5) continue;
        const pair = [`${a.lane}:${a.start}:${a.live}`, `${b.lane}:${b.start}:${b.live}`].sort().join('|');
        if (seen.has(pair)) continue;
        seen.add(pair);
        count++;
        if (!a.live) cellKeys.add(`${a.lane}:${a.start}`);
        if (!b.live) cellKeys.add(`${b.lane}:${b.start}`);
        if (!worst || score > worst.score) {
          const [hi, lo] = a.note >= b.note ? [a, b] : [b, a];
          worst = { step: s, score, text: `step ${s + 1}: ${laneName(hi.lane)} ${noteLabel(hi.note)} vs ${laneName(lo.lane)} ${noteLabel(lo.note)}` };
        }
      }
    }
  }
  const pitched = events.some((e) => lanes[e.lane]?.pitched);
  const health: Health = !pitched ? 'none' : count === 0 ? 'good' : count <= 2 && (worst?.score ?? 0) < 1.5 ? 'warn' : 'bad';
  const cells = [...cellKeys].map((k) => { const [lane, step] = k.split(':').map(Number); return { lane, step }; });
  return { count, health, hint: worst?.text ?? (pitched ? 'Nothing fights' : 'No pitched notes yet'), heat, worst, cells };
}

/** What a live note fights against on its step, e.g. "b2 against T5". */
export function liveClash(note: number, step: number, pattern: Pattern, lanes: LaneInfo[]) {
  const at = soundingByStep(collect(pattern, lanes, []), lanes, pattern.length)[step % pattern.length];
  let best: { score: number; text: string } | null = null;
  for (const s of at) {
    const score = clashScore(note, s.note);
    if (score >= 0.5 && (!best || score > best.score)) {
      const ic = Math.abs(note - s.note) % 12;
      best = { score, text: `${INTERVAL_NAMES[ic] ?? 'mud'} against ${laneName(s.lane)}` };
    }
  }
  return best?.text ?? null;
}

// ---------- 3. Groove ----------

// Metrical weight of each 16th in a bar (Longuet-Higgins and Lee): bar 0, half -1, beats -2, 8ths -3, 16ths -4.
const METRE = Array.from({ length: 16 }, (_, i) => (i === 0 ? 0 : i === 8 ? -1 : i % 4 === 0 ? -2 : i % 2 === 0 ? -3 : -4));

/** Longuet-Higgins and Lee syncopation of one lane's onsets, 0 (none) to 1 (every note pushed). */
export function syncopation(onsets: boolean[]) {
  const n = onsets.length;
  const hits = onsets.flatMap((on, i) => (on ? [i] : []));
  if (hits.length < 2) return 0;
  let sum = 0;
  hits.forEach((h, k) => {
    const next = k + 1 < hits.length ? hits[k + 1] : hits[0] + n;
    let strongest = -Infinity;
    for (let r = h + 1; r < next; r++) strongest = Math.max(strongest, METRE[r % 16]);
    if (strongest > METRE[h % 16]) sum += strongest - METRE[h % 16];
  });
  return clamp01(sum / (hits.length * 4));
}

function groove(events: Event[], lanes: LaneInfo[], length: number, swing: number): Metrics['groove'] {
  const accents = Array(length).fill(0);
  let onBeat = 0, total = 0;
  for (const e of events) {
    const role = e.live ? 'fm' : lanes[e.lane]?.role;
    const w = e.w * (role === 'kick' || role === 'snare' ? 2 : 1);
    accents[e.step] += e.w;
    total += w;
    if (e.step % 4 === 0) onBeat += w;
  }
  const top = Math.max(...accents);
  const shownAccents = accents.map((v) => (top ? v / top : 0));
  if (events.length < 4) {
    return { score: null, pulse: 0, synco: 0, lock: null, label: '--', health: 'none', hint: 'Add a few more steps', accents: shownAccents, cells: [] };
  }
  const pulse = total ? onBeat / total : 0;

  // Syncopation per lane, averaged by how many notes each lane has.
  const perLane = new Map<number, boolean[]>();
  for (const e of events) {
    if (e.live) continue;
    if (!perLane.has(e.lane)) perLane.set(e.lane, Array(length).fill(false));
    perLane.get(e.lane)![e.step] = true;
  }
  let syn = 0, synW = 0;
  for (const on of perLane.values()) {
    const c = on.filter(Boolean).length;
    if (c < 2) continue;
    syn += syncopation(on) * c;
    synW += c;
  }
  const synco = synW ? syn / synW : 0;

  // Lock: FM-1 and Chops notes on the kick or in its gaps, not a step either side of it.
  const kicks = new Set(events.filter((e) => !e.live && lanes[e.lane]?.role === 'kick').map((e) => e.step));
  const melodic = events.filter((e) => e.lane === FM_LANE || e.lane === CHOPS_LANE);
  const cells: Cell[] = [];
  let locked = 0;
  for (const e of melodic) {
    const near = kicks.has((e.step + 1) % length) || kicks.has((e.step - 1 + length) % length);
    if (kicks.has(e.step) || !near || !kicks.size) locked++;
    else if (!e.live) cells.push({ lane: e.lane, step: e.step });
  }
  const lock = melodic.length && kicks.size ? locked / melodic.length : null;

  // Micro timing pulling early on a swung step fights the swing.
  if (swing > 52) {
    for (const e of events) if (!e.live && e.step % 2 === 1 && e.micro <= -3) cells.push({ lane: e.lane, step: e.step });
  }

  const pulseScore = clamp01(pulse / 0.6);
  const syncoScore = synco < 0.08 ? 0.55 + synco * 4 : synco <= 0.5 ? 1 : clamp01(1 - (synco - 0.5) * 2.5);
  const score = clamp01(0.45 * pulseScore + 0.35 * syncoScore + 0.2 * (lock ?? 1) - Math.min(0.2, cells.length * 0.03));
  const label: Metrics['groove']['label'] = synco > 0.6 ? 'falling over' : pulse < 0.35 || (lock !== null && lock < 0.5) ? 'loose' : synco < 0.08 ? 'stiff' : 'tight';
  const health: Health = label === 'stiff' ? 'warn' : health3(score, 0.75, 0.55);
  const hint = label === 'falling over' ? 'Too many pushed notes: anchor beat 1'
    : pulse < 0.35 ? 'Weak pulse: put the kick on the beats'
    : lock !== null && lock < 0.5 ? 'FM-1 / Chops flam against the kick'
    : cells.length ? `${cells.length} step${cells.length > 1 ? 's' : ''} against the swing or kick`
    : label === 'stiff' ? 'Very square: push one note off the beat'
    : 'Sits in the pocket';
  return { score, pulse, synco, lock, label, health, hint, accents: shownAccents, cells };
}

// ---------- 4. Melody ----------

/** What one move between two notes costs: steps and thirds are free, leaps past an octave cost the most. */
export function moveCost(semitones: number) {
  const d = Math.abs(semitones);
  return d <= 4 ? 0 : d <= 7 ? 0.2 : d <= 12 ? 0.55 : 1;
}

/** The line a listener follows: FM-1 (with the live notes), or else the busiest pitched lane. */
function melodyLane(events: Event[], lanes: LaneInfo[]) {
  const fm = events.filter((e) => e.lane === FM_LANE);
  if (fm.length) return FM_LANE;
  const counts = new Map<number, number>();
  for (const e of events) if (lanes[e.lane]?.pitched) counts.set(e.lane, (counts.get(e.lane) ?? 0) + 1);
  let best: number | null = null;
  for (const [lane, n] of counts) if (best === null || n > counts.get(best)!) best = lane;
  return best;
}

const octavesText = (st: number) => `${Math.floor(st / 12)} oct${st % 12 ? ` ${st % 12}` : ''}`;

function melody(events: Event[], lanes: LaneInfo[], length: number): Metrics['melody'] {
  const lane = melodyLane(events, lanes);
  // One note per step: a live note played over a step wins, as that is what was just heard.
  const byStep = new Map<number, Event>();
  for (const e of events) {
    if (e.lane !== lane) continue;
    const had = byStep.get(e.step);
    if (!had || (e.live && !had.live)) byStep.set(e.step, e);
  }
  const notes = [...byStep.values()].sort((a, b) => a.step - b.step);
  const line: (number | null)[] = Array(length).fill(null);
  for (const n of notes) line[n.step] = n.note;
  const empty = { lane, notes: notes.length, range: 0, jumps: 0, biggest: 0, smooth: 1, line, cells: [] };
  if (notes.length < 3) {
    return { ...empty, score: null, health: 'none', hint: lane === null ? 'No FM-1 notes yet' : 'Add a few more notes to the line' };
  }
  const pitches = notes.map((n) => n.note);
  const range = Math.max(...pitches) - Math.min(...pitches);
  // The loop comes round, so the last note also moves to the first.
  const moves = notes.map((n, i) => ({ from: notes[(i - 1 + notes.length) % notes.length], to: n }));
  let cost = 0, smoothN = 0, jumps = 0;
  let worst = moves[0];
  const cells: Cell[] = [];
  for (const m of moves) {
    const d = Math.abs(m.to.note - m.from.note);
    cost += moveCost(d);
    if (d <= 4) smoothN++;
    if (d > 7) {
      jumps++;
      if (!m.to.live) cells.push({ lane: m.to.lane, step: m.to.step });
    }
    if (d > Math.abs(worst.to.note - worst.from.note)) worst = m;
  }
  const biggest = Math.abs(worst.to.note - worst.from.note);
  const smooth = smoothN / moves.length;
  const distinct = new Set(pitches).size;
  const monotone = distinct === 1;

  let score = 1 - 0.9 * (cost / moves.length);
  // Wider than an octave and a fifth is hard to hear as one line.
  if (range > 19) score -= Math.min(0.4, (range - 19) / 30);
  if (monotone) score -= 0.35;
  else if (distinct === 2 && notes.length >= 6) score -= 0.1;
  score = clamp01(score);

  const name = lane === FM_LANE ? 'FM-1' : laneName(lane!);
  const hint = biggest > 12 ? `Step ${worst.to.step + 1}: ${noteLabel(worst.from.note)} to ${noteLabel(worst.to.note)}, ${octavesText(biggest)}`
    : range > 24 ? `${name} spans ${octavesText(range)}: keep it in 2`
    : monotone ? `${name} repeats one note: give it a shape`
    : smooth < 0.4 ? `Mostly leaps: move ${name} by steps`
    : jumps ? `${jumps} leap${jumps > 1 ? 's' : ''} past a fifth`
    : 'Moves well';
  return { ...empty, score, range, jumps, biggest, smooth, health: health3(score, 0.75, 0.55), hint, cells };
}

// ---------- All four ----------

export type LoopInput = {
  pattern: Pattern;
  lanes: LaneInfo[];
  /** The swing the loop really plays with: 50 when the Groove part is not wired in. */
  swing: number;
  live?: LiveNote[];
  /** The key set by hand; left out or null, the notes choose one. */
  key?: SongKey;
};

export function analyzeLoop({ pattern, lanes, swing, live = [], key = null }: LoopInput): Metrics {
  const events = collect(pattern, lanes, live);
  const length = pattern.length;
  return {
    key: keyFit(events, lanes, key),
    clash: clashes(events, lanes, length),
    groove: groove(events, lanes, length, swing),
    melody: melody(events, lanes, length),
    length,
  };
}

/** One live note's feedback, shown for about a second. */
export type NoteFeedback = {
  note: number;
  name: string;
  health: Health; // good in key, warn outside, bad outside on a strong beat
  clash: string | null;
  timingMs: number | null;
  at: number;
};

export function noteFeedback(n: LiveNote, base: Metrics, pattern: Pattern, lanes: LaneInfo[]): NoteFeedback {
  const { tonic, minor } = base.key;
  const strong = n.step !== null && n.step % 4 === 0;
  const health: Health = tonic === null ? 'none' : inKey(n.note, tonic, minor) ? 'good' : strong ? 'bad' : 'warn';
  return {
    note: n.note,
    name: noteLabel(n.note),
    health,
    clash: n.step === null ? null : liveClash(n.note, n.step, pattern, lanes),
    timingMs: n.timingMs,
    at: n.at,
  };
}

/** The gauge value of each metric, 0-100, for bars and deltas. */
export const gaugeValues = (m: Metrics) => ({
  key: m.key.fit === null ? null : Math.round(m.key.fit * 100),
  clash: m.clash.count,
  groove: m.groove.score === null ? null : Math.round(m.groove.score * 100),
  melody: m.melody.score === null ? null : Math.round(m.melody.score * 100),
});

import { describe, expect, it } from 'vitest';
import { analyzeLoop, clashScore, findKey, laneInfo, liveClash, syncopation } from './loopMetrics';
import { decodePacket, DEFAULT_CONFIG, encodeConfig, encodeFrame, type Frame, NOTE_AGE_OFFSET } from './displayProtocol';
import { gaugeValues } from './loopMetrics';
import { FM_LANE } from './cycles';
import { emptyPattern, newStep, type Pattern } from './pattern';

const lanes = laneInfo({});
const T5 = 4; // Tone by default
const KICK = 0;
const SNARE = 1;
const HATS = 2;

function loop(build: (p: Pattern) => void, length = 16) {
  const p = emptyPattern();
  p.length = length;
  build(p);
  return p;
}
const put = (p: Pattern, lane: number, steps: number[], note = 60, vel = 100) => steps.forEach((s) => { p.lanes[lane][s] = newStep({ note, vel }); });

describe('key fit', () => {
  it('finds C major from a C major scale', () => {
    const hist = Array(12).fill(0);
    [0, 2, 4, 5, 7, 9, 11].forEach((pc) => (hist[pc] = 1));
    hist[0] = 3; hist[7] = 2; hist[4] = 2;
    expect(findKey(hist)).toMatchObject({ tonic: 0, minor: false });
  });

  it('scores an F minor line as fully in key, and flags an outside note on its step', () => {
    const p = loop((p) => {
      [[0, 53], [3, 56], [6, 60], [10, 58], [14, 56]].forEach(([s, n]) => { p.lanes[FM_LANE][s] = newStep({ note: n }); });
    });
    const m = analyzeLoop({ pattern: p, lanes, swing: 50 });
    expect(m.key.name).toMatch(/minor|major/);
    expect(m.key.fit).toBe(1);
    p.lanes[FM_LANE][8] = newStep({ note: 54 }); // F#: outside F minor, on a strong beat
    const worse = analyzeLoop({ pattern: p, lanes, swing: 50 });
    expect(worse.key.fit!).toBeLessThan(1);
    expect(worse.key.cells).toContainEqual({ lane: FM_LANE, step: 8 });
  });

  it('leaves drums out of the key', () => {
    const p = loop((p) => put(p, KICK, [0, 4, 8, 12], 61));
    expect(analyzeLoop({ pattern: p, lanes, swing: 50 }).key.health).toBe('none');
  });

  it('applies the Pitch control of Tone tracks', () => {
    const shifted = laneInfo({ [T5]: { 65: 96 } });
    expect(shifted[T5].transpose).toBe(6);
  });
});

describe('clashes', () => {
  it('scores intervals as planned', () => {
    expect(clashScore(60, 61)).toBe(1);
    expect(clashScore(60, 71)).toBe(1);
    expect(clashScore(60, 66)).toBe(0.6);
    expect(clashScore(60, 62)).toBe(0.3);
    expect(clashScore(60, 67)).toBe(0);
    // Low notes less than a fifth apart turn to mud.
    expect(clashScore(36, 40)).toBe(2);
  });

  it('counts a minor second between FM-1 and T5 and names the worst step', () => {
    const p = loop((p) => {
      put(p, T5, [0], 64);
      p.lanes[FM_LANE][10] = newStep({ note: 65 });
    });
    const m = analyzeLoop({ pattern: p, lanes, swing: 50 });
    expect(m.clash.count).toBe(1);
    expect(m.clash.worst?.text).toMatch(/^step \d+: FM-1 F3 vs T5 E3$/);
    expect(m.clash.heat[10]).toBeGreaterThan(0);
    expect(liveClash(65, 3, p, lanes)).toBe('b2 against T5');
  });

  it('mixes in a held live note', () => {
    const p = loop((p) => put(p, T5, [0], 64));
    const m = analyzeLoop({ pattern: p, lanes, swing: 50, live: [{ note: 63, vel: 100, step: 4, steps: 4, timingMs: 0, at: 0 }] });
    expect(m.clash.count).toBe(1);
  });
});

describe('groove', () => {
  it('is zero for notes on the beat and higher for pushed notes', () => {
    const on = Array(16).fill(false);
    [0, 4, 8, 12].forEach((i) => (on[i] = true));
    expect(syncopation(on)).toBe(0);
    const pushed = Array(16).fill(false);
    [0, 3, 7, 11].forEach((i) => (pushed[i] = true));
    expect(syncopation(pushed)).toBeGreaterThan(0.3);
  });

  it('reads a four on the floor with offbeat hats as a clear pulse', () => {
    const p = loop((p) => {
      put(p, KICK, [0, 4, 8, 12], 60, 120);
      put(p, SNARE, [4, 12]);
      put(p, HATS, [2, 6, 10, 14], 60, 90);
    });
    const g = analyzeLoop({ pattern: p, lanes, swing: 50 }).groove;
    expect(g.pulse).toBeGreaterThan(0.6);
    expect(g.score).not.toBeNull();
  });

  it('marks an FM-1 note a step after the kick', () => {
    const p = loop((p) => {
      put(p, KICK, [0, 4, 8, 12]);
      put(p, FM_LANE, [1, 6]);
    });
    const g = analyzeLoop({ pattern: p, lanes, swing: 50 }).groove;
    expect(g.lock).toBe(0.5);
    expect(g.cells).toContainEqual({ lane: FM_LANE, step: 1 });
  });
});

describe('melody', () => {
  const fm = (p: Pattern, notes: [number, number][]) => notes.forEach(([step, note]) => { p.lanes[FM_LANE][step] = newStep({ note }); });

  it('scores a stepwise FM-1 line as good', () => {
    const p = loop((p) => fm(p, [[0, 60], [3, 62], [6, 64], [10, 62], [13, 60]]));
    const m = analyzeLoop({ pattern: p, lanes, swing: 50 }).melody;
    expect(m.lane).toBe(FM_LANE);
    expect(m.health).toBe('good');
    expect(m.jumps).toBe(0);
    expect(m.hint).toBe('Moves well');
  });

  it('marks wild leaps across octaves, which key fit alone misses', () => {
    const p = loop((p) => {
      put(p, KICK, [0, 4, 8, 12]);
      fm(p, [[0, 61], [3, 30], [6, 90], [10, 66], [13, 37]]);
    });
    const m = analyzeLoop({ pattern: p, lanes, swing: 50 });
    expect(m.melody.health).toBe('bad');
    expect(m.melody.range).toBe(60);
    expect(m.melody.hint).toMatch(/^Step \d+: .* to .*, \d oct/);
    expect(m.melody.cells).toContainEqual({ lane: FM_LANE, step: 6 });
  });

  it('flags one note repeated', () => {
    const p = loop((p) => fm(p, [[0, 60], [4, 60], [8, 60], [12, 60]]));
    const m = analyzeLoop({ pattern: p, lanes, swing: 50 }).melody;
    expect(m.health).not.toBe('good');
    expect(m.hint).toMatch(/one note/);
  });

  it('reads the busiest pitched lane when FM-1 is empty', () => {
    const p = loop((p) => { put(p, T5, [0, 4, 8], 60); put(p, T5, [12], 62); });
    expect(analyzeLoop({ pattern: p, lanes, swing: 50 }).melody.lane).toBe(T5);
  });

  it('puts a live note in the line', () => {
    const p = loop((p) => fm(p, [[0, 60], [4, 62], [8, 64]]));
    const m = analyzeLoop({ pattern: p, lanes, swing: 50, live: [{ note: 96, vel: 100, step: 12, steps: 1, timingMs: 0, at: 0 }] }).melody;
    expect(m.notes).toBe(4);
    expect(m.biggest).toBe(36);
  });
});

describe('key set by hand', () => {
  it('grades the notes against it instead of a key they pick', () => {
    // C# and F#: alone they fit some key, but not C major.
    const p = loop((p) => [[0, 61], [4, 66], [8, 61], [12, 66]].forEach(([s, n]) => { p.lanes[FM_LANE][s] = newStep({ note: n }); }));
    expect(analyzeLoop({ pattern: p, lanes, swing: 50 }).key.fit).toBe(1);
    const set = analyzeLoop({ pattern: p, lanes, swing: 50, key: { tonic: 0, minor: false } }).key;
    expect(set.name).toBe('C major');
    expect(set.fit).toBe(0);
    expect(set.health).toBe('bad');
    expect(set.hint).toBe('4 notes outside C major');
  });
});

describe('display packet', () => {
  const p = loop((p) => {
    put(p, KICK, [0, 4, 8, 12], 60, 120);
    put(p, T5, [0], 64);
    p.lanes[FM_LANE][10] = newStep({ note: 65 });
  });
  const metrics = analyzeLoop({ pattern: p, lanes, swing: 50 });
  const frame: Frame = {
    playing: true, bpm: 124.5, step: 3, length: 16, pattern: 'B07', metrics, base: gaugeValues(metrics), liveActive: false,
    note: { note: 61, name: 'C#3', health: 'warn', clash: 'b2 against T5', timingMs: -18, at: 1000 },
  };

  it('round-trips through bytes', () => {
    const bytes = encodeFrame(frame, 1500);
    const d = decodePacket(bytes)!;
    expect(d).toMatchObject({ playing: true, bpm: 124.5, step: 3, length: 16, pattern: 'B07' });
    expect(d.clash.count).toBe(1);
    expect(d.key.tonic).toBe(metrics.key.tonic);
    expect(d.note).toEqual({ note: 61, health: 'warn', timingMs: -18, ageDs: 5 });
    expect(d.texts.noteClash).toBe('b2 against T5');
    expect(d.steps).toHaveLength(16);
    expect(d.line[10]).toBe(65);
    expect(d.melody.notes).toBe(metrics.melody.notes);
    expect(bytes[NOTE_AGE_OFFSET]).toBe(5);
    // Small enough for one long BLE write.
    expect(bytes.length).toBeLessThan(512);
  });

  it('encodes the config', () => {
    expect(Array.from(encodeConfig(DEFAULT_CONFIG)).slice(0, 6)).toEqual([0x43, 2, 200, 4, 0, DEFAULT_CONFIG.screens.length]);
  });
});

// What the studio sends the LILYGO T-Display-S3 on the desk, and how.
// The studio tab works the metrics out and posts a Frame on a BroadcastChannel; the
// display page turns it into the bytes below and writes them to the board over Bluetooth
// LE (or USB serial). The simulator draws from the decoded bytes, not the Frame, so what it
// shows is exactly what the board can show. firmware/modelcycle_display reads the same layout.

import type { Health, Metrics, NoteFeedback } from './loopMetrics';
import { gaugeValues } from './loopMetrics';

export const CHANNEL = 'modelcycle-display';
export const CONFIG_KEY = 'modelcycle-display-config';

// Bluetooth LE. Keep in step with firmware/modelcycle_display/modelcycle_display.ino.
export const BLE_NAME = 'MC Display';
export const BLE_SERVICE = '4d430001-6d63-4c63-9e1a-6d6f64656c63';
export const BLE_METRICS = '4d430002-6d63-4c63-9e1a-6d6f64656c63';
export const BLE_CONFIG = '4d430003-6d63-4c63-9e1a-6d6f64656c63';
export const BLE_STATE = '4d430004-6d63-4c63-9e1a-6d6f64656c63';
/** USB serial frames: this byte, a 16-bit little-endian length, then the packet. */
export const SERIAL_SYNC = 0xa5;
export const PROTOCOL_VERSION = 2;

export const SCREENS = [
  { id: 'grid', name: 'Four gauges', about: 'All four metrics in a 2 x 2 grid, big numbers.' },
  { id: 'columns', name: 'Four bars', about: 'Four columns with tall bars, readable from across the desk.' },
  { id: 'key', name: 'Key fit', about: 'The key, % in key, the 12 pitch classes and outside notes by step.' },
  { id: 'clash', name: 'Clashes', about: 'Clash count, a heat strip over the loop and the worst step.' },
  { id: 'groove', name: 'Groove', about: 'Pulse, syncopation, the accent strip and what to fix.' },
  { id: 'melody', name: 'Melody', about: 'The FM-1 line drawn note by note, its range and leaps, and what to fix.' },
  { id: 'live', name: 'Live note', about: 'The last FM-1 note: name in key colour, timing in ms, clash.' },
  { id: 'transport', name: 'Transport', about: 'Tempo, position in the loop and pattern, with a step bar.' },
] as const;
export type ScreenId = (typeof SCREENS)[number]['id'];

export type DisplayConfig = {
  screens: ScreenId[]; // shown, in button order
  brightness: number; // 0-255
  theme: 'night' | 'paper';
  flip: boolean; // turned 180°: USB-C on the left (landscape) or at the top (portrait)
  /** Upright, 170 wide x 320 tall, instead of 320 x 170. */
  portrait: boolean;
  cycleSeconds: number; // 0 = only the buttons change screen
  /** Jump to Live note for a moment whenever an FM-1 note comes in. */
  popLive: boolean;
};

export const DEFAULT_CONFIG: DisplayConfig = {
  screens: ['grid', 'live', 'key', 'clash', 'groove', 'melody'],
  brightness: 200,
  theme: 'night',
  flip: false,
  portrait: false,
  cycleSeconds: 0,
  popLive: true,
};

export function loadConfig(): DisplayConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null');
    if (!saved) return DEFAULT_CONFIG;
    const known = new Set<string>(SCREENS.map((s) => s.id));
    // Melody took the place of Space.
    const screens = (saved.screens as string[] | undefined)?.map((s) => (s === 'space' ? 'melody' : s)).filter((s): s is ScreenId => known.has(s));
    return { ...DEFAULT_CONFIG, ...saved, screens: screens?.length ? screens : DEFAULT_CONFIG.screens };
  } catch {
    return DEFAULT_CONFIG;
  }
}

/** Everything a screen can show, as the studio posts it. */
export type Frame = {
  playing: boolean;
  bpm: number;
  step: number;
  length: number;
  pattern: string; // "A01"
  metrics: Metrics;
  /** Gauge values before the live notes were mixed in, for the "88% -> 74%" deltas. */
  base: ReturnType<typeof gaugeValues>;
  liveActive: boolean;
  /** The last FM-1 note; its `at` is wall-clock ms (Date.now()), since tabs have their own performance clocks. */
  note: NoteFeedback | null;
};

export type StudioMessage =
  | { type: 'frame'; frame: Frame }
  | { type: 'hello' }
  | { type: 'bye' };

// ---------- Bytes ----------

const HEALTH: Health[] = ['good', 'warn', 'bad', 'none'];
const GROOVE_LABELS = ['--', 'stiff', 'tight', 'loose', 'falling over'] as const;
const NONE = 255;

/** Decoded packet: exactly what the board knows. */
export type Packet = {
  playing: boolean;
  liveActive: boolean;
  bpm: number;
  length: number;
  step: number;
  pattern: string;
  key: { tonic: number | null; minor: boolean; fit: number | null; health: Health; hist: number[] };
  clash: { count: number; health: Health; worstStep: number | null };
  groove: { score: number | null; pulse: number; synco: number; lock: number | null; label: string; health: Health };
  melody: { score: number | null; notes: number; range: number; jumps: number; biggest: number; smooth: number; health: Health };
  deltas: { key: number; clash: number; groove: number; melody: number };
  note: { note: number; health: Health; timingMs: number | null; ageDs: number } | null;
  texts: { key: string; clash: string; groove: string; melody: string; noteClash: string };
  /** Per step: bit 0 outside the key, bits 1-2 clash level 0-3, bits 3-7 accent 0-31. */
  steps: number[];
  /** Per step: the melody note starting there, or null. */
  line: (number | null)[];
};

const ascii = (s: string, max: number) => s.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').slice(0, max);
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const pctOrNone = (v: number | null) => (v === null ? NONE : byte(v * 100));
const int8 = (v: number) => Math.max(-127, Math.min(127, Math.round(v))) & 0xff;
const fromInt8 = (v: number) => (v > 127 ? v - 256 : v);
const TEXT_MAX = 40;

export function encodeFrame(f: Frame, now = Date.now()): Uint8Array {
  const m = f.metrics;
  const g = gaugeValues(m);
  const out: number[] = [];
  const u16 = (v: number) => out.push(v & 0xff, (v >> 8) & 0xff);
  const text = (s: string) => {
    const t = ascii(s, TEXT_MAX);
    out.push(t.length);
    for (let i = 0; i < t.length; i++) out.push(t.charCodeAt(i));
  };
  const delta = (now: number | null, before: number | null) => (now === null || before === null ? 0 : now - before);

  out.push(0x4d, PROTOCOL_VERSION); // 'M'
  out.push((f.playing ? 1 : 0) | (f.liveActive ? 2 : 0));
  u16(Math.round(f.bpm * 10));
  out.push(byte(f.length), byte(f.step));
  for (let i = 0; i < 3; i++) out.push(f.pattern.charCodeAt(i) || 0x20);
  // Key
  out.push(m.key.tonic ?? NONE, m.key.minor ? 1 : 0, pctOrNone(m.key.fit), HEALTH.indexOf(m.key.health));
  for (const v of m.key.hist) out.push(byte(v * 255));
  // Clashes
  out.push(byte(m.clash.count), HEALTH.indexOf(m.clash.health), m.clash.worst ? byte(m.clash.worst.step) : NONE);
  // Groove
  out.push(pctOrNone(m.groove.score), byte(m.groove.pulse * 100), byte(m.groove.synco * 100), pctOrNone(m.groove.lock));
  out.push(Math.max(0, GROOVE_LABELS.indexOf(m.groove.label)), HEALTH.indexOf(m.groove.health));
  // Melody: seven bytes, like the Space block it replaced, so the note age keeps its offset.
  const mel = m.melody;
  out.push(pctOrNone(mel.score), byte(mel.notes), byte(mel.range), byte(mel.jumps), byte(mel.biggest), byte(mel.smooth * 100), HEALTH.indexOf(mel.health));
  // Live deltas
  out.push(int8(delta(g.key, f.base.key)), int8(delta(g.clash, f.base.clash)), int8(delta(g.groove, f.base.groove)), int8(delta(g.melody, f.base.melody)));
  // Last live note
  if (f.note) {
    out.push(f.note.note, HEALTH.indexOf(f.note.health));
    const t = f.note.timingMs === null ? -32768 : Math.max(-32767, Math.min(32767, Math.round(f.note.timingMs)));
    u16(t & 0xffff);
    out.push(byte(Math.min(254, (now - f.note.at) / 100)));
  } else {
    out.push(NONE, 3, 0, 0x80, NONE);
  }
  text(m.key.hint);
  text(m.clash.hint);
  text(m.groove.hint);
  text(mel.hint);
  text(f.note?.clash ?? '');
  // Steps
  const len = Math.min(64, f.length);
  out.push(len);
  const outside = new Set(m.key.cells.map((c) => c.step));
  for (let s = 0; s < len; s++) {
    const heat = m.clash.heat[s] ?? 0;
    const level = heat >= 1.5 ? 3 : heat >= 0.8 ? 2 : heat >= 0.3 ? 1 : 0;
    const accent = Math.round((m.groove.accents[s] ?? 0) * 31);
    out.push((outside.has(s) ? 1 : 0) | (level << 1) | (accent << 3));
  }
  // The melody line, one byte per step: its MIDI note, or NONE.
  for (let s = 0; s < len; s++) out.push(mel.line[s] ?? NONE);
  return new Uint8Array(out);
}

export function decodePacket(b: Uint8Array): Packet | null {
  if (b[0] !== 0x4d || b[1] !== PROTOCOL_VERSION) return null;
  let i = 2;
  const u8 = () => b[i++] ?? 0;
  const u16 = () => { const v = b[i] | (b[i + 1] << 8); i += 2; return v; };
  const pct = () => { const v = u8(); return v === NONE ? null : v / 100; };
  const health = () => HEALTH[u8()] ?? 'none';
  const text = () => { const n = u8(); let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode(u8()); return s; };

  const flags = u8();
  const bpm = u16() / 10;
  const length = u8();
  const step = u8();
  const pattern = String.fromCharCode(u8(), u8(), u8()).trim();
  const tonic = u8();
  const minor = u8() === 1;
  const fit = pct();
  const keyHealth = health();
  const hist = Array.from({ length: 12 }, () => u8() / 255);
  const count = u8();
  const clashHealth = health();
  const worst = u8();
  const gScore = pct();
  const pulse = u8() / 100;
  const synco = u8() / 100;
  const lock = pct();
  const label = GROOVE_LABELS[u8()] ?? '--';
  const grooveHealth = health();
  const mScore = pct();
  const notes = u8();
  const range = u8();
  const jumps = u8();
  const biggest = u8();
  const smooth = u8() / 100;
  const melodyHealth = health();
  const deltas = { key: fromInt8(u8()), clash: fromInt8(u8()), groove: fromInt8(u8()), melody: fromInt8(u8()) };
  const nn = u8();
  const nh = health();
  const nt = u16();
  const age = u8();
  const texts = { key: text(), clash: text(), groove: text(), melody: text(), noteClash: text() };
  const n = u8();
  const steps = Array.from({ length: n }, () => u8());
  const line = Array.from({ length: n }, () => { const v = u8(); return v === NONE ? null : v; });
  return {
    playing: !!(flags & 1),
    liveActive: !!(flags & 2),
    bpm, length, step, pattern,
    key: { tonic: tonic === NONE ? null : tonic, minor, fit, health: keyHealth, hist },
    clash: { count, health: clashHealth, worstStep: worst === NONE ? null : worst },
    groove: { score: gScore, pulse, synco, lock, label, health: grooveHealth },
    melody: { score: mScore, notes, range, jumps, biggest, smooth, health: melodyHealth },
    deltas,
    note: nn === NONE ? null : { note: nn, health: nh, timingMs: nt === 0x8000 ? null : nt > 32767 ? nt - 65536 : nt, ageDs: age },
    texts,
    steps,
    line,
  };
}

export function encodeConfig(c: DisplayConfig): Uint8Array {
  const ids = c.screens.map((s) => SCREENS.findIndex((x) => x.id === s)).filter((i) => i >= 0);
  const flags = (c.flip ? 1 : 0) | (c.popLive ? 4 : 0) | (c.theme === 'paper' ? 8 : 0) | (c.portrait ? 16 : 0);
  return new Uint8Array([0x43, PROTOCOL_VERSION, byte(c.brightness), flags, byte(c.cycleSeconds), ids.length, ...ids]); // 'C'
}

/** Asks the board to show one of its screens, by position in the config's list. */
export const encodeShow = (index: number) => new Uint8Array([0x50, PROTOCOL_VERSION, byte(index)]); // 'P'

/** Where the note's age (tenths of a second) sits in a metrics packet. */
export const NOTE_AGE_OFFSET = 50;

/** Wraps a packet for USB serial, which has no message boundaries of its own. */
export const serialFrame = (p: Uint8Array) => new Uint8Array([SERIAL_SYNC, p.length & 0xff, p.length >> 8, ...p]);

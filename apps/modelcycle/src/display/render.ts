// Draws one screen of the T-Display-S3 (ST7789, 320 x 170, landscape) from a decoded packet.
// It only uses what TFT_eSPI offers: filled rects, triangles, circles and four FreeSansBold
// sizes, so firmware/modelcycle_display/screens.h is the same code in C++. Keep them in step.

import { type DisplayConfig, type Packet, SCREENS, type ScreenId } from '@/lib/displayProtocol';
import { inKey, NOTE_NAMES, noteLabel, type Health } from '@/lib/loopMetrics';

export const W = 320;
export const H = 170;

/** FreeSansBold 9, 12, 18 and 24 pt, and 24 pt at text size 2. */
export type Font = 'S' | 'M' | 'L' | 'XL' | 'XXL';
export type Align = 'left' | 'center' | 'right';

export interface Gfx {
  fill(c: string): void;
  rect(x: number, y: number, w: number, h: number, c: string): void;
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: string): void;
  circle(x: number, y: number, r: number, c: string): void;
  /** y is the text baseline, as TFT_eSPI's L/C/R_BASELINE datums. */
  text(s: string, x: number, y: number, font: Font, c: string, align?: Align): void;
  width(s: string, font: Font): number;
}

export type Palette = { bg: string; ink: string; muted: string; line: string; good: string; warn: string; bad: string; live: string };

export const PALETTES: Record<DisplayConfig['theme'], Palette> = {
  night: { bg: '#0e1116', ink: '#eef0f2', muted: '#8a919b', line: '#2a2f37', good: '#2fbf71', warn: '#f0a400', bad: '#ff4a2b', live: '#e5391b' },
  paper: { bg: '#ffffff', ink: '#0e1116', muted: '#565c65', line: '#d4d7dc', good: '#0f8f6b', warn: '#b07600', bad: '#c22c11', live: '#e5391b' },
};

const healthColor = (p: Palette, h: Health) => (h === 'good' ? p.good : h === 'warn' ? p.warn : h === 'bad' ? p.bad : p.muted);
const pct = (v: number | null) => (v === null ? '--' : `${Math.round(v * 100)}%`);
const keyShort = (k: Packet['key']) => (k.tonic === null ? '' : `${NOTE_NAMES[k.tonic]} ${k.minor ? 'min' : 'maj'}`);

/** The largest of these fonts the text fits in. */
function fit(g: Gfx, s: string, maxW: number, fonts: Font[]): Font {
  for (const f of fonts) if (g.width(s, f) <= maxW) return f;
  return fonts[fonts.length - 1];
}

/** Cuts text to a width, with a trailing ".." when it had to. */
function clip(g: Gfx, s: string, maxW: number, font: Font) {
  if (g.width(s, font) <= maxW) return s;
  let t = s;
  while (t.length > 1 && g.width(`${t}..`, font) > maxW) t = t.slice(0, -1);
  return `${t}..`;
}

function header(g: Gfx, p: Palette, title: string, d: Packet, page: string) {
  g.text(title, 6, 15, 'S', p.muted, 'left');
  const right = `${d.pattern}  ${d.bpm.toFixed(d.bpm % 1 ? 1 : 0)}`;
  g.text(right, W - 22, 15, 'S', p.muted, 'right');
  if (d.playing) g.tri(W - 15, 5, W - 15, 15, W - 6, 10, p.good);
  else g.rect(W - 15, 6, 9, 9, p.muted);
  g.text(page, W / 2, 15, 'S', p.line, 'center');
  g.rect(0, 21, W, 1, p.line);
}

function hbar(g: Gfx, p: Palette, x: number, y: number, w: number, h: number, v: number, c: string) {
  g.rect(x, y, w, h, p.line);
  g.rect(x, y, Math.round(w * Math.max(0, Math.min(1, v))), h, c);
}

/** A small up or down arrow with a number, for what the live notes changed. */
function delta(g: Gfx, p: Palette, x: number, y: number, d: number, lowerIsBetter = false) {
  if (!d) return;
  const better = lowerIsBetter ? d < 0 : d > 0;
  const c = better ? p.good : p.bad;
  if (d > 0) g.tri(x, y, x + 10, y, x + 5, y - 9, c);
  else g.tri(x, y - 9, x + 10, y - 9, x + 5, y, c);
  g.text(String(Math.abs(d)), x + 13, y, 'S', c, 'left');
}

/** One strip cell per step, with the playhead marked underneath. */
function strip(g: Gfx, p: Palette, d: Packet, x: number, y: number, w: number, h: number, color: (i: number, bits: number) => string | null) {
  const n = Math.max(1, d.steps.length);
  const cw = w / n;
  for (let i = 0; i < n; i++) {
    const cx = Math.round(x + i * cw);
    const nx = Math.round(x + (i + 1) * cw);
    const c = color(i, d.steps[i] ?? 0);
    g.rect(cx, y, Math.max(1, nx - cx - 1), h, c ?? (i % 4 === 0 ? p.line : p.bg));
    if (c === null && i % 4 !== 0) g.rect(cx, y + h - 1, Math.max(1, nx - cx - 1), 1, p.line);
  }
  if (d.playing && d.step < n) {
    const cx = Math.round(x + d.step * cw);
    g.rect(cx, y + h + 2, Math.max(2, Math.round(cw) - 1), 3, p.live);
  }
}

type Gauge = { label: string; sub: string; value: string; fill: number; health: Health; delta: number; lowerIsBetter?: boolean };

function gauges(d: Packet): Gauge[] {
  return [
    { label: 'KEY', sub: keyShort(d.key), value: pct(d.key.fit), fill: d.key.fit ?? 0, health: d.key.health, delta: d.deltas.key },
    {
      label: 'CLASH', sub: d.clash.worstStep === null ? '' : `step ${d.clash.worstStep + 1}`, value: d.clash.health === 'none' ? '--' : String(d.clash.count),
      fill: d.clash.health === 'none' ? 0 : Math.max(0.08, 1 - d.clash.count / 6), health: d.clash.health, delta: d.deltas.clash, lowerIsBetter: true,
    },
    { label: 'GROOVE', sub: d.groove.score === null ? '' : `syn ${d.groove.synco.toFixed(2).replace(/^0/, '')}`, value: d.groove.label, fill: d.groove.score ?? 0, health: d.groove.health, delta: d.deltas.groove },
    { label: 'SPACE', sub: d.space.score === null ? '' : 'voices', value: d.space.score === null ? '--' : d.space.density.toFixed(1), fill: d.space.score ?? 0, health: d.space.health, delta: d.deltas.space },
  ];
}

function gridScreen(g: Gfx, p: Palette, d: Packet) {
  g.rect(160, 22, 1, H - 22, p.line);
  g.rect(0, 96, W, 1, p.line);
  gauges(d).forEach((m, i) => {
    const x = (i % 2) * 161;
    const y = 22 + Math.floor(i / 2) * 75;
    const w = 159;
    const c = healthColor(p, m.health);
    g.rect(x + 8, y + 7, 8, 8, c);
    g.text(m.label, x + 21, y + 16, 'S', p.muted, 'left');
    // The small note on the right only when it clears the label.
    if (g.width(m.sub, 'S') <= w - 37 - g.width(m.label, 'S')) g.text(m.sub, x + w - 8, y + 16, 'S', p.muted, 'right');
    const room = d.liveActive && m.delta ? 92 : 140;
    const font = fit(g, m.value, room, ['XL', 'L', 'M']);
    g.text(m.value, x + 8, y + 55, font, p.ink, 'left');
    if (d.liveActive) delta(g, p, x + 12 + g.width(m.value, font), y + 54, m.delta, m.lowerIsBetter);
    hbar(g, p, x + 8, y + 63, w - 16, 5, m.fill, c);
  });
}

function columnsScreen(g: Gfx, p: Palette, d: Packet) {
  gauges(d).forEach((m, i) => {
    const x = i * 80;
    const c = healthColor(p, m.health);
    if (i) g.rect(x, 26, 1, H - 30, p.line);
    g.text(m.label, x + 40, 40, 'S', p.muted, 'center');
    const top = 48, h = 86;
    g.rect(x + 22, top, 36, h, p.line);
    const fh = Math.round(h * Math.max(0, Math.min(1, m.fill)));
    g.rect(x + 22, top + h - fh, 36, fh, c);
    g.text(m.value, x + 40, 162, fit(g, m.value, 74, ['M', 'S']), p.ink, 'center');
  });
}

function keyScreen(g: Gfx, p: Palette, d: Packet) {
  const k = d.key;
  const name = k.tonic === null ? 'No key yet' : `${NOTE_NAMES[k.tonic]} ${k.minor ? 'minor' : 'major'}`;
  g.text(name, 8, 56, fit(g, name, 190, ['L', 'M']), p.ink, 'left');
  g.text(pct(k.fit), W - 8, 56, 'L', healthColor(p, k.health), 'right');
  g.text(clip(g, d.texts.key, W - 16, 'S'), 8, 78, 'S', p.muted, 'left');
  // The 12 pitch classes, coloured by whether the key has them.
  const top = 86, h = 46, bw = 23, gap = 2.5;
  for (let pc = 0; pc < 12; pc++) {
    const x = Math.round(8 + pc * (bw + gap));
    const v = k.hist[pc];
    const bh = Math.round(h * v);
    const c = k.tonic === null ? p.muted : inKey(pc, k.tonic, k.minor) ? p.good : p.bad;
    g.rect(x, top, bw, h, p.bg);
    g.rect(x, top + h - 1, bw, 1, p.line);
    if (bh) g.rect(x, top + h - bh, bw, bh, v > 0 ? c : p.line);
    g.text(NOTE_NAMES[pc], x + bw / 2, top + h + 15, 'S', pc === k.tonic ? p.ink : p.muted, 'center');
  }
  strip(g, p, d, 8, 154, W - 16, 8, (_, bits) => (bits & 1 ? p.bad : null));
}

function clashScreen(g: Gfx, p: Palette, d: Packet) {
  const c = d.clash;
  const color = healthColor(p, c.health);
  const value = c.health === 'none' ? '--' : String(c.count);
  g.text(value, 8, 76, 'XL', color, 'left');
  const x = 18 + g.width(value, 'XL');
  g.text(c.count === 1 ? 'clash' : 'clashes', x, 76, 'M', p.ink, 'left');
  if (d.liveActive) delta(g, p, W - 40, 76, d.deltas.clash, true);
  // The worst one, on up to two lines.
  const words = d.texts.clash.split(' ');
  const lines: string[] = [''];
  for (const w of words) {
    const t = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w;
    if (g.width(t, 'M') > W - 16 && lines.length < 2) lines.push(w);
    else lines[lines.length - 1] = t;
  }
  lines.forEach((l, i) => g.text(clip(g, l, W - 16, 'M'), 8, 106 + i * 22, 'M', i ? p.ink : p.muted, 'left'));
  strip(g, p, d, 8, 148, W - 16, 14, (_, bits) => {
    const level = (bits >> 1) & 3;
    return level === 3 ? p.bad : level === 2 ? p.warn : level === 1 ? p.muted : null;
  });
}

function grooveScreen(g: Gfx, p: Palette, d: Packet) {
  const gr = d.groove;
  g.text(gr.label, 8, 58, fit(g, gr.label, 200, ['XL', 'L']), healthColor(p, gr.health), 'left');
  if (gr.score !== null) g.text(pct(gr.score), W - 8, 58, 'L', p.ink, 'right');
  const facts = `pulse ${Math.round(gr.pulse * 100)}%  syn ${gr.synco.toFixed(2)}${gr.lock === null ? '' : `  lock ${Math.round(gr.lock * 100)}%`}`;
  g.text(clip(g, facts, W - 16, 'S'), 8, 80, 'S', p.muted, 'left');
  // Accents: how much lands on each step; beats are drawn in ink.
  const n = Math.max(1, d.steps.length);
  const top = 88, h = 44, w = W - 16, cw = w / n;
  for (let i = 0; i < n; i++) {
    const a = (d.steps[i] >> 3) / 31;
    const x = Math.round(8 + i * cw);
    const bw = Math.max(1, Math.round(8 + (i + 1) * cw) - x - 1);
    g.rect(x, top + h - 1, bw, 1, p.line);
    const bh = Math.round(h * a);
    if (bh) g.rect(x, top + h - bh, bw, bh, i % 4 === 0 ? p.ink : p.muted);
  }
  if (d.playing && d.step < n) g.rect(Math.round(8 + d.step * cw), top + h + 2, Math.max(2, Math.round(cw) - 1), 3, p.live);
  g.text(clip(g, d.texts.groove, W - 16, 'S'), 8, 164, 'S', p.ink, 'left');
}

function spaceScreen(g: Gfx, p: Palette, d: Packet) {
  const s = d.space;
  const value = s.score === null ? '--' : s.density.toFixed(1);
  g.text(value, 8, 62, 'XL', healthColor(p, s.health), 'left');
  g.text('voices / step', 16 + g.width(value, 'XL'), 62, 'S', p.muted, 'left');
  g.text(s.variation === null ? '1 bar' : `var ${pct(s.variation)}`, W - 8, 62, 'M', p.ink, 'right');
  const rows: [string, number][] = [['LOW', s.low], ['MID', s.mid], ['HIGH', s.high]];
  rows.forEach(([label, v], i) => {
    const y = 80 + i * 20;
    g.text(label, 8, y + 12, 'S', p.muted, 'left');
    // Two voices per step fills the bar; more than one in the low end goes amber.
    hbar(g, p, 56, y + 2, W - 64, 10, v / 2, label === 'LOW' && v > 1 ? p.warn : p.ink);
  });
  g.text(clip(g, d.texts.space, W - 16, 'S'), 8, 164, 'S', p.ink, 'left');
}

function liveScreen(g: Gfx, p: Palette, d: Packet) {
  const n = d.note;
  if (!n) {
    g.text('Play the FM-1', W / 2, 92, 'L', p.muted, 'center');
    g.text('over the running loop', W / 2, 118, 'S', p.muted, 'center');
    return;
  }
  const stale = n.ageDs > 15;
  g.text(noteLabel(n.note), W / 2, 100, 'XXL', stale ? p.muted : healthColor(p, n.health), 'center');
  const t = n.timingMs;
  const timing = t === null ? 'loop stopped' : Math.abs(t) < 8 ? 'on time' : `${t > 0 ? '+' : ''}${t} ms ${t > 0 ? 'late' : 'early'}`;
  g.text(timing, W / 2, 128, 'M', stale ? p.muted : p.ink, 'center');
  // Early to late, 60 ms either side.
  g.rect(40, 140, W - 80, 4, p.line);
  g.rect(W / 2 - 1, 136, 2, 12, p.muted);
  if (t !== null) {
    const x = Math.round(W / 2 + Math.max(-1, Math.min(1, t / 60)) * (W / 2 - 40));
    g.circle(x, 142, 5, stale ? p.muted : Math.abs(t) < 15 ? p.good : Math.abs(t) < 35 ? p.warn : p.bad);
  }
  if (d.texts.noteClash) g.text(d.texts.noteClash, W / 2, 166, 'S', p.bad, 'center');
}

function transportScreen(g: Gfx, p: Palette, d: Packet) {
  const bpm = d.bpm.toFixed(1);
  g.text(bpm, 8, 74, 'XL', p.ink, 'left');
  g.text('BPM', 14 + g.width(bpm, 'XL'), 74, 'S', p.muted, 'left');
  g.text(d.pattern, W - 8, 74, 'L', p.ink, 'right');
  const bars = Math.max(1, Math.ceil(d.length / 16));
  const pos = `bar ${Math.floor(d.step / 16) + 1}/${bars}   beat ${Math.floor((d.step % 16) / 4) + 1}   step ${(d.step % 4) + 1}`;
  g.text(d.playing ? pos : 'stopped', 8, 110, 'M', d.playing ? p.ink : p.muted, 'left');
  strip(g, p, d, 8, 128, W - 16, 24, (i) => (d.playing && i === d.step ? p.live : i % 4 === 0 ? p.muted : null));
}

const DRAW: Record<ScreenId, (g: Gfx, p: Palette, d: Packet) => void> = {
  grid: gridScreen, columns: columnsScreen, key: keyScreen, clash: clashScreen,
  groove: grooveScreen, space: spaceScreen, live: liveScreen, transport: transportScreen,
};

const TITLES: Record<ScreenId, string> = {
  grid: 'LOOP', columns: 'LOOP', key: 'KEY FIT', clash: 'CLASHES', groove: 'GROOVE', space: 'SPACE', live: 'LIVE FM-1', transport: 'TRANSPORT',
};

export function drawScreen(g: Gfx, config: DisplayConfig, screen: ScreenId, d: Packet | null, pageLabel: string) {
  const p = PALETTES[config.theme];
  g.fill(p.bg);
  if (!d) {
    g.text('modelcycle', W / 2, 80, 'L', p.ink, 'center');
    g.text('waiting for the studio', W / 2, 108, 'S', p.muted, 'center');
    return;
  }
  header(g, p, TITLES[screen], d, pageLabel);
  DRAW[screen](g, p, d);
}

export const screenName = (id: ScreenId) => SCREENS.find((s) => s.id === id)!.name;

// ---------- On a canvas ----------

const FONT_PX: Record<Font, number> = { S: 17, M: 22, L: 33, XL: 44, XXL: 88 };
const fontCss = (f: Font) => `bold ${FONT_PX[f]}px "Helvetica Neue", Helvetica, Arial, sans-serif`;

/** A Gfx that draws on a 2D canvas at any scale, standing in for the ST7789. */
export function canvasGfx(ctx: CanvasRenderingContext2D, scale: number): Gfx {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return {
    fill: (c) => { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); },
    rect: (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); },
    tri: (x0, y0, x1, y1, x2, y2, c) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    },
    circle: (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); },
    text: (s, x, y, f, c, align = 'left') => {
      ctx.font = fontCss(f);
      ctx.fillStyle = c;
      ctx.textAlign = align;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(s, x, y);
    },
    width: (s, f) => { ctx.font = fontCss(f); return ctx.measureText(s).width; },
  };
}

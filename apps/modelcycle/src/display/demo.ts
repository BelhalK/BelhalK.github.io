// A loop that plays by itself on the display page when no studio tab is open, so every
// screen can be tried before the board arrives. It is never saved anywhere.

import { FM_LANE } from '@/lib/cycles';
import { GROOVES, groovePattern } from '@/lib/grooves';
import { analyzeLoop, gaugeValues, laneInfo, type LiveNote, noteFeedback } from '@/lib/loopMetrics';
import { newStep, stepDuration } from '@/lib/pattern';
import type { Frame } from '@/lib/displayProtocol';

const groove = GROOVES.find((g) => g.id === 'deep') ?? GROOVES[0];
const pattern = (() => {
  const p = groovePattern(groove);
  // An FM-1 line in F minor, so Key fit has something to read.
  ([[0, 53], [3, 56], [6, 60], [10, 58], [14, 56]] as const).forEach(([s, note]) => { p.lanes[FM_LANE][s] = newStep({ note, vel: 100 }); });
  return p;
})();
const lanes = laneInfo({});
// Played over the loop in turn: in key and on time, outside the key and late, a clash on the beat.
const LICK = [
  { note: 65, step: 2, timingMs: -6 },
  { note: 66, step: 8, timingMs: 24 },
  { note: 63, step: 12, timingMs: -31 },
  { note: 68, step: 5, timingMs: 11 },
];

/** `now` is wall-clock ms, like the studio's note times. */
export function demoFrame(now = Date.now()): Frame {
  const stepMs = stepDuration(groove.bpm) * 1000;
  const length = pattern.length;
  const step = Math.floor(now / stepMs) % length;
  const loopMs = stepMs * length;
  const loop = Math.floor(now / loopMs);
  const lick = LICK[loop % LICK.length];
  const at = loop * loopMs + lick.step * stepMs;
  const played = now >= at;
  const live: LiveNote[] = played ? [{ note: lick.note, vel: 110, step: lick.step, steps: 2, timingMs: lick.timingMs, at }] : [];
  const base = analyzeLoop({ pattern, lanes, swing: groove.swing });
  const metrics = live.length ? analyzeLoop({ pattern, lanes, swing: groove.swing, live }) : base;
  return {
    playing: true,
    bpm: groove.bpm,
    step,
    length,
    pattern: 'A01',
    metrics,
    base: gaugeValues(base),
    liveActive: live.length > 0,
    note: played ? noteFeedback(live[0], base, pattern, lanes) : null,
  };
}

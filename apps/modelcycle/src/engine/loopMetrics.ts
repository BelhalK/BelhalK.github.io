import { create } from 'zustand';
import { analyzeLoop, gaugeValues, laneInfo, type Metrics, type NoteFeedback, noteFeedback } from '@/lib/loopMetrics';
import { CHANNEL, type Frame, type StudioMessage } from '@/lib/displayProtocol';
import { patternName } from '@/lib/cycles';
import { stepDuration } from '@/lib/pattern';
import { useLive } from '@/store/live';
import { isWired, useProject } from '@/store/project';

/** Live notes count for about two times round the loop, then fade out. */
const LIVE_LOOPS = 2;
/** How long one note's own feedback (name, timing, clash) stays up in the app. */
const NOTE_MS = 1200;
/** The desk display keeps the last note up longer, greyed as it ages. */
const BOARD_NOTE_MS = 10000;
/** How long the gauges show what a step edit changed. */
const EDIT_MS = 2500;

type MetricsState = {
  metrics: Metrics;
  /** The same, without the live notes, so gauges can show what playing changed. */
  base: Metrics;
  liveActive: boolean;
  note: NoteFeedback | null;
  /** The gauges just before the last step edit, shown against the new ones for a moment. */
  edit: { before: GaugeValues; at: number } | null;
};

type GaugeValues = ReturnType<typeof gaugeValues>;

const empty = () => {
  const p = useProject.getState();
  return analyzeLoop({ pattern: p.pattern(), lanes: laneInfo({}), swing: 50, key: p.songKey });
};

export const useLoopMetrics = create<MetricsState>(() => {
  const m = empty();
  return { metrics: m, base: m, liveActive: false, note: null, edit: null };
});

/** The pattern the last result was worked out from, to tell a step edit from a pattern change. */
let lastPattern: { current: number; pattern: unknown } | null = null;

function compute() {
  const project = useProject.getState();
  const live = useLive.getState();
  const pattern = project.pattern();
  const lanes = laneInfo(live.deviceParams);
  const swing = live.compareStraight || !isWired(project.edges, 'groove', 'sequencer') ? 50 : project.swing;
  const now = performance.now();
  const stepMs = stepDuration(live.followBpm ?? project.bpm) * 1000;
  // A key still held keeps growing until it is let go.
  const notes = live.liveNotes.map((n) => (n.offAt === null ? { ...n, steps: Math.min(pattern.length, Math.max(1, Math.round((now - n.at) / stepMs))) } : n));
  const placed = notes.filter((n) => n.step !== null);
  const key = project.songKey;
  const base = analyzeLoop({ pattern, lanes, swing, key });
  const metrics = placed.length ? analyzeLoop({ pattern, lanes, swing, key, live: placed }) : base;
  const last = notes.at(-1);
  const note = last && now - last.at < NOTE_MS ? noteFeedback(last, base, pattern, lanes) : null;
  const prev = useLoopMetrics.getState();
  let edit = prev.edit && now - prev.edit.at < EDIT_MS ? prev.edit : null;
  if (lastPattern && lastPattern.current === project.current && lastPattern.pattern !== pattern) {
    // A run of edits keeps comparing against the gauges from before the first one.
    edit = { before: edit?.before ?? gaugeValues(prev.base), at: now };
  }
  lastPattern = { current: project.current, pattern };
  useLoopMetrics.setState({ metrics, base, liveActive: placed.length > 0, note, edit });
}

function prune() {
  const live = useLive.getState();
  if (!live.liveNotes.length) return;
  const project = useProject.getState();
  const loopMs = stepDuration(live.followBpm ?? project.bpm) * 1000 * project.pattern().length;
  const now = performance.now();
  const kept = live.liveNotes.filter((n) => (n.step === null ? now - n.at < NOTE_MS : now - (n.offAt ?? now) < loopMs * LIVE_LOOPS));
  if (kept.length !== live.liveNotes.length) live.set({ liveNotes: kept });
}

function frame(): Frame {
  const project = useProject.getState();
  const live = useLive.getState();
  const s = useLoopMetrics.getState();
  const last = live.liveNotes.at(-1);
  const note = last && performance.now() - last.at < BOARD_NOTE_MS
    // Another tab has its own performance clock, so the time goes out as wall-clock ms.
    ? { ...noteFeedback(last, s.base, project.pattern(), laneInfo(live.deviceParams)), at: performance.timeOrigin + last.at }
    : null;
  return {
    playing: live.playing,
    bpm: live.playing && live.clockSource === 'device' ? (live.followBpm ?? project.bpm) : project.bpm,
    step: live.step,
    length: project.pattern().length,
    pattern: patternName(project.current),
    metrics: s.metrics,
    base: gaugeValues(s.base),
    liveActive: s.liveActive,
    note,
  };
}

/**
 * Works the four metrics out again whenever the pattern, the sounds or the live notes change,
 * and posts each result to the desk display page if one is open. Returns a stop function.
 */
export function startLoopMetrics() {
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null;
  const post = () => channel?.postMessage({ type: 'frame', frame: frame() } satisfies StudioMessage);
  let queued = 0;
  const schedule = () => {
    if (queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      compute();
      post();
    });
  };
  if (channel) {
    channel.onmessage = (e: MessageEvent<StudioMessage>) => {
      if (e.data?.type === 'hello') post();
    };
  }
  const offProject = useProject.subscribe((s, prev) => {
    if (s.patterns !== prev.patterns || s.current !== prev.current || s.swing !== prev.swing || s.edges !== prev.edges || s.bpm !== prev.bpm || s.songKey !== prev.songKey) schedule();
  });
  const offLive = useLive.subscribe((s, prev) => {
    if (s.liveNotes !== prev.liveNotes || s.deviceParams !== prev.deviceParams || s.compareStraight !== prev.compareStraight || s.followBpm !== prev.followBpm) schedule();
    else if (s.step !== prev.step || s.playing !== prev.playing) post();
  });
  // Held notes grow, old ones fade, and a note's own feedback times out.
  const tick = window.setInterval(() => {
    prune();
    const { liveNotes } = useLive.getState();
    const { note, edit } = useLoopMetrics.getState();
    if (liveNotes.length || note || edit) schedule();
  }, 250);
  const bye = () => channel?.postMessage({ type: 'bye' } satisfies StudioMessage);
  window.addEventListener('pagehide', bye);
  compute();
  post();
  return () => {
    window.removeEventListener('pagehide', bye);
    offProject();
    offLive();
    window.clearInterval(tick);
    cancelAnimationFrame(queued);
    channel?.postMessage({ type: 'bye' } satisfies StudioMessage);
    channel?.close();
  };
}

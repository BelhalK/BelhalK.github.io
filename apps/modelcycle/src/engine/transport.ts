import { CHOPS_LANE, DEVICE_TRACKS, FM_LANE, isShownControl, MATCH_LANE, PATTERN_COUNT } from '@/lib/cycles';
import { countInLoops, trackSetup } from '@/lib/send';
import { STARTER_SOUNDS } from '@/lib/sounds';
import { kitVoice } from '@/lib/kits';
import { feelLane, GROOVES, grooveFeel } from '@/lib/grooves';
import { type Pattern, stepDuration, stepOffset } from '@/lib/pattern';
import { pulse, useLive } from '@/store/live';
import { isWired, useProject } from '@/store/project';
import { baseType, type PartType } from '@/flow/defaults';
import { audio, type MasterCapture } from './audio';
import { midi } from './midi';

const LOOKAHEAD_MS = 120;
const TICK_MS = 25;
const PPQN = 24;
// The Cycles answers a Start from the app with its own Stop and Start within a few ms.
const ECHO_MS = 250;
// The FM-1 key that plays slice 1 when its keys play chops: C2, MIDI note 48.
const FM_KEY_BASE = 48;
// An export keeps recording this long after its last loop, so the last hits ring out.
export const EXPORT_TAIL_MS = 2000;

export type ExportProgress = { loop: number; loops: number; tail: boolean };
export type ExportedAudio = { left: Float32Array; right: Float32Array; sampleRate: number; tailSamples: number };

// Runs in a worker so timing survives a backgrounded tab.
const timer = new Worker(
  URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${TICK_MS})`], { type: 'text/javascript' })),
);

class Transport {
  private nextStepTime = 0;
  private nextClockTime = 0;
  private stepIndex = 0;
  private followTicks = -1;
  private clockTimes: number[] = [];
  private visuals: number[] = [];
  private headTime = 0;
  private appStartedAt = -Infinity;
  private headIndex = 0;
  /** The one pass being recorded into the Cycles, fixed when it starts so edits cannot reach it. */
  private sendRun: { pattern: Pattern; bpm: number; countIn: number; startsAt: number; endsAt: number } | null = null;
  /** A recording of the pattern played a set number of times from step 1, for Export. */
  private exportRun: {
    steps: number; loops: number; startsAt: number; endsAt: number; capture: MasterCapture; shown: string;
    onProgress: (p: ExportProgress) => void; resolve: (a: ExportedAudio) => void; reject: (e: Error) => void;
  } | null = null;

  constructor() {
    timer.onmessage = () => this.tick();
    midi.handlers = {
      onClock: (t) => this.onExternalClock(t),
      onStart: () => this.onExternalStart(),
      onContinue: () => this.onExternalContinue(),
      onStop: () => this.onExternalStop(),
      onNote: (channel, note, velocity) => this.onExternalNote(channel, note, velocity),
      onFmNote: (note, velocity, time) => {
        this.onFmKey(note, velocity);
        this.recordLiveNote(note, velocity, time);
      },
      onFmNoteOff: (note, time) => this.endLiveNote(note, time),
      onProgram: (program) => {
        if (program < PATTERN_COUNT) useLive.getState().set({ devicePattern: program });
      },
      onCC: (channel, cc, value) => {
        const { deviceParams, set } = useLive.getState();
        set({
          deviceParams: { ...deviceParams, [channel]: { ...deviceParams[channel], [cc]: value } },
          ...(isShownControl(channel, cc) ? { touched: { track: channel, cc } } : {}),
        });
      },
    };
  }

  /** Play pressed in the app. */
  toggle() {
    const { playing } = useLive.getState();
    if (playing) this.stop();
    else this.play();
  }

  play() {
    audio.boot();
    this.readyParts();
    this.begin();
  }

  private readyParts() {
    const { lanes } = useProject.getState().pattern();
    if (lanes[CHOPS_LANE].some(Boolean)) ensurePart('chopper');
    if (lanes[FM_LANE].some(Boolean)) ensurePart('fm1');
    if (lanes.slice(MATCH_LANE).some((l) => l.some(Boolean))) ensurePart('preset');
  }

  /**
   * Plays the current pattern from step 1 the given number of times, recording the main
   * output, then stops. Stop cancels it. It runs in real time so the Cycles is heard too.
   */
  async exportLoops(loops: number, onProgress: (p: ExportProgress) => void) {
    if (this.exportRun || this.sendRun) throw new Error('Busy');
    if (useLive.getState().playing) this.stop();
    audio.boot();
    this.readyParts();
    const capture = await audio.captureMaster();
    const { length } = useProject.getState().pattern();
    const stepMs = stepDuration(useProject.getState().bpm) * 1000;
    return new Promise<ExportedAudio>((resolve, reject) => {
      const startsAt = this.begin();
      const steps = loops * length;
      this.exportRun = { steps, loops, startsAt, endsAt: startsAt + steps * stepMs, capture, shown: '', onProgress, resolve, reject };
      this.tickExport(performance.now());
    });
  }

  private tickExport(now: number) {
    const run = this.exportRun!;
    if (now >= run.endsAt + EXPORT_TAIL_MS) {
      this.exportRun = null;
      const from = audio.ctxTime(run.startsAt);
      const to = from + (run.endsAt - run.startsAt + EXPORT_TAIL_MS) / 1000;
      const result = run.capture.finish(from, to);
      this.stop();
      run.resolve({ ...result, tailSamples: Math.round((EXPORT_TAIL_MS / 1000) * result.sampleRate) });
      return;
    }
    const loopMs = (run.endsAt - run.startsAt) / run.loops;
    const progress = { loop: Math.min(run.loops, Math.max(1, Math.floor((now - run.startsAt) / loopMs) + 1)), loops: run.loops, tail: now >= run.endsAt };
    const shown = JSON.stringify(progress);
    if (shown !== run.shown) {
      run.shown = shown;
      run.onProgress(progress);
    }
  }

  private begin() {
    this.appStartedAt = performance.now();
    midi.start();
    const now = performance.now() + 60;
    this.stepIndex = 0;
    this.nextStepTime = now;
    this.nextClockTime = now;
    this.visuals = [];
    this.headTime = now;
    this.headIndex = 0;
    useLive.getState().set({ playing: true, clockSource: 'app', step: 0, bar: 1, beat: 1 });
    return now;
  }

  /** Opens the send panel, and moves the Cycles to the pattern being sent so it can be checked first. */
  openSend() {
    const { playing, midi: status, set } = useLive.getState();
    if (playing || status !== 'connected') return;
    midi.programChange(0, useProject.getState().current);
    set({ send: { phase: 'setup' } });
  }

  /** Plays a silent count-in, then the pattern once, then stops. */
  startSend() {
    const project = useProject.getState();
    const live = useLive.getState();
    if (live.playing || live.midi !== 'connected') return;
    const pattern = structuredClone(project.pattern());
    const sounds = [...STARTER_SOUNDS, ...project.mySounds];
    // Sent before the Cycles is armed, so these set its sound and are not recorded as locks.
    for (let track = 0; track < DEVICE_TRACKS; track++) {
      if (!pattern.lanes[track].some(Boolean)) continue;
      const sound = sounds.find((s) => s.id === project.trackSound[track]);
      for (const [cc, value] of trackSetup(sound, live.deviceParams[track])) midi.cc(track, cc, value);
    }
    live.set({ incoming: [] });
    const stepMs = stepDuration(project.bpm) * 1000;
    const countIn = countInLoops(project.bpm, pattern.length) * pattern.length;
    this.sendRun = { pattern, bpm: project.bpm, countIn, startsAt: 0, endsAt: 0 };
    const now = this.begin();
    this.sendRun.startsAt = now + countIn * stepMs;
    this.sendRun.endsAt = this.sendRun.startsAt + pattern.length * stepMs;
    live.set({ send: { phase: 'count-in', seconds: Math.ceil((countIn * stepMs) / 1000) } });
  }

  /** Closes the panel and lets the app play along with the Cycles again. */
  endSend() {
    useLive.getState().set({ send: { phase: 'idle' }, incoming: [] });
  }

  private tickSend(now: number) {
    const run = this.sendRun!;
    const live = useLive.getState();
    if (live.midi !== 'connected') {
      this.stop();
      return;
    }
    if (now >= run.endsAt) {
      this.sendRun = null;
      this.stop();
      live.set({ send: { phase: 'check' }, incoming: [] });
    } else if (now >= run.startsAt) {
      if (live.send.phase !== 'recording') live.set({ send: { phase: 'recording' } });
    } else {
      const seconds = Math.ceil((run.startsAt - now) / 1000);
      if (live.send.phase !== 'count-in' || live.send.seconds !== seconds) live.set({ send: { phase: 'count-in', seconds } });
    }
  }

  /** Sends only T1 to T6, every step that is not muted, and only during the pass. */
  private scheduleSendStep(index: number, gridTime: number, stepMs: number) {
    const run = this.sendRun!;
    const project = useProject.getState();
    this.visuals.push(gridTime, index);
    const pos = index - run.countIn;
    if (pos < 0 || pos >= run.pattern.length) return;
    const grooved = isWired(project.edges, 'groove', 'sequencer');
    const swing = grooved ? project.swing : 50;
    const groove = grooved ? GROOVES.find((g) => g.id === project.grooveId) : undefined;
    for (let lane = 0; lane < DEVICE_TRACKS; lane++) {
      const written = run.pattern.lanes[lane][pos];
      if (!written || run.pattern.muted[lane]) continue;
      const step = groove ? { ...written, ...grooveFeel(groove, feelLane(lane), pos, written.vel, written.micro) } : written;
      const at = Math.max(performance.now(), gridTime + stepOffset(pos, stepMs / 1000, swing, step.micro) * 1000);
      midi.note(lane, step.note, step.vel, at, stepMs * 0.9);
      this.pulseAt(at, 'cycles', lane);
    }
  }

  stop() {
    midi.stop();
    this.halt();
  }

  private halt() {
    if (this.exportRun) {
      const run = this.exportRun;
      this.exportRun = null;
      run.capture.cancel();
      run.reject(new Error('Stopped'));
    }
    if (this.sendRun) {
      this.sendRun = null;
      useLive.getState().set({ send: { phase: 'stopped' } });
    }
    midi.panic();
    audio.stopChops();
    useLive.getState().set({ playing: false, clockSource: 'app', step: 0, bar: 1, beat: 1 });
  }

  private tick() {
    const live = useLive.getState();
    if (!live.playing) return;
    const now = performance.now();
    this.flushVisuals(now);
    const project = useProject.getState();
    if (live.clockSource !== 'app') return;
    if (this.sendRun) {
      this.tickSend(now);
      if (!useLive.getState().playing) return;
    }
    if (this.exportRun) {
      this.tickExport(now);
      if (!useLive.getState().playing) return;
    }

    const horizon = now + LOOKAHEAD_MS;
    const bpm = this.sendRun?.bpm ?? project.bpm;
    const stepMs = stepDuration(bpm) * 1000;
    // A step can land up to one step early through micro timing, so it is
    // scheduled one step ahead of its grid position.
    while (this.nextStepTime - stepMs < horizon) {
      // An export plays its loops and no more, then lets the tail ring out.
      if (this.exportRun && this.stepIndex >= this.exportRun.steps) break;
      this.scheduleStep(this.stepIndex, this.nextStepTime, stepMs);
      this.nextStepTime += stepMs;
      this.stepIndex++;
    }
    const clockMs = (60000 / bpm) / PPQN;
    while (this.nextClockTime < horizon) {
      midi.clock(this.nextClockTime);
      this.nextClockTime += clockMs;
    }
  }

  private scheduleStep(index: number, gridTime: number, stepMs: number) {
    if (this.sendRun) return this.scheduleSendStep(index, gridTime, stepMs);
    // While checking a recording, the Cycles must be heard alone.
    if (useLive.getState().send.phase === 'check') {
      this.visuals.push(gridTime, index);
      return;
    }
    const project = useProject.getState();
    const live = useLive.getState();
    const pattern = project.pattern();
    const pos = index % pattern.length;
    const grooved = !live.compareStraight && isWired(project.edges, 'groove', 'sequencer');
    const swing = grooved ? project.swing : 50;
    const groove = grooved ? GROOVES.find((g) => g.id === project.grooveId) : undefined;
    const toDevice = isWired(project.edges, 'sequencer', 'cycles');
    const toChops = isWired(project.edges, 'sequencer', 'chopper');
    const toFm = isWired(project.edges, 'sequencer', 'fm1');
    const toMatch = isWired(project.edges, 'sequencer', 'preset');
    this.visuals.push(gridTime, index);

    pattern.lanes.forEach((lane, laneIndex) => {
      const written = lane[pos];
      if (!written || pattern.muted[laneIndex]) return;
      if (written.chance < 100 && Math.random() * 100 >= written.chance) return;
      // A groove changes how the step plays, never the step.
      const step = groove ? { ...written, ...grooveFeel(groove, feelLane(laneIndex, project.matchRows[laneIndex - MATCH_LANE]?.soundId), pos, written.vel, written.micro) } : written;
      const at = Math.max(performance.now(), gridTime + stepOffset(pos, stepMs / 1000, swing, step.micro) * 1000);
      if (laneIndex < DEVICE_TRACKS && toDevice) {
        if (live.midi === 'connected') midi.note(laneIndex, step.note, step.vel, at, stepMs * 0.9);
        else audio.playKit(laneIndex, step.note, step.vel, at);
        this.pulseAt(at, 'cycles', laneIndex);
      } else if (laneIndex === CHOPS_LANE && toChops) {
        audio.playSlice(step.slice ?? 0, at, step.vel / 127);
        this.pulseAt(at, 'chopper', laneIndex);
      } else if (laneIndex === FM_LANE && toFm) {
        if (live.fmMidi) midi.fmNote(project.fmChannel, step.note, step.vel, at, stepMs * 0.9);
        else audio.playFm(step.note, step.vel, at, 0.4);
        this.pulseAt(at, 'fm1', laneIndex);
      } else if (laneIndex >= MATCH_LANE && toMatch) {
        const row = project.matchRows[laneIndex - MATCH_LANE];
        if (!row) return;
        audio.playMatch(row.id, at, step.vel / 127, step.note);
        this.pulseAt(at, 'preset', laneIndex);
      }
    });
  }

  private pulseAt(time: number, target: string, lane: number) {
    setTimeout(() => {
      pulse(`sequencer>${target}`);
      flashLane(lane);
    }, Math.max(0, time - performance.now()));
  }

  private flushVisuals(now: number) {
    while (this.visuals.length && this.visuals[0] <= now) {
      this.headTime = this.visuals.shift()!;
      this.headIndex = this.visuals.shift()!;
      this.publishPosition(this.headIndex);
    }
  }

  /**
   * The playhead between steps, for drawing every frame. It reads the scheduled
   * step times, not the moment a timer tick got round to publishing the step.
   */
  playheadPosition(now = performance.now()) {
    let time = this.headTime;
    let index = this.headIndex;
    for (let i = 0; i < this.visuals.length && this.visuals[i] <= now; i += 2) {
      time = this.visuals[i];
      index = this.visuals[i + 1];
    }
    const project = useProject.getState();
    const stepMs = stepDuration(useLive.getState().followBpm ?? project.bpm) * 1000;
    return (index % project.pattern().length) + Math.min(1, Math.max(0, (now - time) / stepMs));
  }

  private publishPosition(index: number) {
    const { length } = useProject.getState().pattern();
    const live = useLive.getState();
    // A trig the Cycles has stopped playing fades from the grid after two loops.
    if (index % length === 0) {
      const horizon = performance.now() - (stepDuration(live.followBpm ?? useProject.getState().bpm) * 1000 * length * 2 + 200);
      const kept = live.incoming.filter((h) => h.at > horizon);
      if (kept.length !== live.incoming.length) live.set({ incoming: kept });
    }
    live.set({
      step: index % length,
      bar: Math.floor(index / 16) + 1,
      beat: Math.floor((index % 16) / 4) + 1,
    });
  }

  // Pressing play on the Cycles runs the whole app from its clock.

  private isEcho() {
    return performance.now() - this.appStartedAt < ECHO_MS;
  }

  private onExternalStart() {
    if (this.isEcho()) return;
    if (useLive.getState().clockSource === 'app' && useLive.getState().playing) return;
    audio.resume();
    this.headTime = performance.now();
    this.headIndex = 0;
    this.followTicks = -1;
    this.visuals = [];
    useLive.getState().set({ playing: true, clockSource: 'device', step: 0, bar: 1, beat: 1, incoming: [] });
  }
  private onExternalContinue() {
    if (useLive.getState().playing) return;
    useLive.getState().set({ playing: true, clockSource: 'device' });
  }
  private onExternalStop() {
    if (this.isEcho()) return;
    if (useLive.getState().clockSource === 'device' || useLive.getState().playing) this.halt();
  }

  private onExternalClock(time: number) {
    this.clockTimes.push(time);
    if (this.clockTimes.length > PPQN * 2) this.clockTimes.shift();
    if (this.clockTimes.length > PPQN) {
      const span = this.clockTimes[this.clockTimes.length - 1] - this.clockTimes[0];
      const bpm = (60000 * (this.clockTimes.length - 1)) / span / PPQN;
      const current = useLive.getState().followBpm;
      if (current === null || Math.abs(current - bpm) >= 0.1) useLive.getState().set({ followBpm: Math.round(bpm * 10) / 10 });
    }
    const live = useLive.getState();
    if (live.clockSource !== 'device' || !live.playing) return;
    this.followTicks++;
    if (this.followTicks % 6 !== 0) return;
    const stepMs = stepDuration(live.followBpm ?? useProject.getState().bpm) * 1000;
    this.scheduleStep(this.followTicks / 6, performance.now(), stepMs);
  }

  /** A note from the Cycles' own sequencer: remembered on its step so the grid mirrors it. */
  private onExternalNote(channel: number, note: number, velocity: number) {
    if (channel >= DEVICE_TRACKS || velocity === 0) return;
    const live = useLive.getState();
    pulse('cycles>sequencer');
    flashLane(channel);
    if (!live.playing || this.sendRun) return;
    const step = live.clockSource === 'device' ? Math.round(this.followTicks / 6) % useProject.getState().pattern().length : live.step;
    const others = live.incoming.filter((h) => !(h.lane === channel && h.step === step));
    live.set({ incoming: [...others, { step, lane: channel, at: performance.now(), note, vel: velocity }] });
  }

  /**
   * With FM-1 keys set to play chops, C2 (note 48) plays slice 1 and each key up the next.
   * The count wraps, so every key plays a slice whatever octave the FM-1 is on.
   */
  private onFmKey(note: number, velocity: number) {
    if (!useProject.getState().fmKeysChops) return;
    const count = useProject.getState().slices.length;
    if (!count || !audio.chopBuffer) return;
    const slice = (((note - FM_KEY_BASE) % count) + count) % count;
    useLive.getState().set({ selectedSlice: slice });
    audio.playSlice(slice, performance.now(), velocity / 127);
  }

  /**
   * An FM-1 key over the running loop, placed on its nearest step for the loop metrics, with
   * how early or late it was against the grid and swing. Captured steps are snapped, so only
   * here can the timing be measured.
   */
  recordLiveNote(note: number, vel: number, time = performance.now()) {
    const live = useLive.getState();
    const project = useProject.getState();
    let step: number | null = null;
    let timingMs: number | null = null;
    if (live.playing) {
      const length = project.pattern().length;
      const stepMs = stepDuration(live.followBpm ?? project.bpm) * 1000;
      const swing = live.compareStraight || !isWired(project.edges, 'groove', 'sequencer') ? 50 : project.swing;
      const pos = this.playheadPosition(time);
      let best = Infinity;
      for (const s of [Math.floor(pos) - 1, Math.floor(pos), Math.floor(pos) + 1]) {
        const expected = s + stepOffset(((s % length) + length) % length, 1, swing, 0);
        if (Math.abs(pos - expected) < Math.abs(best)) {
          best = pos - expected;
          step = ((s % length) + length) % length;
        }
      }
      timingMs = best * stepMs;
    }
    const keep = live.liveNotes.slice(-63);
    live.set({ liveNotes: [...keep, { note, vel, step, steps: 1, timingMs, at: time, offAt: null }] });
  }

  private endLiveNote(note: number, time: number) {
    const live = useLive.getState();
    const i = live.liveNotes.findLastIndex((n) => n.note === note && n.offAt === null);
    if (i < 0) return;
    const project = useProject.getState();
    const stepMs = stepDuration(live.followBpm ?? project.bpm) * 1000;
    const notes = [...live.liveNotes];
    notes[i] = { ...notes[i], offAt: time, steps: Math.max(1, Math.round((time - notes[i].at) / stepMs)) };
    live.set({ liveNotes: notes });
  }

  /** Lets the kit be heard after a Sounds control moves. The Cycles and a running pattern already sound by themselves. */
  previewKit(track: number) {
    const { midi: status, playing } = useLive.getState();
    if (status !== 'connected' && !playing) this.trigger(track);
  }

  triggerFm(note = 60, velocity = 110) {
    if (useLive.getState().fmMidi) midi.fmNote(useProject.getState().fmChannel, note, velocity, performance.now(), 400);
    else {
      audio.boot();
      ensurePart('fm1');
      audio.playFm(note, velocity, performance.now(), 0.4);
    }
    pulse('sequencer>fm1');
    flashLane(FM_LANE);
  }

  /** Audition one track on the device, regardless of the sequencer. */
  triggerMatch(lane: number) {
    const row = useProject.getState().matchRows[lane - MATCH_LANE];
    if (!row) return;
    audio.boot();
    ensurePart('preset');
    audio.playMatch(row.id, performance.now(), 110 / 127);
    pulse('sequencer>preset');
    flashLane(lane);
  }

  trigger(track: number, note = 60, velocity = 110) {
    if (useLive.getState().midi === 'connected') {
      midi.note(track, note, velocity, performance.now(), 160);
    } else {
      audio.boot();
      // The bass voice sounds at note 36 when auditioned, not at its default middle C.
      const bass = kitVoice(track, useLive.getState().deviceParams[track]) === 4;
      audio.playKit(track, bass ? 36 : note, velocity, performance.now());
    }
    pulse('sequencer>cycles');
    flashLane(track);
  }
}

/** A lane with notes needs its part on the canvas, or its cables to the speakers do not exist. */
function ensurePart(type: PartType) {
  const { nodes, addPart } = useProject.getState();
  if (!nodes.some((n) => baseType(n.id) === type)) addPart(type, { x: 0, y: 0 });
}

function flashLane(lane: number) {
  const { laneFlash, set } = useLive.getState();
  set({ laneFlash: laneFlash.map((v, i) => (i === lane ? v + 1 : v)) });
}

export const transport = new Transport();

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Edge, Node } from '@xyflow/react';
import { CC, DEVICE_TRACKS, LANES, type Machine, MACHINES, MATCH_LANE, MATCH_ROWS, PATTERN_COUNT, type SoundParam } from '@/lib/cycles';
import { type Groove, groovePattern } from '@/lib/grooves';
import { emptyLane, emptyPattern, newStep, type Pattern, shiftLane, type Step } from '@/lib/pattern';
import { DEFAULT_KIT } from '@/lib/kits';
import type { SongKey } from '@/lib/loopMetrics';
import type { Sound } from '@/lib/sounds';
import { midi } from '@/engine/midi';
import { useLive } from '@/store/live';
import { baseType, DEFAULT_EDGES, ALL_EDGES, ALL_NODES, DEFAULT_NODES, EXTRAS_HEIGHT, GAUGES_HEIGHT, type PartType, sequencerWidth } from '@/flow/defaults';

/**
 * soundId is the catalog sound on the row, when it came from the Sound browser. level is the
 * row's own volume, 0 to 1 (1 when unset); matchLevel sits over all of them.
 */
export type MatchRow = { id: string; name: string; soundId?: string; level?: number };

/** What Save keeps with a pattern slot besides its steps: tempo, groove and the sounds on T1 to T6. */
export type SavedProject = {
  bpm: number;
  swing: number;
  kitId: string;
  trackSound: (string | null)[];
  /** The last value sent or heard for each control, by track then CC. */
  sounds: Record<number, Record<number, number>>;
  savedAt: number;
};

type Project = {
  bpm: number;
  swing: number;
  sendProgramChange: boolean;
  masterGain: number;
  monitorGain: number;
  chopLevel: number;
  fmLevel: number;
  matchLevel: number;
  matchRows: (MatchRow | null)[];
  kitId: string;
  patterns: (Pattern | null)[];
  current: number;
  page: number;
  /** Steps the Sequencer shows side by side; dragging its corner sets it. */
  seqSpan: number;
  grooveId: string | null;
  mySounds: Sound[];
  trackSound: (string | null)[];
  /** A catalog sound T1 to T6 play instead of the laptop kit's, while no Cycles is connected. */
  trackSample: (string | null)[];
  slices: number[];
  chopSteps: number;
  fmChannel: number;
  fmPreset: number | undefined;
  fmMidiPort: string | null;
  fmAudioInput: string | null;
  /** Which input channel carries the FM-1, counted from 0; null takes them all. */
  fmAudioChannel: number | null;
  /** Studio setup: the output the app plays through, and where the Recorder records from, by device label. */
  outputLabel: string | null;
  micInput: string | null;
  micChannel: number | null;
  /** FM-1 keys play the Chopper's slices instead of being only a synth. */
  fmKeysChops: boolean;
  /** The key the loop metrics grade against; null lets the notes choose one. */
  songKey: SongKey;
  nodes: Node[];
  edges: Edge[];
  /** One saved project per pattern slot, null until Save is pressed there. */
  saved: (SavedProject | null)[];

  pattern: () => Pattern;
  setTop: (patch: Partial<Project>) => void;
  toggleStep: (lane: number, step: number, over?: Partial<Step>) => void;
  updateStep: (lane: number, step: number, patch: Partial<Step>) => void;
  shift: (lane: number | 'all', by: number) => void;
  moveStep: (lane: number, from: number, to: number) => void;
  setLength: (length: number) => void;
  /** Widens or narrows the Sequencer, moving the parts on its right by as much. */
  setSeqSpan: (span: number) => void;
  toggleMute: (lane: number) => void;
  clearLane: (lane: number) => void;
  clearAll: () => void;
  captureSteps: (hits: { lane: number; step: number; note: number; vel: number }[]) => void;
  selectPattern: (index: number) => void;
  copyPatternTo: (index: number) => void;
  /**
   * Where a groove or a generated pattern goes: this slot when it has no steps, else the next
   * empty one, so a loop is never written over. Null when every slot has steps.
   */
  freeSlot: () => number | null;
  /** Plays the loop with a groove's feel and swing, or straight from the steps with null. Steps stay as written. */
  applyGroove: (groove: Groove | null) => void;
  /** Writes a groove's template into freeSlot() and moves there. Returns that slot, or null when none is free. */
  loadGroove: (groove: Groove) => number | null;
  sendParam: (track: number, key: SoundParam, value: number) => void;
  sendMachine: (track: number, machine: Machine) => void;
  applySound: (track: number, sound: Sound) => void;
  saveSound: (track: number, name: string, machine: Machine, params: Sound['params']) => Sound;
  deleteSound: (id: string) => void;
  /** Gives a found sound its own Sequencer row. Returns the row's lane, or null when all are taken. */
  addMatchRow: (row: MatchRow) => number | null;
  removeMatchRow: (lane: number) => void;
  /** Gives an extra row a new sound, keeping its steps. */
  renameMatchRow: (lane: number, row: MatchRow) => void;
  setTrackSample: (track: number, soundId: string | null) => void;
  setLayout: (nodes: Node[], edges: Edge[]) => void;
  resetLayout: () => void;
  addPart: (type: PartType, position: { x: number; y: number }) => string;
  removePart: (id: string) => void;
  /** Keeps the current tempo and sounds with the current slot. */
  saveProject: () => void;
  /** Moves to a slot, bringing back what was saved there; an empty slot starts a new project from the current sounds. */
  openSlot: (index: number) => void;
};

/** The parts of the session Save keeps, read now. */
export const currentSetup = (): Omit<SavedProject, 'savedAt'> => {
  const { bpm, swing, kitId, trackSound } = useProject.getState();
  const params = useLive.getState().deviceParams;
  const sounds: SavedProject['sounds'] = {};
  for (let t = 0; t < DEVICE_TRACKS; t++) if (params[t] && Object.keys(params[t]).length) sounds[t] = { ...params[t] };
  return { bpm, swing, kitId, trackSound: [...trackSound], sounds };
};

/** Whether the session still matches what was saved in this slot. */
export const matchesSaved = (saved: SavedProject | null) => {
  if (!saved) return false;
  const kept: Partial<SavedProject> = { ...saved };
  delete kept.savedAt;
  // Sorted keys, so the order controls were moved in does not count as a change.
  const stable = (v: unknown) => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
  return stable(kept) === stable(currentSetup());
};

const rememberParam = (track: number, cc: number, value: number) => {
  const { deviceParams, set } = useLive.getState();
  set({ deviceParams: { ...deviceParams, [track]: { ...deviceParams[track], [cc]: value } } });
};

/** Parts below the Sequencer move with it, since a new row makes it taller. */
const ROW_HEIGHT = 32;
const makeRoom = (nodes: Node[], by: number, span = 16) => {
  const sequencer = nodes.find((n) => n.id === 'sequencer');
  if (!sequencer) return nodes;
  const width = sequencerWidth(span);
  return nodes.map((n) => (
    n.position.y > sequencer.position.y && n.position.x >= sequencer.position.x && n.position.x < sequencer.position.x + width
      ? { ...n, position: { ...n.position, y: n.position.y + by } }
      : n
  ));
};

/** A Sample to Preset part added before it could play needs its cables. */
const withPresetEdges = (nodes: Node[], edges: Edge[]) => {
  const ids = new Set(nodes.map((n) => n.id));
  const known = new Set(edges.map((e) => e.id));
  const missing = ALL_EDGES.filter((e) => (e.source === 'preset' || e.target === 'preset') && ids.has(e.source) && ids.has(e.target) && !known.has(e.id));
  return missing.length ? [...edges, ...missing] : edges;
};

// Shared so selectors get a stable reference for an unwritten slot.
const EMPTY_PATTERN = emptyPattern();

const emptyPatterns = () => Array.from({ length: PATTERN_COUNT }, () => null as Pattern | null);

/** Layout and lane changes from before version 8. */
function migrateLayout(state: Project, version: number): Project {
  if (version >= 7) return state;
  // Version 7 puts the LLM on the canvas, wired to the Sequencer, and keeps the rest of the layout.
  if (version === 6) {
    if (state.nodes.some((n) => baseType(n.id) === 'llm')) return state as Project;
    const wired = state.nodes.some((n) => n.id === 'sequencer');
    return {
      ...state,
      nodes: [...state.nodes, ALL_NODES.find((n) => n.id === 'llm')!],
      edges: wired ? [...state.edges, ALL_EDGES.find((e) => e.source === 'llm')!] : state.edges,
    } as Project;
  }
  // Version 2 added the FM-1: one more lane on every pattern.
  const patterns = version >= 2 ? state.patterns : state.patterns.map((p) =>
    p && { ...p, lanes: [...p.lanes, emptyLane()], muted: [...p.muted, false] },
  );
  // Version 6 starts everyone on the smaller default canvas.
  return { ...state, patterns, nodes: DEFAULT_NODES, edges: DEFAULT_EDGES } as Project;
}

export const useProject = create<Project>()(
  persist(
    (set, get) => {
      const editPattern = (fn: (p: Pattern) => Pattern) =>
        set((s) => {
          const patterns = [...s.patterns];
          patterns[s.current] = fn(patterns[s.current] ?? emptyPattern());
          return { patterns };
        });
      const editLane = (lane: number, fn: (l: Pattern['lanes'][number]) => Pattern['lanes'][number]) =>
        editPattern((p) => ({ ...p, lanes: p.lanes.map((l, i) => (i === lane ? fn(l) : l)) }));

      return {
        bpm: 124,
        swing: 54,
        songKey: null,
        sendProgramChange: false,
        masterGain: 0.8,
        monitorGain: 1,
        chopLevel: 1,
        fmLevel: 1,
        matchLevel: 0.8,
        matchRows: Array.from({ length: MATCH_ROWS }, () => null),
        kitId: DEFAULT_KIT,
        patterns: emptyPatterns(),
        current: 0,
        page: 0,
        seqSpan: 16,
        grooveId: null,
        mySounds: [],
        trackSound: [null, null, null, null, null, null],
        trackSample: [null, null, null, null, null, null],
        slices: [],
        chopSteps: 16,
        fmChannel: 0,
        fmPreset: undefined,
        fmMidiPort: null,
        fmAudioInput: null,
        fmAudioChannel: null,
        outputLabel: null,
        micInput: null,
        micChannel: null,
        fmKeysChops: false,
        nodes: DEFAULT_NODES,
        edges: DEFAULT_EDGES,
        saved: emptyPatterns().map(() => null),

        pattern: () => get().patterns[get().current] ?? EMPTY_PATTERN,
        setTop: (patch) => set(patch),

        toggleStep: (lane, step, over) =>
          editLane(lane, (l) => {
            const next = [...l];
            next[step] = next[step] ? null : newStep(over);
            return next;
          }),
        updateStep: (lane, step, patch) =>
          editLane(lane, (l) => {
            const next = [...l];
            if (next[step]) next[step] = { ...next[step]!, ...patch };
            return next;
          }),
        shift: (lane, by) =>
          editPattern((p) => ({
            ...p,
            lanes: p.lanes.map((l, i) => (lane === 'all' || lane === i ? shiftLane(l, by, p.length) : l)),
          })),
        moveStep: (lane, from, to) =>
          editLane(lane, (l) => {
            const next = [...l];
            [next[from], next[to]] = [next[to], next[from]];
            return next;
          }),
        setLength: (length) => {
          editPattern((p) => ({ ...p, length }));
          set({ page: 0 });
        },
        setSeqSpan: (span) => {
          const { seqSpan, nodes } = get();
          if (span === seqSpan) return;
          const sequencer = nodes.find((n) => n.id === 'sequencer');
          const edge = sequencer ? sequencer.position.x + sequencerWidth(seqSpan) : Infinity;
          const by = sequencerWidth(span) - sequencerWidth(seqSpan);
          set({
            seqSpan: span,
            nodes: nodes.map((n) => (n.position.x >= edge ? { ...n, position: { ...n.position, x: n.position.x + by } } : n)),
          });
        },
        toggleMute: (lane) => {
          editPattern((p) => ({ ...p, muted: p.muted.map((m, i) => (i === lane ? !m : m)) }));
          if (lane < 6) midi.cc(lane, CC.mute, get().pattern().muted[lane] ? 127 : 0);
        },
        clearLane: (lane) => editLane(lane, (l) => l.map(() => null)),
        clearAll: () => editPattern((p) => ({ ...p, lanes: p.lanes.map((l) => l.map(() => null)) })),
        // Replaces the six device tracks with what was heard; Chops and FM-1 are the app's own.
        captureSteps: (hits) =>
          editPattern((p) => ({
            ...p,
            lanes: p.lanes.map((l, lane) => {
              if (lane >= DEVICE_TRACKS) return l;
              const next = l.map(() => null as Step | null);
              for (const h of hits) if (h.lane === lane && h.step < next.length) next[h.step] = newStep({ note: h.note, vel: h.vel });
              return next;
            }),
          })),
        selectPattern: (index) => {
          set({ current: index, page: 0 });
          if (get().sendProgramChange) midi.programChange(0, index);
        },
        copyPatternTo: (index) =>
          set((s) => {
            const patterns = [...s.patterns];
            patterns[index] = structuredClone(s.patterns[s.current] ?? emptyPattern());
            return { patterns };
          }),
        freeSlot: () => {
          const { patterns, current } = get();
          const empty = (i: number) => !patterns[i]?.lanes.some((l) => l.some(Boolean));
          for (let k = 0; k < PATTERN_COUNT; k++) {
            const i = (current + k) % PATTERN_COUNT;
            if (empty(i)) return i;
          }
          return null;
        },
        applyGroove: (groove) => set(groove ? { grooveId: groove.id, swing: groove.swing } : { grooveId: null }),
        loadGroove: (groove) => {
          const slot = get().freeSlot();
          if (slot === null) return null;
          set((s) => ({ patterns: s.patterns.map((p, i) => (i === slot ? groovePattern(groove) : p)) }));
          if (slot !== get().current) get().selectPattern(slot);
          set({ grooveId: groove.id, swing: groove.swing, bpm: groove.bpm, page: 0 });
          return slot;
        },
        sendParam: (track, key, value) => {
          midi.cc(track, CC[key], value);
          rememberParam(track, CC[key], value);
        },
        sendMachine: (track, machine) => {
          midi.cc(track, CC.machine, MACHINES.indexOf(machine));
          rememberParam(track, CC.machine, MACHINES.indexOf(machine));
        },
        applySound: (track, sound) => {
          get().sendMachine(track, sound.machine);
          for (const [key, value] of Object.entries(sound.params)) {
            get().sendParam(track, key as SoundParam, value!);
          }
          set((s) => ({ trackSound: s.trackSound.map((v, i) => (i === track ? sound.id : v)) }));
        },
        saveSound: (track, name, machine, params) => {
          const sound: Sound = { id: crypto.randomUUID(), name, machine, params, mine: true };
          set((s) => ({
            mySounds: [...s.mySounds, sound],
            trackSound: s.trackSound.map((v, i) => (i === track ? sound.id : v)),
          }));
          return sound;
        },
        deleteSound: (id) => set((s) => ({ mySounds: s.mySounds.filter((x) => x.id !== id) })),
        addMatchRow: (row) => {
          const { matchRows, nodes, edges, addPart } = get();
          const free = matchRows.indexOf(null);
          if (free < 0) return null;
          const first = !nodes.some((n) => baseType(n.id) === 'preset');
          if (first) addPart('preset', { x: 0, y: 0 });
          const current = first ? get() : { nodes, edges };
          set({
            matchRows: matchRows.map((r, i) => (i === free ? row : r)),
            nodes: makeRoom(current.nodes, ROW_HEIGHT, get().seqSpan),
            edges: withPresetEdges(current.nodes, current.edges),
          });
          return MATCH_LANE + free;
        },
        removeMatchRow: (lane) => set((s) => ({
          matchRows: s.matchRows.map((r, i) => (MATCH_LANE + i === lane ? null : r)),
          // The next sound to take this row must not inherit these steps, on any pattern.
          patterns: s.patterns.map((p) => p && {
            ...p,
            lanes: p.lanes.map((l, i) => (i === lane ? emptyLane() : l)),
            muted: p.muted.map((m, i) => (i === lane ? false : m)),
          }),
          nodes: makeRoom(s.nodes, -ROW_HEIGHT, s.seqSpan),
        })),
        renameMatchRow: (lane, row) => set((s) => ({ matchRows: s.matchRows.map((r, i) => (MATCH_LANE + i === lane ? row : r)) })),
        setTrackSample: (track, soundId) => set((s) => ({ trackSample: s.trackSample.map((v, i) => (i === track ? soundId : v)) })),
        setLayout: (nodes, edges) => set({ nodes, edges }),
        resetLayout: () => set({ nodes: DEFAULT_NODES, edges: DEFAULT_EDGES }),
        addPart: (type, position) => {
          const { nodes, edges } = get();
          const first = !nodes.some((n) => baseType(n.id) === type);
          if (first) {
            const nextNodes = [...nodes, ALL_NODES.find((n) => n.id === type)!];
            const ids = new Set(nextNodes.map((n) => n.id));
            const restored = ALL_EDGES.filter((e) => (e.source === type || e.target === type) && ids.has(e.source) && ids.has(e.target));
            set({ nodes: nextNodes, edges: [...edges, ...restored] });
            return type;
          }
          let n = 2;
          while (nodes.some((x) => x.id === `${type}-${n}`)) n++;
          const id = `${type}-${n}`;
          // Each new copy steps down and right so several added in a row stay visible.
          const step = (nodes.length % 8) * 32;
          set({ nodes: [...nodes, { id, type, position: { x: position.x + step, y: position.y + step }, data: {} }] });
          return id;
        },
        removePart: (id) => {
          const { nodes, edges } = get();
          set({ nodes: nodes.filter((n) => n.id !== id), edges: edges.filter((e) => e.source !== id && e.target !== id) });
        },
        saveProject: () =>
          set((s) => ({ saved: s.saved.map((p, i) => (i === s.current ? { ...currentSetup(), savedAt: Date.now() } : p)) })),
        openSlot: (index) => {
          get().selectPattern(index);
          const saved = get().saved[index];
          if (!saved) return;
          set({ bpm: saved.bpm, swing: saved.swing, kitId: saved.kitId, trackSound: [...saved.trackSound] });
          const params = { ...useLive.getState().deviceParams };
          for (const [track, values] of Object.entries(saved.sounds)) {
            for (const [cc, value] of Object.entries(values)) midi.cc(Number(track), Number(cc), value);
            params[Number(track)] = { ...params[Number(track)], ...values };
          }
          useLive.getState().set({ deviceParams: params });
        },
      };
    },
    {
      name: 'modelcycle-studio',
      version: 11,
      migrate: (saved, version) => {
        const state = migrateLayout(saved as Project, version);
        // Version 9 puts the loop gauges above the Sequencer grid, so what is under it moves down.
        // Layouts older than 6 were just reset to the defaults, which already leave the room.
        const gauges = version >= 6 && version < 9 ? makeRoom(state.nodes, GAUGES_HEIGHT) : state.nodes;
        // Version 10 adds the Add row and Export MP3 line under the grid.
        const nodes = version >= 6 && version < 10 ? makeRoom(gauges, EXTRAS_HEIGHT) : gauges;
        // Version 8 adds the Match rows to every pattern.
        return {
          ...state,
          // Version 11 plays a groove as a feel over the loop. One chosen before was a loaded
          // template, so it must not start reshaping the loop now.
          grooveId: version < 11 ? null : state.grooveId,
          nodes,
          patterns: state.patterns.map((p) => p && {
            ...p,
            lanes: [...p.lanes, ...Array.from({ length: Math.max(0, LANES - p.lanes.length) }, emptyLane)],
            muted: [...p.muted, ...Array.from({ length: Math.max(0, LANES - p.muted.length) }, () => false)],
          }),
          edges: withPresetEdges(nodes, state.edges),
        } as never;
      },
      partialize: ({ bpm, swing, sendProgramChange, masterGain, monitorGain, chopLevel, fmLevel, matchLevel, matchRows, kitId, patterns, current, seqSpan, grooveId, mySounds, trackSound, trackSample, slices, chopSteps, fmChannel, fmPreset, fmMidiPort, fmAudioInput, fmAudioChannel, outputLabel, micInput, micChannel, fmKeysChops, songKey, saved, nodes, edges }) => ({
        bpm, swing, sendProgramChange, masterGain, monitorGain, chopLevel, fmLevel, matchLevel, matchRows, kitId, patterns, current, seqSpan, grooveId, mySounds, trackSound, trackSample, slices, chopSteps, fmChannel, fmPreset, fmMidiPort, fmAudioInput, fmAudioChannel, outputLabel, micInput, micChannel, fmKeysChops, songKey, saved,
        nodes: nodes.map(({ id, type, position }) => ({ id, type, position, data: {} })),
        edges,
      }),
    },
  ),
);

export const isWired = (edges: Edge[], source: string, target: string) =>
  edges.some((e) => baseType(e.source) === source && baseType(e.target) === target);

/** What a groove or generated pattern changed, so the user can go back to the loop they were on. */
export type PatternReturn = { from: number; to: number; bpm: number; swing: number; grooveId: string | null; patterns: (Pattern | null)[] };

export const beforeWrite = () => {
  const { current, bpm, swing, grooveId, patterns } = useProject.getState();
  return { from: current, bpm, swing, grooveId, patterns };
};

/** Back to the loop: its slot, tempo and swing. A pattern written into the same, empty slot is undone. */
export function goBack(r: PatternReturn) {
  const { setTop, selectPattern } = useProject.getState();
  setTop({ bpm: r.bpm, swing: r.swing, grooveId: r.grooveId, ...(r.to === r.from ? { patterns: r.patterns } : {}) });
  selectPattern(r.from);
}

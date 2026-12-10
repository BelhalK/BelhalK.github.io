// Facts about the Model:Cycles. CC numbers come from the community-maintained
// MIDI table at github.com/pencilresearch/midi, not from Elektron's manual.

export const MACHINES = ['Kick', 'Snare', 'Metal', 'Perc', 'Tone', 'Chord'] as const;
export type Machine = (typeof MACHINES)[number];

export const DEVICE_TRACKS = 6;
export const CHOPS_LANE = 6;
export const FM_LANE = 7;
// Rows for sounds found by Sample to Preset. They stay hidden until a sound takes one.
export const MATCH_LANE = 8;
export const MATCH_ROWS = 4;
export const LANES = MATCH_LANE + MATCH_ROWS;

/** The order rows are shown in: T1 to T6, the extra rows in use, then Chops and FM-1. */
export const shownLanes = (matchRows: readonly unknown[]) => [
  ...Array.from({ length: DEVICE_TRACKS }, (_, l) => l),
  ...matchRows.flatMap((row, i) => (row ? [MATCH_LANE + i] : [])),
  CHOPS_LANE,
  FM_LANE,
];

export const LANE_NAMES = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'Chops', 'FM-1', 'Match 1', 'Match 2', 'Match 3', 'Match 4'];
/** The first is ink, so it turns light with the dark theme; these only go into styles, never a canvas. */
export const LANE_COLORS = ['var(--color-ink)', '#c2185b', '#1f5fd6', '#0f8f6b', '#d99100', '#7a3fd1', '#0b8ea6', '#a0522d', '#b5361c', '#4f7a1f', '#8a2f7f', '#2f6f8f'];

export const CC = {
  mute: 94,
  level: 95,
  pan: 10,
  machine: 70,
  pitch: 65,
  decay: 80,
  color: 16,
  shape: 17,
  sweep: 18,
  contour: 19,
  delay: 12,
  reverb: 13,
  volDist: 7,
  swing: 15,
  chance: 14,
  punch: 66,
  gate: 67,
} as const;

export type SoundParam = keyof Omit<typeof CC, 'mute' | 'machine'>;

export const SOUND_CONTROLS: { key: SoundParam; label: string }[] = [
  { key: 'pitch', label: 'Pitch' },
  { key: 'decay', label: 'Decay' },
  { key: 'color', label: 'Color' },
  { key: 'shape', label: 'Shape' },
  { key: 'sweep', label: 'Sweep' },
  { key: 'contour', label: 'Contour' },
  { key: 'volDist', label: 'Vol + Dist' },
  { key: 'level', label: 'Level' },
  { key: 'pan', label: 'Pan' },
  { key: 'delay', label: 'Delay send' },
  { key: 'reverb', label: 'Reverb send' },
];

/** Whether a CC on this channel is a control the Sounds tile shows. */
export const isShownControl = (channel: number, cc: number) =>
  channel < DEVICE_TRACKS && (cc === CC.machine || SOUND_CONTROLS.some(({ key }) => CC[key] === cc));

export const BANKS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const PATTERNS_PER_BANK = 16;
export const PATTERN_COUNT = BANKS.length * PATTERNS_PER_BANK;

export const patternName = (index: number) =>
  `${BANKS[Math.floor(index / PATTERNS_PER_BANK)]}${String((index % PATTERNS_PER_BANK) + 1).padStart(2, '0')}`;

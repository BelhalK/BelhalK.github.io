import type { Edge, Node } from '@xyflow/react';

export type PartType =
  | 'cycles' | 'sequencer' | 'groove' | 'sounds' | 'banks'
  | 'spectrogram' | 'spectrum' | 'recorder' | 'chopper' | 'preset' | 'reference' | 'monitor' | 'fm1' | 'llm' | 'browser';

export const PARTS: { type: PartType; name: string; group: Workspace }[] = [
  { type: 'cycles', name: 'Model:Cycles', group: 'sources' },
  { type: 'sequencer', name: 'Sequencer', group: 'produce' },
  { type: 'llm', name: 'LLM', group: 'produce' },
  { type: 'groove', name: 'Groove', group: 'produce' },
  { type: 'sounds', name: 'Sounds', group: 'produce' },
  { type: 'banks', name: 'Banks', group: 'produce' },
  { type: 'browser', name: 'Sound browser', group: 'produce' },
  { type: 'recorder', name: 'Recorder', group: 'sources' },
  { type: 'chopper', name: 'Chopper', group: 'sources' },
  { type: 'preset', name: 'Sample to Preset', group: 'sources' },
  { type: 'spectrogram', name: 'Spectrogram', group: 'mix' },
  { type: 'spectrum', name: 'Spectrum', group: 'mix' },
  { type: 'reference', name: 'Reference', group: 'mix' },
  { type: 'monitor', name: 'Monitor', group: 'mix' },
  { type: 'fm1', name: 'M-VAVE FM-1', group: 'sources' },
];

export type Workspace = 'produce' | 'sources' | 'mix';

/** The loop gauges above the Sequencer grid, margin included; parts below it sit this much lower. */
export const GAUGES_HEIGHT = 76;
/** The Add row and Export MP3 line under the Sequencer grid, margin included. */
export const EXTRAS_HEIGHT = 32;

/** The Sequencer showing 16 steps, and what each further step column adds, gap included. */
export const SEQUENCER_WIDTH = 952;
export const STEP_WIDTH = 36;
/** How many steps the Sequencer shows at once, as its width is dragged: 16, 32, 48 or 64. */
export const SEQ_SPANS = [16, 32, 48, 64];
export const sequencerWidth = (span: number) => SEQUENCER_WIDTH + (span - 16) * STEP_WIDTH;

const node = (type: PartType, x: number, y: number): Node => ({ id: type, type, position: { x, y }, data: {} });

// Where every part goes and how it is wired when first added.
// Left to right, as the signal flows: Sequencer, then sound sources, then analysers and output.
export const ALL_NODES: Node[] = [
  node('sounds', 0, 0),
  node('sequencer', 440, 0),
  node('llm', 0, -230),
  node('groove', 440, 470 + GAUGES_HEIGHT + EXTRAS_HEIGHT),
  node('banks', 440, 770 + GAUGES_HEIGHT + EXTRAS_HEIGHT),
  node('browser', 0, 760),
  node('cycles', 1400, 0),
  node('recorder', 1840, 480),
  node('fm1', 1400, 340),
  node('chopper', 1400, 830),
  node('preset', 1400, 1300),
  node('monitor', 2360, 0),
  node('reference', 2360, 230),
  node('spectrogram', 3000, 0),
  node('spectrum', 3000, 360),
];

const midiEdge = (source: string, target: string): Edge => ({
  id: `${source}-${target}-midi`, source, target, sourceHandle: 'midi-out', targetHandle: 'midi-in', type: 'leader', data: { kind: 'midi' },
});
const audioEdge = (source: string, target: string, targetHandle = 'audio-in'): Edge => ({
  id: `${source}-${target}-audio`, source, target, sourceHandle: 'audio-out', targetHandle, type: 'leader', data: { kind: 'audio' },
});

const SOURCES = ['cycles', 'fm1', 'chopper', 'preset'];
const SINKS = ['monitor', 'reference', 'spectrogram', 'spectrum'];

export const ALL_EDGES: Edge[] = [
  midiEdge('sequencer', 'cycles'),
  midiEdge('sounds', 'sequencer'),
  midiEdge('groove', 'sequencer'),
  midiEdge('banks', 'sequencer'),
  midiEdge('llm', 'sequencer'),
  midiEdge('sequencer', 'fm1'),
  midiEdge('sequencer', 'chopper'),
  midiEdge('sequencer', 'preset'),
  ...SOURCES.flatMap((source) => SINKS.map((sink) => audioEdge(source, sink))),
  audioEdge('reference', 'monitor'),
  audioEdge('recorder', 'spectrogram'),
  { id: 'recorder-chopper-audio', source: 'recorder', target: 'chopper', sourceHandle: 'chop-out', targetHandle: 'chop-in', type: 'leader', data: { kind: 'audio' } },
  { id: 'chopper-preset-audio', source: 'chopper', target: 'preset', sourceHandle: 'preset-out', targetHandle: 'chop-in', type: 'leader', data: { kind: 'audio' } },
];

// What the app opens with, and what Reset layout returns to.
const STARTER = new Set<string>(['sounds', 'sequencer', 'llm', 'groove', 'cycles', 'monitor'] satisfies PartType[]);
export const DEFAULT_NODES = ALL_NODES.filter((n) => STARTER.has(n.id));
export const DEFAULT_EDGES = ALL_EDGES.filter((e) => STARTER.has(e.source) && STARTER.has(e.target));

/** 'spectrum-2' is a second Spectrum. */
export const baseType = (id: string) => id.replace(/-\d+$/, '') as PartType;

export const KIND_OF_HANDLE = (handle?: string | null) => (handle?.startsWith('midi') ? 'midi' : 'audio');

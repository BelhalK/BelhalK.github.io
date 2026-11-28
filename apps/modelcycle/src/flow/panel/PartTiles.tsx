import { useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Minus, Play, Plus, Square } from 'lucide-react';
import { audio, MAIN_MAX } from '@/engine/audio';
import { setupStudio } from '@/engine/studio';
import { transport } from '@/engine/transport';
import { BANKS, PATTERNS_PER_BANK, patternName } from '@/lib/cycles';
import { GROOVES } from '@/lib/grooves';
import type { Pattern } from '@/lib/pattern';
import { mirrorProblem, useLive } from '@/store/live';
import { useProject } from '@/store/project';
import { Meter } from '../parts/Mix';
import { BIG, OUTLINE, SOLID } from './Tiles';

/*
 * Cards for the canvas parts that had none on the Panel: the Cycles, Groove, Banks,
 * Reference and Monitor. Same project and engine as their canvas parts.
 */

const hasSteps = (p: Pattern | null) => !!p?.lanes.some((l) => l.some(Boolean));

function Status({ label, on, text }: { label: string; on: boolean; text: string }) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-3 border-b border-line text-[15px] last:border-b-0">
      <span className={clsx('size-2.5 shrink-0', on ? 'bg-ink' : 'border border-ink')} />
      <span className="flex-1">{label}</span>
      <span className="text-muted">{text}</span>
    </div>
  );
}

// Model:Cycles

/** What the app hears from the Cycles, and the button that connects it. */
export function CyclesTile() {
  const midiStatus = useLive((s) => s.midi);
  const midiInput = useLive((s) => s.midiInput);
  const audioStatus = useLive((s) => s.audio);
  const heard = useLive((s) => s.heard);
  const followBpm = useLive((s) => s.followBpm);
  const problem = mirrorProblem(heard);
  const ready = midiStatus === 'connected' && audioStatus === 'connected';

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex shrink-0 flex-col">
        <Status label="MIDI" on={midiStatus === 'connected'} text={midiStatus === 'connected' ? 'Connected' : 'Not connected'} />
        <Status label="Device to app" on={midiInput} text={midiInput ? 'Listening' : 'No input'} />
        <Status label="USB audio" on={audioStatus === 'connected'} text={audioStatus === 'connected' ? 'Connected' : 'Not connected'} />
        <Status label="Clock" on={!!heard.clock} text={followBpm !== null ? `${followBpm.toFixed(1)} BPM` : heard.clock ? 'Received' : 'None yet'} />
        <Status label="Notes" on={!!heard.notes} text={heard.notes ? 'Received' : 'None yet'} />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {problem && <p className="text-[14px] text-live-dark">{problem.fix}</p>}
      </div>
      {ready ? (
        <button type="button" onClick={() => transport.trigger(0)} className={clsx(BIG, OUTLINE, 'h-20 shrink-0 text-[17px]')}>
          <Play className="size-5" fill="currentColor" /> Test T1
        </button>
      ) : (
        <button type="button" onClick={() => void setupStudio()} className={clsx(BIG, SOLID, 'h-20 shrink-0 text-[17px]')}>
          Connect the Cycles
        </button>
      )}
    </div>
  );
}

// Groove

/** Swing and the groove templates. Loading one replaces the pattern, with an undo. */
export function GrooveTile() {
  const swing = useProject((s) => s.swing);
  const grooveId = useProject((s) => s.grooveId);
  const loadGroove = useProject((s) => s.loadGroove);
  const setTop = useProject((s) => s.setTop);
  const compareStraight = useLive((s) => s.compareStraight);
  const setLive = useLive((s) => s.set);
  const [undo, setUndo] = useState<{ patterns: (Pattern | null)[]; bpm: number; swing: number; grooveId: string | null } | null>(null);

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex h-16 shrink-0 items-center gap-2">
        <span className="w-16 shrink-0 text-[15px]">Swing</span>
        <button type="button" aria-label="Less swing" disabled={swing <= 50} onClick={() => setTop({ swing: swing - 1 })} className={clsx(BIG, OUTLINE, 'h-full w-16')}><Minus className="size-5" /></button>
        <span className="mono flex-1 text-center text-[24px]">{swing}%</span>
        <button type="button" aria-label="More swing" disabled={swing >= 75} onClick={() => setTop({ swing: swing + 1 })} className={clsx(BIG, OUTLINE, 'h-full w-16')}><Plus className="size-5" /></button>
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-1.5">
        {GROOVES.map((g) => (
          <button
            key={g.id}
            type="button"
            aria-pressed={grooveId === g.id}
            onClick={() => {
              const s = useProject.getState();
              setUndo({ patterns: s.patterns, bpm: s.bpm, swing: s.swing, grooveId: s.grooveId });
              loadGroove(g);
            }}
            className={clsx(BIG, 'px-2 text-center text-[15px]', grooveId === g.id ? SOLID : OUTLINE)}
          >
            {g.name}
          </button>
        ))}
      </div>
      <div className="grid h-16 shrink-0 grid-cols-2 gap-2">
        <button type="button" aria-pressed={compareStraight} onClick={() => setLive({ compareStraight: !compareStraight })} className={clsx(BIG, 'text-[15px]', compareStraight ? SOLID : OUTLINE)}>
          {compareStraight ? 'Hearing straight' : 'Hear straight'}
        </button>
        <button type="button" disabled={!undo} onClick={() => { if (undo) setTop(undo); setUndo(null); }} className={clsx(BIG, OUTLINE, 'text-[15px]')}>
          Undo groove
        </button>
      </div>
    </div>
  );
}

// Banks

/** The pattern being edited: pick a slot, copy into one, and whether the Cycles follows. */
export function PatternsTile() {
  const patterns = useProject((s) => s.patterns);
  const current = useProject((s) => s.current);
  const selectPattern = useProject((s) => s.selectPattern);
  const copyPatternTo = useProject((s) => s.copyPatternTo);
  const sendPC = useProject((s) => s.sendProgramChange);
  const setTop = useProject((s) => s.setTop);
  const devicePattern = useLive((s) => s.devicePattern);
  const [bank, setBank] = useState(() => Math.floor(current / PATTERNS_PER_BANK));
  const [copying, setCopying] = useState(false);

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="grid h-14 shrink-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${BANKS.length}, 1fr)` }}>
        {BANKS.map((name, b) => (
          <button key={name} type="button" aria-label={`Bank ${name}`} aria-pressed={b === bank} onClick={() => setBank(b)} className={clsx(BIG, 'mono text-[18px]', b === bank ? SOLID : OUTLINE)}>
            {name}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-4 gap-1.5">
        {Array.from({ length: PATTERNS_PER_BANK }, (_, i) => {
          const index = bank * PATTERNS_PER_BANK + i;
          const filled = hasSteps(patterns[index]);
          return (
            <button
              key={i}
              type="button"
              aria-label={`Pattern ${patternName(index)}${filled ? ', has steps' : ', empty'}${index === current ? ', editing' : ''}`}
              aria-current={index === current}
              onClick={() => {
                if (copying) {
                  copyPatternTo(index);
                  setCopying(false);
                } else selectPattern(index);
              }}
              className={clsx(
                'mono cursor-pointer rounded-part border text-[16px] select-none',
                index === current ? 'border-ink bg-ink text-paper' : filled ? 'border-transparent bg-[#1f5fd6] text-white' : 'border-step-border bg-paper active:bg-grid',
                index === devicePattern && 'outline-3 outline-offset-1 outline-live',
              )}
            >
              {patternName(index)}
            </button>
          );
        })}
      </div>
      <div className="grid h-16 shrink-0 grid-cols-2 gap-2">
        <button type="button" aria-pressed={copying} onClick={() => setCopying(!copying)} className={clsx(BIG, 'text-[15px]', copying ? SOLID : OUTLINE)}>
          {copying ? 'Tap a slot' : `Copy ${patternName(current)}`}
        </button>
        <button type="button" aria-pressed={sendPC} onClick={() => setTop({ sendProgramChange: !sendPC })} className={clsx(BIG, 'text-[15px]', sendPC ? SOLID : OUTLINE)}>
          Cycles follows
        </button>
      </div>
    </div>
  );
}

// Reference

/** Load a track you admire and flip between it and your mix, level matched. */
export function ReferenceTile() {
  const reference = useLive((s) => s.reference);
  const ab = useLive((s) => s.ab);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const open = async (f: File) => {
    setError(null);
    try {
      await audio.loadReference(await f.arrayBuffer(), f.name);
      setPlaying(false);
    } catch {
      setError(`Could not read ${f.name}. Try a WAV, MP3, AIFF or M4A file.`);
    }
  };

  const hear = (v: 'mix' | 'reference') => {
    if (v === 'reference' && !playing) {
      audio.startReference();
      setPlaying(true);
    }
    audio.setAB(v);
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <input ref={file} type="file" accept="audio/*" hidden onChange={(e) => e.target.files?.[0] && open(e.target.files[0])} />
      <button type="button" onClick={() => file.current?.click()} className={clsx(BIG, reference ? OUTLINE : SOLID, 'h-16 shrink-0 text-[16px]')}>
        {reference ? 'Replace track' : 'Load a track'}
      </button>
      <div className="min-h-0 flex-1 text-[15px]">
        {error ? <p className="text-live-dark">{error}</p> : reference ? <p className="truncate">{reference.name}</p> : <p className="text-muted">A track you wish you had made. Playback is level matched, so loudness will not bias you.</p>}
      </div>
      <div className="grid h-20 shrink-0 grid-cols-2 gap-2">
        <button type="button" disabled={!reference} aria-pressed={ab === 'mix'} onClick={() => hear('mix')} className={clsx(BIG, 'text-[16px]', ab === 'mix' ? SOLID : OUTLINE)}>Mine</button>
        <button type="button" disabled={!reference} aria-pressed={ab === 'reference'} onClick={() => hear('reference')} className={clsx(BIG, 'text-[16px]', ab === 'reference' ? SOLID : OUTLINE)}>Reference</button>
      </div>
      <button
        type="button"
        disabled={!reference}
        onClick={() => {
          if (playing) {
            audio.stopReference();
            audio.setAB('mix');
          } else {
            audio.startReference();
            audio.setAB('reference');
          }
          setPlaying(!playing);
        }}
        className={clsx(BIG, OUTLINE, 'h-16 shrink-0 text-[16px]')}
      >
        {playing ? <Square className="size-5" fill="currentColor" /> : <Play className="size-5" fill="currentColor" />}
        {playing ? 'Stop track' : 'Play track'}
      </button>
    </div>
  );
}

// Monitor

/** The output meters, main volume and the output device. */
export function MonitorTile() {
  const masterGain = useProject((s) => s.masterGain);
  const setTop = useProject((s) => s.setTop);
  const outputs = useLive((s) => s.devices.outputs);
  const [output, setOutput] = useState('default');
  const step = (by: number) => {
    const v = Math.round(Math.min(MAIN_MAX, Math.max(0, masterGain + by)) * 100) / 100;
    setTop({ masterGain: v });
    audio.setMaster(v);
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="shrink-0 space-y-3 text-[15px] [&_.h-3]:h-6">
        <Meter label="L" node={() => audio.meterL} />
        <Meter label="R" node={() => audio.meterR} />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <span className="mono text-[48px] leading-none">{Math.round(masterGain * 100)}%</span>
        <span className="text-[14px] text-muted">Main volume</span>
      </div>
      <div className="grid h-16 shrink-0 grid-cols-2 gap-2">
        <button type="button" aria-label="Main volume down" disabled={masterGain <= 0} onClick={() => step(-0.05)} className={clsx(BIG, OUTLINE)}><Minus className="size-5" /></button>
        <button type="button" aria-label="Main volume up" disabled={masterGain >= MAIN_MAX} onClick={() => step(0.05)} className={clsx(BIG, OUTLINE)}><Plus className="size-5" /></button>
      </div>
      <select
        aria-label="Output device"
        value={output}
        onChange={(e) => { setOutput(e.target.value); void audio.setOutput(e.target.value); }}
        className="h-14 shrink-0 cursor-pointer rounded-part border border-ink bg-paper px-3 text-[15px]"
      >
        {outputs.length ? outputs.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Output'}</option>) : <option value="default">System default</option>}
      </select>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Minus, Play, Plus, Square } from 'lucide-react';
import { audio, MAIN_MAX } from '@/engine/audio';
import { midi } from '@/engine/midi';
import { transport } from '@/engine/transport';
import { BANKS, PATTERNS_PER_BANK, patternName } from '@/lib/cycles';
import type { Pattern } from '@/lib/pattern';
import { useLive } from '@/store/live';
import { isWired, useProject } from '@/store/project';
import { BIG, OUTLINE, SampleFmButton, SOLID, useFmSampler } from './Tiles';

/*
 * The Studio page: projects, levels, the FM-1 and tempo, for the touch strip.
 */

const hasSteps = (p: Pattern | null) => !!p?.lanes.some((l) => l.some(Boolean));
const SAVED = '#1f5fd6';

// Bank

/** Pick a bank, then a slot. A saved slot brings its tempo and sounds back; an empty one starts a new project. */
export function BankTile() {
  const current = useProject((s) => s.current);
  const patterns = useProject((s) => s.patterns);
  const saved = useProject((s) => s.saved);
  const openSlot = useProject((s) => s.openSlot);
  const devicePattern = useLive((s) => s.devicePattern);
  const [bank, setBank] = useState(() => Math.floor(current / PATTERNS_PER_BANK));

  // Follows the slot when it changes from elsewhere, such as the Cycles.
  useEffect(() => setBank(Math.floor(current / PATTERNS_PER_BANK)), [current]);

  const here = saved[current];
  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="grid h-14 shrink-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${BANKS.length}, 1fr)` }}>
        {BANKS.map((name, b) => {
          const any = saved.slice(b * PATTERNS_PER_BANK, (b + 1) * PATTERNS_PER_BANK).some(Boolean);
          return (
            <button key={name} type="button" aria-label={`Bank ${name}`} aria-pressed={b === bank} onClick={() => setBank(b)} className={clsx(BIG, 'mono relative text-[18px]', b === bank ? SOLID : OUTLINE)}>
              {name}
              {any && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full" style={{ background: SAVED }} />}
            </button>
          );
        })}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-4 auto-rows-fr gap-1.5">
        {Array.from({ length: PATTERNS_PER_BANK }, (_, i) => {
          const index = bank * PATTERNS_PER_BANK + i;
          const isSaved = !!saved[index];
          const isCurrent = index === current;
          return (
            <button
              key={i}
              type="button"
              aria-label={`${patternName(index)}${isSaved ? ', saved' : hasSteps(patterns[index]) ? ', has steps' : ', empty'}${isCurrent ? ', open' : ''}`}
              aria-current={isCurrent}
              onClick={() => openSlot(index)}
              className={clsx(
                'mono cursor-pointer rounded-part border text-[16px] select-none',
                isCurrent ? 'border-ink bg-ink text-paper' : isSaved ? 'border-transparent text-white' : hasSteps(patterns[index]) ? 'border-2 bg-paper' : 'border-step-border bg-paper active:bg-grid',
                index === devicePattern && 'outline-3 outline-offset-1 outline-live',
              )}
              style={!isCurrent && isSaved ? { background: SAVED } : !isCurrent && hasSteps(patterns[index]) ? { borderColor: SAVED } : undefined}
            >
              {patternName(index)}
            </button>
          );
        })}
      </div>
      <p className="h-5 shrink-0 truncate text-[14px] text-muted">
        {here
          ? `${patternName(current)} saved ${new Date(here.savedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
          : `${patternName(current)} is not saved. Save in the top bar keeps its tempo and sounds.`}
      </p>
    </div>
  );
}

// Mix

/** A vertical strip for a finger: touch anywhere on it and slide. */
function Fader({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const update = (e: React.PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    const v = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height)) * max;
    onChange(Math.round(v * 100) / 100);
  };
  const fill = Math.min(1, value / max) * 100;
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
      <span className="mono text-[15px]">{Math.round(value * 100)}%</span>
      <div
        ref={track}
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.round(max * 100)}
        aria-valuenow={Math.round(value * 100)}
        tabIndex={0}
        className="relative w-full flex-1 cursor-ns-resize touch-none overflow-hidden rounded-part border border-ink bg-wash"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
        onPointerMove={(e) => { if (e.buttons) update(e); }}
        onKeyDown={(e) => {
          const by = e.key === 'ArrowUp' ? 0.05 : e.key === 'ArrowDown' ? -0.05 : 0;
          if (by) {
            e.preventDefault();
            onChange(Math.round(Math.min(max, Math.max(0, value + by)) * 100) / 100);
          }
        }}
      >
        {max > 1 && <span className="pointer-events-none absolute inset-x-0 h-px bg-muted" style={{ bottom: `${100 / max}%` }} />}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-ink" style={{ height: `${fill}%` }} />
      </div>
      <span className="text-[14px] font-semibold">{label}</span>
    </div>
  );
}

/** The app's levels in one place. */
export function MixTile() {
  const masterGain = useProject((s) => s.masterGain);
  const monitorGain = useProject((s) => s.monitorGain);
  const chopLevel = useProject((s) => s.chopLevel);
  const fmLevel = useProject((s) => s.fmLevel);
  const matchLevel = useProject((s) => s.matchLevel);
  const hasMatch = useProject((s) => s.matchRows.some(Boolean));
  const setTop = useProject((s) => s.setTop);
  return (
    <div className="flex h-full gap-2 p-3">
      <Fader label="Main" value={masterGain} max={MAIN_MAX} onChange={(v) => { setTop({ masterGain: v }); audio.setMaster(v); }} />
      <div className="w-px shrink-0 bg-line" />
      <Fader label="Cycles" value={monitorGain} max={1} onChange={(v) => { setTop({ monitorGain: v }); audio.setMonitor(v); }} />
      <Fader label="Chops" value={chopLevel} max={1} onChange={(v) => { setTop({ chopLevel: v }); audio.setChopLevel(v); }} />
      <Fader label="FM-1" value={fmLevel} max={1} onChange={(v) => { setTop({ fmLevel: v }); audio.setFmLevel(v); }} />
      {hasMatch && <Fader label="Match" value={matchLevel} max={1} onChange={(v) => { setTop({ matchLevel: v }); audio.setMatchLevel(v); }} />}
    </div>
  );
}

// FM-1

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex h-16 shrink-0 items-center gap-2">
      <span className="w-20 shrink-0 text-[15px]">{label}</span>
      <button type="button" aria-label={`${label} down`} disabled={value <= min} onClick={() => onChange(value - 1)} className={clsx(BIG, OUTLINE, 'h-full w-16')}><Minus className="size-5" /></button>
      <span className="mono flex-1 text-center text-[24px]">{value + 1}</span>
      <button type="button" aria-label={`${label} up`} disabled={value >= max} onClick={() => onChange(value + 1)} className={clsx(BIG, OUTLINE, 'h-full w-16')}><Plus className="size-5" /></button>
    </div>
  );
}

/** Preset and channel without opening the canvas, a test note, and sampling into the Chopper and a new row. */
export function Fm1Tile() {
  const fmMidi = useLive((s) => s.fmMidi);
  const fmAudio = useLive((s) => s.fmAudio);
  const channel = useProject((s) => s.fmChannel);
  const preset = useProject((s) => s.fmPreset);
  const setTop = useProject((s) => s.setTop);
  const sampler = useFmSampler();

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex shrink-0 gap-4 text-[15px]">
        <span className="flex items-center gap-2"><span className={clsx('size-2.5', fmMidi ? 'bg-ink' : 'border border-ink')} />MIDI</span>
        <span className="flex items-center gap-2"><span className={clsx('size-2.5', fmAudio === 'connected' ? 'bg-ink' : 'border border-ink')} />Audio</span>
      </div>
      <Stepper label="Preset" value={preset ?? 0} min={0} max={127} onChange={(v) => { setTop({ fmPreset: v }); midi.fmProgram(channel, v); }} />
      <Stepper label="Channel" value={channel} min={0} max={15} onChange={(v) => setTop({ fmChannel: v })} />
      <div className="flex-1" />
      {sampler.note && <p className="shrink-0 truncate text-[14px] text-muted">{sampler.note}</p>}
      <div className="grid h-20 shrink-0 grid-cols-2 gap-2">
        <button type="button" onClick={() => transport.triggerFm()} className={clsx(BIG, OUTLINE, 'text-[16px]')}><Play className="size-5" fill="currentColor" /> Test</button>
        <SampleFmButton sampler={sampler} className="text-[16px]" />
      </div>
    </div>
  );
}

// Tempo

const clampBpm = (v: number) => Math.min(300, Math.max(40, Math.round(v * 2) / 2));

/** Tempo by buttons and by tapping, since the strip has no keyboard for the box in the top bar. */
export function TempoTile() {
  const bpm = useProject((s) => s.bpm);
  const swing = useProject((s) => s.swing);
  const grooveWired = useProject((s) => isWired(s.edges, 'groove', 'sequencer'));
  const setTop = useProject((s) => s.setTop);
  const playing = useLive((s) => s.playing);
  const following = useLive((s) => s.playing && s.clockSource === 'device');
  const followBpm = useLive((s) => s.followBpm);
  const taps = useRef<number[]>([]);

  const tap = () => {
    const now = performance.now();
    // A pause of two seconds starts a new count.
    taps.current = [...taps.current.filter((t) => now - t < 2000), now].slice(-5);
    const t = taps.current;
    if (t.length < 2) return;
    setTop({ bpm: clampBpm(60000 / ((t[t.length - 1] - t[0]) / (t.length - 1))) });
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex flex-1 flex-col items-center justify-center">
        <span className="mono text-[56px] leading-none">{following ? (followBpm?.toFixed(1) ?? '--') : bpm}</span>
        <span className="text-[14px] text-muted">{following ? 'From the Cycles clock' : 'BPM'}</span>
      </div>
      <div className="grid h-14 shrink-0 grid-cols-4 gap-1.5">
        {[-5, -1, 1, 5].map((by) => (
          <button key={by} type="button" disabled={following} onClick={() => setTop({ bpm: clampBpm(bpm + by) })} className={clsx(BIG, OUTLINE, 'mono text-[16px]')}>
            {by > 0 ? `+${by}` : by}
          </button>
        ))}
      </div>
      <button type="button" disabled={following} onPointerDown={tap} className={clsx(BIG, OUTLINE, 'h-16 shrink-0 text-[17px]')}>Tap</button>
      {grooveWired && (
        <div className="flex h-12 shrink-0 items-center gap-2">
          <span className="w-14 text-[15px]">Swing</span>
          <button type="button" aria-label="Less swing" disabled={swing <= 50} onClick={() => setTop({ swing: swing - 1 })} className={clsx(BIG, OUTLINE, 'h-full w-14')}><Minus className="size-5" /></button>
          <span className="mono flex-1 text-center text-[18px]">{swing}%</span>
          <button type="button" aria-label="More swing" disabled={swing >= 75} onClick={() => setTop({ swing: swing + 1 })} className={clsx(BIG, OUTLINE, 'h-full w-14')}><Plus className="size-5" /></button>
        </div>
      )}
      <button type="button" onClick={() => transport.toggle()} className={clsx(BIG, 'h-16 shrink-0 text-[17px]', playing ? 'border-live-dark bg-live-dark text-paper' : SOLID)}>
        {playing ? <Square className="size-5" fill="currentColor" /> : <Play className="size-5" fill="currentColor" />}
        {playing ? 'Stop' : 'Play'}
      </button>
    </div>
  );
}

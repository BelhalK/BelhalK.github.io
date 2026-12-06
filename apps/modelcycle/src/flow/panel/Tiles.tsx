import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Circle, FolderOpen, KeyboardMusic, ListPlus, Play, Search, Sparkles, Square, Undo2 } from 'lucide-react';
import { ANALYSER_FFT, audio } from '@/engine/audio';
import { transport } from '@/engine/transport';
import { CC, CHOPS_LANE, DEVICE_TRACKS, FM_LANE, LANE_COLORS, LANE_NAMES, LANES, MACHINES, MATCH_LANE, SOUND_CONTROLS, type SoundParam } from '@/lib/cycles';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { emptyLane, newStep } from '@/lib/pattern';
import { toMono } from '@/lib/analysis';
import { matchPercent, trimTarget } from '@/lib/presetMatch';
import { type PresetProgress, type PresetResult, runPresetSearch } from '@/engine/presetSearch';
import { useLive } from '@/store/live';
import { useProject } from '@/store/project';
import { FREQ_MAX, FREQ_MIN, rampNow, useAnimation, useInput } from '../parts/Mix';
import { cssColor, useTheme } from '@/lib/theme';
import { drawWave, INPUT_ERRORS } from '../parts/Sample';
import { useGenerator } from '../parts/Llm';
import { micChoice } from '@/engine/studio';
import { Keyboard } from './Keyboard';
import { applyPreset } from '../parts/SampleToPreset';

/*
 * The Panel's tiles: one job each, sized for fingers on a 1920 x 720 strip.
 * They drive the same project and engine as the canvas parts, so both views stay in step.
 */

/** A flat card. Everything inside is usage, no titles. */
export function Card({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={clsx('relative min-w-0 overflow-hidden rounded-part border border-ink bg-paper', className)} style={style}>
      {children}
    </div>
  );
}

export const BIG = 'flex cursor-pointer items-center justify-center gap-2 rounded-part border border-ink font-semibold select-none disabled:cursor-not-allowed disabled:border-line disabled:text-muted';
export const SOLID = 'bg-ink text-paper active:bg-press disabled:bg-paper';
export const OUTLINE = 'bg-paper text-ink active:bg-grid';

/** A canvas drawn at the size of its box, redrawn from scratch when the box changes. */
function useBoxSize() {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setSize({ w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [box, size] as const;
}

// Sound pads

const PAD_DEFAULT = 64;

/** The four pads, two Sounds controls each: across, then up. Reading order: top left, top right, bottom left, bottom right. */
const PADS: { x: SoundParam; y: SoundParam }[] = [
  { x: 'color', y: 'shape' },
  { x: 'sweep', y: 'contour' },
  { x: 'decay', y: 'pitch' },
  { x: 'delay', y: 'reverb' },
];
const LABELS = Object.fromEntries(SOUND_CONTROLS.map((c) => [c.key, c.label.replace(' send', '')])) as Record<SoundParam, string>;

/** Which track each pad plays, kept in this browser so a kick pad stays the kick pad. */
const usePadTracks = create<{ tracks: number[]; setTrack: (pad: number, track: number) => void }>()(
  persist(
    (set) => ({
      tracks: [0, 1, 2, 3],
      setTrack: (pad, track) => set((s) => ({ tracks: s.tracks.map((t, i) => (i === pad ? track : t)) })),
    }),
    {
      name: 'modelcycle-panel-pads',
      version: 1,
      merge: (saved, current) => {
        const tracks = (saved as { tracks?: unknown } | undefined)?.tracks;
        const ok = Array.isArray(tracks) && tracks.length === PADS.length && tracks.every((t) => Number.isInteger(t) && t >= 0 && t < DEVICE_TRACKS);
        return ok ? { ...current, tracks: tracks as number[] } : current;
      },
    },
  ),
);

const machineName = (params: Record<number, number> | undefined) => {
  const m = params?.[CC.machine];
  return m !== undefined ? MACHINES[m] : undefined;
};

/** Four small pads, each two controls on its own track. Tap a pad's track to give it another one. */
export function PadTile() {
  const tracks = usePadTracks((s) => s.tracks);
  const setTrack = usePadTracks((s) => s.setTrack);
  const [picking, setPicking] = useState<number | null>(null);
  return (
    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-px bg-ink">
      {PADS.map((pad, i) => (
        <MiniPad
          key={i}
          x={pad.x}
          y={pad.y}
          track={tracks[i]}
          picking={picking === i}
          onPick={() => setPicking(picking === i ? null : i)}
          onChoose={(t) => {
            setTrack(i, t);
            setPicking(null);
            transport.trigger(t);
          }}
        />
      ))}
    </div>
  );
}

function MiniPad({ x: xKey, y: yKey, track, picking, onPick, onChoose }: {
  x: SoundParam;
  y: SoundParam;
  track: number;
  picking: boolean;
  onPick: () => void;
  onChoose: (track: number) => void;
}) {
  const params = useLive((s) => s.deviceParams);
  const sendParam = useProject((s) => s.sendParam);
  const ref = useRef<HTMLDivElement>(null);

  const update = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 127);
    sendParam(track, xKey, clamp((e.clientX - r.left) / r.width));
    sendParam(track, yKey, clamp(1 - (e.clientY - r.top) / r.height));
  };

  const x = ((params[track]?.[CC[xKey]] ?? PAD_DEFAULT) / 127) * 100;
  const y = ((params[track]?.[CC[yKey]] ?? PAD_DEFAULT) / 127) * 100;
  const hue = LANE_COLORS[track];
  const machine = machineName(params[track]);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={`${LABELS[xKey]} and ${LABELS[yKey]} for T${track + 1}`}
      className="relative cursor-crosshair touch-none overflow-hidden bg-paper bg-[linear-gradient(var(--color-grid)_1px,transparent_1px),linear-gradient(90deg,var(--color-grid)_1px,transparent_1px)] bg-[size:24px_24px]"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={(e) => { if (e.buttons) update(e); }}
      onLostPointerCapture={() => transport.previewKit(track)}
    >
      <span className="pointer-events-none absolute top-2 left-2.5 text-[13px] font-semibold text-muted">{LABELS[yKey]}</span>
      <span className="pointer-events-none absolute right-2.5 bottom-2 text-[13px] font-semibold text-muted">{LABELS[xKey]}</span>
      <span className="pointer-events-none absolute inset-y-0 w-px opacity-40" style={{ left: `${x}%`, background: hue }} />
      <span className="pointer-events-none absolute inset-x-0 h-px opacity-40" style={{ bottom: `${y}%`, background: hue }} />
      <span
        className="mono pointer-events-none absolute grid size-11 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full text-[14px] text-paper shadow-[0_2px_10px_rgb(14_17_22/0.25)]"
        style={{ left: `${x}%`, bottom: `${y}%`, background: hue }}
      >
        T{track + 1}
      </span>
      <button
        type="button"
        aria-label={`Track for ${LABELS[xKey]} and ${LABELS[yKey]}: T${track + 1}${machine ? ` ${machine}` : ''}. Tap to change`}
        aria-expanded={picking}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onPick}
        className="mono absolute top-1.5 right-1.5 flex h-10 cursor-pointer items-center gap-1.5 rounded-part border border-ink bg-paper px-2.5 text-[14px] text-ink active:bg-grid"
      >
        <span className="size-3 rounded-full" style={{ background: hue }} />
        T{track + 1}{machine && <span className="font-sans text-muted">{machine}</span>}
      </button>
      {picking && (
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-2 gap-1.5 bg-paper p-1.5" onPointerDown={(e) => e.stopPropagation()}>
          {Array.from({ length: DEVICE_TRACKS }, (_, t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === track}
              onClick={() => onChoose(t)}
              className={clsx(BIG, 'flex-col gap-0.5 text-[15px]', t === track ? SOLID : OUTLINE)}
            >
              <span className="mono flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: LANE_COLORS[t] }} />T{t + 1}</span>
              {machineName(params[t]) && <span className="text-[12px] font-normal opacity-70">{machineName(params[t])}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// LLM

const STYLES = ['Deep house', 'Chicago jack', 'Garage shuffle', 'Minimal groove', 'Disco filter', 'Afro house'];
const LLM_STEPS = 32;

/** A field for the keyboard, and styles to tap for when there is none. */
export function LlmTile() {
  const [prompt, setPrompt] = useState('');
  const { generate, busy, error, made, canUndo, restore } = useGenerator();
  const [typing, setTyping] = useState(false);
  const tile = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const close = useCallback(() => {
    setTyping(false);
    field.current?.blur();
  }, []);
  const [asked, setAsked] = useState<string | null>(null);
  const run = (text: string) => {
    setAsked(text);
    void generate(text, LLM_STEPS);
  };

  return (
    <div ref={tile} className="flex h-full flex-col gap-3 p-3">
      <textarea
        ref={field}
        value={prompt}
        // The keyboard below stands in for the system's, which a touch display may not have.
        inputMode="none"
        onFocus={() => setTyping(true)}
        onPointerDown={() => setTyping(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            close();
          }
        }}
        aria-label="Describe the pattern"
        placeholder="Describe a groove"
        maxLength={500}
        onChange={(e) => setPrompt(e.target.value)}
        className={clsx('h-[110px] shrink-0 resize-none rounded-part border p-3 text-[16px] placeholder:text-muted', typing ? 'border-2 border-ink' : 'border-ink')}
      />
      {typing && (
        <Keyboard
          anchor={tile}
          field={field}
          onKey={(k) => setPrompt((p) => (p + k).slice(0, 500))}
          onBackspace={() => setPrompt((p) => p.slice(0, -1))}
          onClose={close}
        />
      )}
      <button type="button" disabled={busy || !prompt.trim()} onClick={() => run(prompt)} className={clsx(BIG, SOLID, 'h-16 shrink-0 text-[17px]')}>
        <Sparkles className="size-5" /> {busy && asked === prompt ? 'Writing' : 'Generate'}
      </button>
      <div className="grid min-h-0 flex-1 grid-cols-2 auto-rows-fr gap-2">
        {STYLES.map((s) => (
          <button key={s} type="button" disabled={busy} onClick={() => run(s)} className={clsx(BIG, OUTLINE, 'px-2 text-center text-[15px]', busy && asked === s && 'animate-pulse')}>
            {s}
          </button>
        ))}
      </div>
      {(error || made) && (
        <div className="flex h-12 shrink-0 items-center gap-2">
          <p className={clsx('min-w-0 flex-1 truncate text-[14px]', error ? 'text-live-dark' : 'text-muted')}>{error ?? made}</p>
          {canUndo && !error && (
            <button type="button" aria-label="Undo" onClick={restore} className={clsx(BIG, OUTLINE, 'size-12')}>
              <Undo2 className="size-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Sequencer

const MUTE_HOLD_MS = 2000;

/** A row's colour: a tap plays its sound, a two-second hold mutes or unmutes the row. */
function LaneButton({ lane, solo, muted, onTap, onHold }: { lane: number; solo: boolean; muted: boolean; onTap: () => void; onHold: () => void }) {
  const timer = useRef<number | null>(null);
  const held = useRef(false);
  const [holding, setHolding] = useState(false);
  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  useEffect(() => cancel, []);
  return (
    <button
      type="button"
      aria-label={`Hear row ${lane + 1}, hold to ${muted ? 'unmute' : 'mute'}`}
      aria-pressed={muted}
      onPointerDown={() => {
        held.current = false;
        cancel();
        setHolding(true);
        timer.current = window.setTimeout(() => {
          timer.current = null;
          held.current = true;
          setHolding(false);
          onHold();
        }, MUTE_HOLD_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onClick={() => {
        if (held.current) held.current = false;
        else onTap();
      }}
      className={clsx(
        'relative w-14 shrink-0 cursor-pointer overflow-hidden rounded-part mono text-[16px] font-semibold text-paper',
        solo && 'outline-3 outline-offset-2 outline-ink',
      )}
      style={{ background: LANE_COLORS[lane], opacity: muted ? 0.3 : 1 }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 origin-left bg-ink/40"
        style={{ transform: `scaleX(${holding ? 1 : 0})`, transition: holding ? `transform ${MUTE_HOLD_MS}ms linear` : 'none' }}
      />
      {muted && <span className="relative">M</span>}
    </button>
  );
}

/** Tap a step to write or clear it. Tap a colour to hear the row and point the pad at it, hold it two seconds to mute the row. */
export function SequencerTile() {
  const pattern = useProject((s) => s.pattern());
  const page = useProject((s) => s.page);
  const setTop = useProject((s) => s.setTop);
  const toggleStep = useProject((s) => s.toggleStep);
  const toggleMute = useProject((s) => s.toggleMute);
  const matchRows = useProject((s) => s.matchRows);
  const solo = useLive((s) => s.soloTrack);
  const playing = useLive((s) => s.playing);
  const playStep = useLive((s) => s.step);

  const pages = Math.max(1, pattern.length / 16);
  const shown = Math.min(page, pages - 1);
  const lanes = Array.from({ length: LANES }, (_, l) => l).filter((l) => l < MATCH_LANE || matchRows[l - MATCH_LANE]);

  const audition = (lane: number) => {
    if (lane >= MATCH_LANE) transport.triggerMatch(lane);
    else if (lane === CHOPS_LANE) audio.playSlice(useLive.getState().selectedSlice, performance.now());
    else if (lane === FM_LANE) transport.triggerFm();
    else {
      useLive.getState().set({ soloTrack: lane });
      transport.trigger(lane);
    }
  };

  return (
    <div className="flex h-full gap-3 p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {lanes.map((lane) => (
          <div key={lane} className={clsx('flex min-h-0 flex-1 gap-1', lane === CHOPS_LANE && 'mt-2')}>
            <LaneButton lane={lane} solo={lane === solo} muted={!!pattern.muted[lane]} onTap={() => audition(lane)} onHold={() => toggleMute(lane)} />
            {Array.from({ length: 16 }, (_, i) => {
              const index = shown * 16 + i;
              const step = pattern.lanes[lane][index];
              const now = playing && playStep === index;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Row ${lane + 1} step ${index + 1}${step ? ', on' : ''}`}
                  aria-pressed={!!step}
                  onClick={() => toggleStep(lane, index, lane === CHOPS_LANE && !step ? { slice: useLive.getState().selectedSlice } : undefined)}
                  className={clsx(
                    'min-w-0 flex-1 cursor-pointer rounded-[3px] border',
                    !step && (Math.floor(i / 4) % 2 === 0 ? 'border-step-border bg-wash' : 'border-step-border bg-paper'),
                    now && 'outline-2 outline-offset-1 outline-live',
                  )}
                  style={step ? { background: LANE_COLORS[lane], borderColor: LANE_COLORS[lane], opacity: (pattern.muted[lane] ? 0.3 : 0.45) + (step.vel / 127) * 0.55 } : undefined}
                />
              );
            })}
          </div>
        ))}
      </div>
      {pages > 1 && (
        <div className="flex w-14 shrink-0 flex-col gap-1.5">
          {Array.from({ length: pages }, (_, p) => (
            <button
              key={p}
              type="button"
              aria-label={`Steps ${p * 16 + 1} to ${(p + 1) * 16}`}
              onClick={() => setTop({ page: p })}
              className={clsx(BIG, 'mono flex-1 text-[16px]', p === shown ? SOLID : OUTLINE)}
            >
              {p + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Spectrogram and Spectrum

const DB_FLOOR = -95;

/** Low notes at the bottom, newest sound on the right. */
export function SpectrogramTile({ id }: { id: string }) {
  const analyser = useInput(id);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [box, { w: W, h: H }] = useBoxSize();
  const bins = useRef<Float32Array<ArrayBuffer> | null>(null);
  const frame = useRef(0);

  useAnimation(() => {
    const c = canvas.current;
    if (!c || !analyser || !W || !H) return;
    const g = c.getContext('2d')!;
    if (!bins.current) bins.current = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(bins.current);
    frame.current++;
    if (frame.current % 2) return;
    g.drawImage(c, -2, 0);
    const RAMP = rampNow();
    const image = g.createImageData(2, H);
    const binHz = audio.ctx!.sampleRate / ANALYSER_FFT;
    for (let y = 0; y < H; y++) {
      const f = FREQ_MIN * (FREQ_MAX / FREQ_MIN) ** (1 - y / H);
      const v = bins.current[Math.min(bins.current.length - 1, Math.round(f / binHz))];
      const level = Math.max(0, Math.min(255, ((v - DB_FLOOR) / 75) * 255));
      const [r, gr, b] = RAMP[Math.floor(isFinite(level) ? level : 0)];
      image.data.set([r, gr, b, 255, r, gr, b, 255], y * 8);
    }
    g.putImageData(image, W - 2, 0);
  }, !!analyser);

  return (
    <div ref={box} className="absolute inset-0">
      <canvas ref={canvas} width={W} height={H} className="block size-full" aria-label="Spectrogram" />
    </div>
  );
}

/** The live frequency curve, low on the left. */
export function SpectrumTile({ id }: { id: string }) {
  const analyser = useInput(id);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [box, { w: W, h: H }] = useBoxSize();
  const bins = useRef<Float32Array<ArrayBuffer> | null>(null);
  const smooth = useRef<Float32Array | null>(null);

  useAnimation(() => {
    const c = canvas.current;
    if (!c || !analyser || !W || !H) return;
    if (!bins.current) {
      bins.current = new Float32Array(analyser.frequencyBinCount);
      smooth.current = new Float32Array(analyser.frequencyBinCount).fill(-120);
    }
    const f = bins.current;
    const s = smooth.current!;
    analyser.getFloatFrequencyData(f);
    for (let i = 0; i < f.length; i++) {
      const v = isFinite(f[i]) ? f[i] : -120;
      s[i] = v > s[i] ? v : s[i] * 0.86 + v * 0.14;
    }
    const g = c.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, W, H);
    g.strokeStyle = cssColor('grid');
    g.lineWidth = 1;
    g.beginPath();
    for (const fq of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
      const x = (Math.log(fq / FREQ_MIN) / Math.log(FREQ_MAX / FREQ_MIN)) * W;
      g.moveTo(x, 0);
      g.lineTo(x, H);
    }
    g.stroke();
    const binHz = audio.ctx!.sampleRate / ANALYSER_FFT;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x < W; x += 2) {
      const fq = FREQ_MIN * (FREQ_MAX / FREQ_MIN) ** (x / W);
      const v = s[Math.min(s.length - 1, Math.round(fq / binHz))];
      g.lineTo(x, Math.min(H, Math.max(0, ((-v - 10) / 80) * H)));
    }
    g.lineTo(W, H);
    g.closePath();
    const ink = cssColor('ink');
    g.fillStyle = ink;
    g.globalAlpha = 0.1;
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = ink;
    g.lineWidth = 2.5;
    g.stroke();
  }, !!analyser);

  return (
    <div ref={box} className="absolute inset-0">
      <canvas ref={canvas} width={W * 2} height={H * 2} className="block size-full" aria-label="Live frequency spectrum" />
    </div>
  );
}

// Recorder

/** One button. The take goes straight to the Chopper and to Sample to Preset. */
export function RecorderTile() {
  const recording = useLive((s) => s.recording);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [take, setTake] = useState<AudioBuffer | null>(null);
  const [time, setTime] = useState(0);
  const ring = useRef<HTMLSpanElement>(null);
  const wave = useRef<HTMLCanvasElement>(null);
  const dark = useTheme((s) => s.dark);

  useEffect(() => {
    if (!recording) return;
    const started = performance.now();
    const data = new Float32Array(2048);
    let id = 0;
    const loop = () => {
      audio.micAnalyser.getFloatTimeDomainData(data);
      let p = 0;
      for (const v of data) p = Math.max(p, Math.abs(v));
      if (ring.current) ring.current.style.transform = `scale(${1 + Math.min(1, p) * 0.45})`;
      setTime((performance.now() - started) / 1000);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      if (ring.current) ring.current.style.transform = '';
    };
  }, [recording]);

  useEffect(() => {
    if (take && wave.current) drawWave(wave.current, take);
  }, [take, dark]);

  const record = async () => {
    if (recording) {
      audio.stopRecording();
      return;
    }
    setError(null);
    setBusy(true);
    try {
      // The interface's mic input when studio setup found it, otherwise the system default.
      const { deviceId, channel } = micChoice();
      await audio.armRecorder(deviceId, channel);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      setError(INPUT_ERRORS[name] ?? 'Could not open the input.');
      setBusy(false);
      return;
    }
    setBusy(false);
    try {
      const next = await audio.startRecording();
      setTake(next);
      audio.loadChopBuffer(next, `Recording ${next.duration.toFixed(1)} s`);
    } catch {
      setError('The recording could not be read. Try again.');
    } finally {
      audio.disarmRecorder();
    }
  };

  return (
    <div className="flex h-full flex-col items-center p-3">
      <div className="grid w-full flex-1 place-items-center">
        <button
          type="button"
          aria-label={recording ? 'Stop recording' : 'Record'}
          disabled={busy}
          onClick={() => void record()}
          className="relative grid size-44 cursor-pointer place-items-center rounded-full"
        >
          <span ref={ring} className={clsx('absolute inset-0 rounded-full transition-transform duration-75', recording ? 'bg-live/20' : 'bg-grid')} />
          <span className={clsx('relative grid size-32 place-items-center rounded-full border-2', recording ? 'border-live-dark bg-live-dark' : 'border-ink bg-paper')}>
            {recording ? <Square className="size-10 text-paper" fill="currentColor" /> : <Circle className="size-14 text-live" fill="currentColor" />}
          </span>
        </button>
      </div>
      <p className="mono h-9 text-[24px]">{recording || take ? `${(recording ? time : take!.duration).toFixed(1)} s` : ''}</p>
      {error && <p className="mb-2 text-center text-[14px] text-live-dark">{error}</p>}
      {take && !recording && (
        <button type="button" aria-label="Play the take" onClick={() => audio.previewBuffer(take)} className="flex h-20 w-full shrink-0 cursor-pointer items-center gap-3 rounded-part border border-ink px-3 active:bg-grid">
          <Play className="size-6 shrink-0" fill="currentColor" />
          <canvas ref={wave} width={600} height={120} className="block h-[60px] min-w-0 flex-1" />
        </button>
      )}
    </div>
  );
}

// Sampling the FM-1

/** The take without the quiet before the first note and after the last, or null if nothing was heard. */
function trimSilence(data: Float32Array, sampleRate: number) {
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  if (peak < 0.003) return null;
  const gate = peak * 0.05;
  let start = 0;
  while (start < data.length && Math.abs(data[start]) < gate) start++;
  let end = data.length - 1;
  while (end > start && Math.abs(data[end]) < gate * 0.5) end--;
  // A little room either side, so the attack and the tail are kept whole.
  return data.slice(Math.max(0, start - Math.floor(sampleRate * 0.005)), Math.min(data.length, end + Math.floor(sampleRate * 0.08)));
}

/**
 * Records the FM-1 from its audio input, puts the take in the Chopper, and gives the whole
 * take its own Sequencer row, under FM-1, that plays from the laptop.
 */
export function useFmSampler() {
  const fmAudio = useLive((s) => s.fmAudio);
  const recording = useLive((s) => s.recording);
  const [capturing, setCapturing] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const toggle = async () => {
    if (capturing) {
      audio.stopRecording();
      return;
    }
    setNote(null);
    // While its keys play slices the FM-1 is silent; it has to be heard to be sampled.
    if (useProject.getState().fmKeysChops) {
      useProject.getState().setTop({ fmKeysChops: false });
      audio.applyFmLevel();
    }
    setCapturing(true);
    try {
      const take = await audio.startFmCapture();
      const data = trimSilence(toMono(take), take.sampleRate);
      if (!data) {
        setNote('Nothing heard from the FM-1. Check its level into the interface.');
        return;
      }
      const buffer = audio.ctx!.createBuffer(1, data.length, take.sampleRate);
      buffer.getChannelData(0).set(data);
      const rows = useProject.getState().matchRows;
      const name = `FM-1 take ${rows.filter((r) => r?.name.startsWith('FM-1 take')).length + 1}`;
      audio.loadChopBuffer(buffer, name);
      const id = crypto.randomUUID();
      await audio.addMatch(id, data, take.sampleRate);
      const lane = useProject.getState().addMatchRow({ id, name });
      if (lane === null) {
        audio.removeMatch(id);
        setNote('In the Chopper. All four extra rows are taken: clear one in the Sequencer for a row.');
        return;
      }
      audio.sync(useProject.getState().nodes, useProject.getState().edges);
      setNote(`${name} is in the Chopper and has its own Sequencer row (${LANE_NAMES[lane]})`);
    } catch {
      setNote('Could not record the FM-1. Set up studio again.');
    } finally {
      setCapturing(false);
    }
  };

  const blocker = fmAudio !== 'connected' ? 'FM-1 audio is not connected. Tap the studio button in the top bar.' : recording && !capturing ? 'Another recording is running' : null;
  return { capturing, toggle, note, blocker };
}

/** Starts and stops sampling the FM-1. */
export function SampleFmButton({ sampler, className }: { sampler: ReturnType<typeof useFmSampler>; className?: string }) {
  const { capturing, toggle, blocker } = sampler;
  return (
    <button
      type="button"
      disabled={!!blocker}
      title={blocker ?? 'Play the FM-1, then stop. The take goes to the Chopper and gets its own Sequencer row.'}
      onClick={() => void toggle()}
      className={clsx(BIG, capturing ? 'border-live-dark bg-live-dark text-paper' : OUTLINE, className)}
    >
      {capturing ? <Square className="size-5" fill="currentColor" /> : <Circle className="size-5 text-live" fill="currentColor" />}
      {capturing ? 'Stop' : 'Sample FM-1'}
    </button>
  );
}

// Chopper

/** Slices as pads. Tap one to hear it; the Chops row plays the last one tapped. */
export function ChopperTile() {
  const chop = useLive((s) => s.chop);
  const version = useLive((s) => s.chopPeaksVersion);
  const selected = useLive((s) => s.selectedSlice);
  const slices = useProject((s) => s.slices);
  const chopSteps = useProject((s) => s.chopSteps);
  const fmKeys = useProject((s) => s.fmKeysChops);
  const fmConnected = useLive((s) => s.fmMidi);
  const [laid, setLaid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wave = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const sampler = useFmSampler();
  const dark = useTheme((s) => s.dark);

  useEffect(() => {
    if (audio.chopBuffer && wave.current) drawWave(wave.current, audio.chopBuffer);
  }, [version, chop, dark]);
  useEffect(() => setLaid(false), [version, chop]);

  const open = async (f: File) => {
    setError(null);
    try {
      await audio.loadChop(await f.arrayBuffer(), f.name);
    } catch {
      setError(`Could not read ${f.name}.`);
    }
  };

  const hit = (i: number) => {
    useLive.getState().set({ selectedSlice: i });
    audio.playSlice(i, performance.now());
  };

  const layOut = () => {
    const s = useProject.getState();
    const pattern = s.pattern();
    const lane = emptyLane();
    for (let i = 0; i < Math.min(slices.length, pattern.length); i++) lane[i] = newStep({ slice: i });
    const patterns = [...s.patterns];
    patterns[s.current] = { ...pattern, lanes: pattern.lanes.map((l, i) => (i === CHOPS_LANE ? lane : l)) };
    s.setTop({ patterns });
    setLaid(true);
  };

  const sampleLen = audio.chopBuffer?.length ?? 1;
  const span = audio.sliceSpan(selected);
  const input = <input ref={file} type="file" accept="audio/*" hidden onChange={(e) => e.target.files?.[0] && void open(e.target.files[0])} />;

  if (!chop) {
    return (
      <div className="flex h-full flex-col gap-3 p-3">
        {input}
        <button type="button" onClick={() => file.current?.click()} className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-3 rounded-part text-[17px] font-semibold active:bg-grid">
          <FolderOpen className="size-12" />
          Open a sound
          {error && <span className="text-[14px] font-normal text-live-dark">{error}</span>}
        </button>
        <SampleFmButton sampler={sampler} className="h-20 shrink-0 text-[17px]" />
        <p className="h-5 shrink-0 truncate text-center text-[14px] text-muted">{sampler.note ?? sampler.blocker ?? 'Or play the FM-1 into the Chopper'}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      {input}
      <div className="flex h-14 shrink-0 gap-2">
        {[8, 16, 32].map((n) => (
          <button key={n} type="button" onClick={() => audio.sliceBy('grid', n)} className={clsx(BIG, 'mono flex-1 text-[17px]', chopSteps === n ? SOLID : OUTLINE)}>
            {n}
          </button>
        ))}
        <button type="button" aria-label="Open another sound" onClick={() => file.current?.click()} className={clsx(BIG, OUTLINE, 'w-14')}>
          <FolderOpen className="size-5" />
        </button>
      </div>
      <div className="grid h-14 shrink-0 grid-cols-3 gap-2">
        <button
          type="button"
          aria-pressed={fmKeys}
          aria-label="FM-1 keys play the slices"
          title={fmConnected ? 'The FM-1 becomes a keyboard for the slices: C2 plays slice 1, each key up the next. Its own sound is off meanwhile.' : 'Connect the FM-1 to play slices from its keys'}
          onClick={() => {
            useProject.getState().setTop({ fmKeysChops: !fmKeys });
            audio.applyFmLevel();
          }}
          className={clsx(BIG, fmKeys ? SOLID : OUTLINE, 'px-2 text-[15px]')}
        >
          <KeyboardMusic className="size-5" /> Keys
        </button>
        <button type="button" aria-label="Lay the slices on the Chops row" onClick={layOut} className={clsx(BIG, laid ? SOLID : OUTLINE, 'px-2 text-[15px]')}>
          <ListPlus className="size-5" /> To Chops
        </button>
        <SampleFmButton sampler={sampler} className="px-2 text-[15px]" />
      </div>
      <div className="relative h-[120px] shrink-0 rounded-part border border-ink">
        <canvas ref={wave} width={1400} height={240} className="block size-full" />
        {span && <span className="pointer-events-none absolute inset-y-0 bg-ink/10" style={{ left: `${(span.start / sampleLen) * 100}%`, width: `${((span.end - span.start) / sampleLen) * 100}%` }} />}
        {slices.map((s, i) => <span key={i} className="pointer-events-none absolute inset-y-0 w-px bg-[#0b8ea6]" style={{ left: `${(s / sampleLen) * 100}%` }} />)}
      </div>
      {(sampler.note || fmKeys) && (
        <p className={clsx('h-5 shrink-0 truncate text-[14px]', fmKeys && !sampler.note ? 'text-live-dark' : 'text-muted')}>
          {sampler.note ?? 'FM-1 keys play these slices, so its own sound is off. Tap Keys to hear the FM-1 again.'}
        </p>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-8 auto-rows-fr gap-1.5">
        {slices.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Slice ${i + 1}`}
            onPointerDown={() => hit(i)}
            className={clsx('mono cursor-pointer rounded-part border border-ink text-[16px] select-none', i === selected ? 'bg-ink text-paper' : 'bg-paper active:bg-grid')}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

// Sample to Preset

const PRESET_TRACK = 5;

/** Finds the Cycles sound nearest the recorded hit, on T6, then compares the two. */
export function PresetTile() {
  const chop = useLive((s) => s.chop);
  const midiStatus = useLive((s) => s.midi);
  const audioStatus = useLive((s) => s.audio);
  const playing = useLive((s) => s.playing);
  const [progress, setProgress] = useState<PresetProgress | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<{ result: PresetResult; target: Float32Array; sampleRate: number } | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const blocker =
    !chop ? 'Record a sound first'
    : midiStatus !== 'connected' || audioStatus !== 'connected' ? 'Connect the Cycles first'
    : playing ? 'Stop to search'
    : null;

  const start = async () => {
    const buffer = audio.chopBuffer;
    if (!buffer) return;
    const target = trimTarget(toMono(buffer), buffer.sampleRate);
    if (!target) {
      setError('Too quiet to match');
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setError(null);
    setFound(null);
    setProgress(null);
    setRunning(true);
    try {
      const result = await runPresetSearch(target, buffer.sampleRate, PRESET_TRACK, controller.signal, setProgress);
      if (result) {
        setFound({ result, target, sampleRate: buffer.sampleRate });
        applyPreset(PRESET_TRACK, result);
      } else if (!controller.signal.aborted) setError('No trial made a usable sound');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The search stopped');
    } finally {
      setRunning(false);
    }
  };

  const play = (data: Float32Array, sampleRate: number) => {
    const buffer = audio.ctx!.createBuffer(1, data.length, sampleRate);
    buffer.getChannelData(0).set(data);
    audio.previewBuffer(buffer);
  };

  const shown = running ? progress?.best : found?.result;
  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        {shown ? (
          <>
            <span className="mono text-[64px] leading-none">{matchPercent(shown.distance)}%</span>
            <span className="text-[16px]">{shown.candidate.machine} on T{PRESET_TRACK + 1}</span>
          </>
        ) : (
          <Search className="size-14 text-line" />
        )}
        {running && <span className="mono text-[15px] text-muted">{progress?.trial ?? 0} / {progress?.total ?? 150}</span>}
        {(error || (blocker && !running && !found)) && <span className="text-[15px] text-muted">{error ?? blocker}</span>}
        {/* The search cannot put the old sound back, so this one line stays. */}
        {!error && !blocker && !running && <span className="text-[15px] text-muted">Replaces the sound on T{PRESET_TRACK + 1}</span>}
      </div>
      {found && !running && (
        <div className="grid h-16 shrink-0 grid-cols-2 gap-2">
          <button type="button" onClick={() => play(found.target, found.sampleRate)} className={clsx(BIG, OUTLINE, 'text-[15px]')}><Play className="size-5" /> Mine</button>
          <button type="button" onClick={() => transport.trigger(PRESET_TRACK)} className={clsx(BIG, OUTLINE, 'text-[15px]')}><Play className="size-5" /> Cycles</button>
        </div>
      )}
      {running ? (
        <button type="button" onClick={() => abort.current?.abort()} className={clsx(BIG, 'h-20 shrink-0 border-live-dark bg-live-dark text-[18px] text-paper')}>Stop</button>
      ) : (
        <button type="button" disabled={!!blocker} onClick={() => void start()} className={clsx(BIG, SOLID, 'h-20 shrink-0 text-[18px]')}>
          <Search className="size-5" /> {found ? 'Search again' : 'Find preset'}
        </button>
      )}
    </div>
  );
}

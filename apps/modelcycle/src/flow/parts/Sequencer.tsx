import { memo, useEffect, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { clsx } from 'clsx';
import { ChevronLeft, ChevronRight, ListMusic, Trash2, X } from 'lucide-react';
import { transport } from '@/engine/transport';
import { CC, CHOPS_LANE, DEVICE_TRACKS, FM_LANE, LANE_COLORS, LANE_NAMES, MACHINES, MATCH_LANE, patternName, shownLanes } from '@/lib/cycles';
import { KIT_LANE_NAMES } from '@/lib/kits';
import { sendSummary } from '@/lib/send';
import { STARTER_SOUNDS } from '@/lib/sounds';
import { audio } from '@/engine/audio';
import type { Pattern, Step } from '@/lib/pattern';
import { mirrorProblem, useLive } from '@/store/live';
import { useProject } from '@/store/project';
import { Button, Fader, Segmented, Select, Slider, Tip } from '@/components/ui';
import { Part } from '../Part';
import { SEQ_SPANS, sequencerWidth, STEP_WIDTH } from '../defaults';
import { SendToCycles } from './SendToCycles';
import { AddRow, ExportMp3 } from './SequencerExtras';
import { openBrowser } from './SoundBrowser';
import { findSound } from '@/lib/catalog';
import { type GaugeId, LoopGauges } from './LoopGauges';
import { useLoopMetrics } from '@/engine/loopMetrics';
import { keyLabel, NOTE_NAMES } from '@/lib/loopMetrics';

const CELL = 34;
const GAP = 2;
const LABEL = 248;

/** Auto, then the 24 keys: minor first, as most loops here are. */
const KEY_OPTIONS = [
  { value: 'auto', label: 'Key: auto' },
  ...[true, false].flatMap((minor) => NOTE_NAMES.map((n, tonic) => ({ value: `${tonic}:${minor ? 'm' : 'M'}`, label: keyLabel(tonic, minor) }))),
];

const noteName = (n: number) => `${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12]}${Math.floor(n / 12) - 2}`;

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

function Playhead({ start, cols }: { start: number; cols: number }) {
  const playing = useLive((s) => s.playing);
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const draw = () => {
      const position = transport.playheadPosition();
      const col = (REDUCED.matches ? Math.floor(position) : position) - start;
      const el = line.current;
      if (el) {
        el.style.display = col >= 0 && col < cols ? '' : 'none';
        el.style.transform = `translateX(${col * (CELL + GAP)}px)`;
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [playing, start, cols]);
  if (!playing) return null;
  return <div ref={line} className="pointer-events-none absolute -top-1 -bottom-1 z-10 w-[2px] bg-live will-change-transform" style={{ left: LABEL - 1 }} />;
}

const StepCell = memo(function StepCell({
  lane, index, step, muted, selected, swing, onDevice, marked, onDown, onClickStep, onEnter, onContext,
}: {
  lane: number; index: number; step: Step | null; muted: boolean; selected: boolean; swing: number; onDevice: boolean;
  /** Behind the loop gauge that is open: an outside note, a clash, a flam or a crowded low end. */
  marked: boolean;
  onDown: (lane: number, index: number) => void;
  onClickStep: (lane: number, index: number) => void;
  onEnter: (lane: number, index: number) => void;
  onContext: (lane: number, index: number) => void;
}) {
  const color = LANE_COLORS[lane];
  const late = step ? (index % 2 ? (2 * swing) / 100 - 1 : 0) + step.micro / 24 : 0;
  return (
    <button
      type="button"
      aria-label={`${LANE_NAMES[lane]} step ${index + 1}${step ? ', on' : ', off'}${onDevice ? ', playing on the Cycles' : ''}`}
      aria-pressed={!!step}
      onPointerDown={(e) => {
        // A finger may be starting to pan the canvas, so touch waits for the tap's click.
        if (e.button === 0 && e.pointerType !== 'touch') {
          e.currentTarget.releasePointerCapture?.(e.pointerId);
          onDown(lane, index);
        }
      }}
      onClick={() => onClickStep(lane, index)}
      onPointerEnter={() => onEnter(lane, index)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContext(lane, index);
      }}
      title={onDevice && !step ? 'Playing on the Cycles. Capture it to edit it here.' : undefined}
      className={clsx(
        'relative cursor-pointer overflow-hidden rounded-[2px] border',
        'border-step-border',
        !step && !onDevice && (Math.floor(index / 4) % 2 === 0 ? 'bg-wash hover:bg-line' : 'bg-paper hover:bg-wash'),
        selected && 'ring-2 ring-ink ring-offset-1',
        marked && 'outline-2 -outline-offset-2 outline-live',
      )}
      style={{
        width: CELL, height: 30,
        // Steps heard from the Cycles look the same as steps written here.
        ...(step ? { backgroundColor: color, borderColor: color, opacity: 0.4 + (step.vel / 127) * 0.6 } : onDevice ? { backgroundColor: color, borderColor: color } : {}),
      }}
    >
      {step && muted && <span className="step-muted absolute inset-0" />}
      {marked && <span className="absolute bottom-0.5 left-0.5 size-1.5 rounded-full border border-paper bg-live" />}
      {step && late !== 0 && step.slice === undefined && (
        // White tick: where the hit really lands inside the step.
        <span className="absolute inset-y-1 w-[2px] bg-paper" style={{ left: `${Math.max(0, Math.min(94, 50 + late * 50))}%` }} />
      )}
      {step && step.chance < 100 && <span className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-paper" />}
      {step?.slice !== undefined && <span className="mono absolute inset-0 grid place-items-center text-[10px] text-paper">{step.slice + 1}</span>}
    </button>
  );
});

function LaneHead({ lane }: { lane: number }) {
  const muted = useProject((s) => s.pattern().muted[lane]);
  const toggleMute = useProject((s) => s.toggleMute);
  const shift = useProject((s) => s.shift);
  const clearLane = useProject((s) => s.clearLane);
  const machineValue = useLive((s) => s.deviceParams[lane]?.[CC.machine]);
  const onKit = useLive((s) => s.midi !== 'connected');
  const flash = useLive((s) => s.laneFlash[lane]);
  const ref = useRef<HTMLSpanElement>(null);
  const selectedSlice = useLive((s) => s.selectedSlice);
  const matchRow = useProject((s) => (lane >= MATCH_LANE ? s.matchRows[lane - MATCH_LANE] : null));
  const laneEmpty = useProject((s) => !s.pattern().lanes[lane].some(Boolean));
  const removeMatchRow = useProject((s) => s.removeMatchRow);
  const sampleName = useProject((s) => (lane < DEVICE_TRACKS ? findSound(s.trackSample[lane])?.sound.name : undefined));
  const browsing = useLive((s) => s.browseLane === lane);
  const soundName = useProject((s) => {
    if (lane >= DEVICE_TRACKS) return undefined;
    const id = s.trackSound[lane];
    return id ? (s.mySounds.find((x) => x.id === id) ?? STARTER_SOUNDS.find((x) => x.id === id))?.name : undefined;
  });

  useEffect(() => {
    if (flash) ref.current?.animate([{ background: 'var(--color-live)' }, { background: LANE_COLORS[lane] }], { duration: 160 });
  }, [flash, lane]);

  const name = LANE_NAMES[lane];
  const machine = lane < 6 && machineValue !== undefined ? MACHINES[machineValue] : null;
  const kitName = lane < 6 && !machine && onKit ? KIT_LANE_NAMES[lane] : null;

  return (
    <div className="flex items-center gap-1" style={{ width: LABEL - 6 }}>
      <Tip text={matchRow ? `${matchRow.name}. Plays from the laptop` : soundName ? `${soundName} on ${name}. Trigger this track on the Cycles` : lane === CHOPS_LANE ? 'Plays the selected slice, from the laptop' : lane === FM_LANE ? 'Plays a note on the FM-1' : 'Trigger this track on the Cycles'}>
        <button
          type="button"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left text-xs font-medium hover:underline"
          onClick={() => (matchRow ? transport.triggerMatch(lane) : lane === CHOPS_LANE ? audio.playSlice(selectedSlice, performance.now()) : lane === FM_LANE ? transport.triggerFm() : transport.trigger(lane))}
        >
          <span ref={ref} className="size-2.5 shrink-0" style={{ background: LANE_COLORS[lane] }} />
          <span className="truncate">{matchRow?.name ?? (onKit ? sampleName : undefined) ?? soundName ?? kitName ?? (machine ? `${name} ${machine}` : name)}</span>
        </button>
      </Tip>
      {(lane < DEVICE_TRACKS || matchRow) && (
        <Tip text="Change this row's sound in the Sound browser">
          <Button size="icon" variant="ghost" pressed={browsing} className={browsing ? 'bg-line' : undefined} aria-label={`Change ${name} sound`} onClick={() => openBrowser(lane)}><ListMusic className="size-3.5" /></Button>
        </Tip>
      )}
      <Button size="icon" variant="ghost" aria-label={`Shift ${name} left`} onClick={() => shift(lane, -1)}><ChevronLeft className="size-3.5" /></Button>
      <Button size="icon" variant="ghost" aria-label={`Shift ${name} right`} onClick={() => shift(lane, 1)}><ChevronRight className="size-3.5" /></Button>
      {matchRow && laneEmpty ? (
        <Tip text="Remove this row"><Button size="icon" variant="ghost" aria-label={`Remove ${name} row`} onClick={() => { audio.removeMatch(matchRow.id); removeMatchRow(lane); }}><X className="size-3.5" /></Button></Tip>
      ) : (
        <Tip text="Clear this lane"><Button size="icon" variant="ghost" aria-label={`Clear ${name}`} onClick={() => clearLane(lane)}><Trash2 className="size-3" /></Button></Tip>
      )}
      <Button size="icon" pressed={muted} aria-label={`Mute ${name}`} className="text-[10px]" onClick={() => toggleMute(lane)}>M</Button>
    </div>
  );
}

/** T1 to T6 set Level on the Cycles over MIDI; Chops and FM-1 are audio levels in the app. */
function LaneVolume({ lane }: { lane: number }) {
  const known = useLive((s) => s.deviceParams[lane]?.[CC.level]);
  const chopLevel = useProject((s) => s.chopLevel);
  const fmLevel = useProject((s) => s.fmLevel);
  const row = useProject((s) => (lane >= MATCH_LANE ? s.matchRows[lane - MATCH_LANE] : null));
  const renameMatchRow = useProject((s) => s.renameMatchRow);
  const sendParam = useProject((s) => s.sendParam);
  const setTop = useProject((s) => s.setTop);
  const label = `${LANE_NAMES[lane]} volume`;
  if (lane === CHOPS_LANE) return <Fader label={label} value={chopLevel} max={1} onChange={(v) => { setTop({ chopLevel: v }); audio.setChopLevel(v); }} />;
  if (lane >= MATCH_LANE) {
    // Each extra row has its own volume.
    if (!row) return null;
    return <Fader label={`${row.name} volume`} value={row.level ?? 1} max={1} onChange={(v) => { renameMatchRow(lane, { ...row, level: v }); audio.setRowLevel(row.id, v); }} />;
  }
  if (lane === FM_LANE) return <Fader label={label} value={fmLevel} max={1} onChange={(v) => { setTop({ fmLevel: v }); audio.setFmLevel(v); }} />;
  return <Fader label={label} value={known} max={127} onChange={(v) => sendParam(lane, 'level', Math.round(v))} />;
}

/**
 * The Sequencer's bottom-right corner: drag it right to show 32, 48 or 64 steps side by side.
 * The width snaps to whole sets of 16 steps.
 */
function ResizeCorner() {
  const span = useProject((s) => s.seqSpan);
  const setSeqSpan = useProject((s) => s.setSeqSpan);
  const { getZoom } = useReactFlow();
  const drag = useRef<{ x: number; width: number; zoom: number } | null>(null);
  const snap = (width: number) => {
    const extra = Math.round((width - sequencerWidth(16)) / STEP_WIDTH / 16) * 16;
    return Math.max(SEQ_SPANS[0], Math.min(SEQ_SPANS[SEQ_SPANS.length - 1], 16 + extra));
  };
  return (
    <Tip text="Drag to show more steps side by side">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Steps shown side by side"
        aria-valuemin={16}
        aria-valuemax={64}
        aria-valuenow={span}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, width: sequencerWidth(span), zoom: getZoom() };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) setSeqSpan(snap(d.width + (e.clientX - d.x) / d.zoom));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(e) => {
          const i = SEQ_SPANS.indexOf(span);
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setSeqSpan(SEQ_SPANS[Math.min(SEQ_SPANS.length - 1, i + 1)]);
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setSeqSpan(SEQ_SPANS[Math.max(0, i - 1)]);
        }}
        className="nodrag nopan absolute right-0 bottom-0 z-20 size-4 cursor-nwse-resize touch-none"
      >
        <svg viewBox="0 0 16 16" className="size-4 text-muted hover:text-ink" aria-hidden>
          <path d="M14 6 6 14M14 10l-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        </svg>
      </div>
    </Tip>
  );
}

function Inspector() {
  const selected = useLive((s) => s.selectedStep);
  const set = useLive((s) => s.set);
  const step = useProject((s) => (selected ? s.pattern().lanes[selected.lane][selected.step] : null));
  const updateStep = useProject((s) => s.updateStep);
  const toggleStep = useProject((s) => s.toggleStep);

  if (!selected || !step) {
    return <p className="flex h-[52px] items-center text-xs text-muted">Click to add a step, click it again to delete it, and drag it to move it. Right-click any step to edit velocity, note, timing and chance. Steps from the Cycles appear as they play; capture them to edit them here.</p>;
  }
  const up = (patch: Partial<Step>) => updateStep(selected.lane, selected.step, patch);
  return (
    <div className="grid grid-cols-[1fr_1fr_auto] gap-x-6 gap-y-1">
      <Slider label="Velocity" value={step.vel} min={1} max={127} onChange={(vel) => up({ vel })} />
      <Slider label="Timing" value={step.micro} min={-23} max={23} format={(v) => `${v > 0 ? '+' : ''}${v}/24`} onChange={(micro) => up({ micro })} />
      <div className="row-span-2 flex flex-col justify-between">
        <span className="mono text-xs">{LANE_NAMES[selected.lane]} step {selected.step + 1}</span>
        <Button size="sm" onClick={() => { toggleStep(selected.lane, selected.step); set({ selectedStep: null }); }}>Remove</Button>
      </div>
      <Slider label="Note" value={step.note} min={24} max={96} format={noteName} onChange={(note) => up({ note })} />
      <Slider label="Chance" value={step.chance} min={1} max={100} format={(v) => `${v}%`} onChange={(chance) => up({ chance })} />
    </div>
  );
}

export function SequencerPart() {
  const pattern = useProject((s) => s.pattern());
  const current = useProject((s) => s.current);
  const page = useProject((s) => s.page);
  const seqSpan = useProject((s) => s.seqSpan);
  const swing = useProject((s) => s.swing);
  const songKey = useProject((s) => s.songKey);
  const setTop = useProject((s) => s.setTop);
  const setLength = useProject((s) => s.setLength);
  const shift = useProject((s) => s.shift);
  const toggleStep = useProject((s) => s.toggleStep);
  const moveStep = useProject((s) => s.moveStep);
  const matchRows = useProject((s) => s.matchRows);
  const selected = useLive((s) => s.selectedStep);
  const compareStraight = useLive((s) => s.compareStraight);
  const incoming = useLive((s) => s.incoming);
  const following = useLive((s) => s.playing && s.clockSource === 'device');
  const problem = mirrorProblem(useLive((s) => s.heard));
  const setLive = useLive((s) => s.set);
  const midiStatus = useLive((s) => s.midi);
  const playing = useLive((s) => s.playing);
  const sendPhase = useLive((s) => s.send.phase);
  const drag = useRef<{ lane: number; step: number } | null>(null);
  const keepOnClick = useRef(false);
  const clearAll = useProject((s) => s.clearAll);
  const captureSteps = useProject((s) => s.captureSteps);
  const [erased, setErased] = useState<(Pattern | null)[] | null>(null);
  const [captured, setCaptured] = useState(0);
  const [gauge, setGauge] = useState<GaugeId | null>(null);
  const marks = useLoopMetrics((s) => (gauge ? s.metrics[gauge].cells : null));
  const markSet = new Set(marks?.map((c) => `${c.lane}:${c.step}`));

  useEffect(() => {
    const end = () => { drag.current = null; };
    window.addEventListener('pointerup', end, true);
    return () => window.removeEventListener('pointerup', end, true);
  }, []);

  const onDown = (lane: number, step: number) => {
    keepOnClick.current = false;
    if (useProject.getState().pattern().lanes[lane][step]) {
      drag.current = { lane, step };
    } else if (!useLive.getState().incoming.some((h) => h.lane === lane && h.step === step)) {
      toggleStep(lane, step, lane === CHOPS_LANE ? { slice: useLive.getState().selectedSlice } : undefined);
      setLive({ selectedStep: { lane, step } });
      keepOnClick.current = true;
    }
  };

  const onEnter = (lane: number, step: number) => {
    const from = drag.current;
    if (!from || from.lane !== lane || from.step === step) return;
    if (useProject.getState().pattern().lanes[lane][step]) return;
    moveStep(lane, from.step, step);
    keepOnClick.current = true;
    drag.current = { lane, step };
    setLive({ selectedStep: { lane, step } });
  };

  // A plain click on a filled step deletes it. The click that just added or dragged a step does not.
  const onClickStep = (lane: number, step: number) => {
    if (keepOnClick.current) {
      keepOnClick.current = false;
      return;
    }
    if (!useProject.getState().pattern().lanes[lane][step]) {
      // Only a tap reaches here on an empty step; a mouse added it on pointer down.
      if (useLive.getState().incoming.some((h) => h.lane === lane && h.step === step)) return;
      toggleStep(lane, step, lane === CHOPS_LANE ? { slice: useLive.getState().selectedSlice } : undefined);
      return;
    }
    toggleStep(lane, step);
    const sel = useLive.getState().selectedStep;
    if (sel?.lane === lane && sel.step === step) setLive({ selectedStep: null });
  };

  const onContext = (lane: number, step: number) => {
    if (useProject.getState().pattern().lanes[lane][step]) setLive({ selectedStep: { lane, step } });
  };

  const canSend = midiStatus === 'connected' && !playing && (sendPhase !== 'idle' ? sendPhase === 'setup' : sendSummary(pattern).steps > 0);
  // The Sequencer shows `cols` steps at a time; the store's page counts in 16s, for the touch panel too.
  const cols = Math.min(seqSpan, pattern.length);
  const windows = Math.ceil(pattern.length / cols);
  const start = Math.min(windows - 1, Math.floor((page * 16) / cols)) * cols;
  const shown = Math.min(cols, pattern.length - start);
  const shownSwing = compareStraight ? 50 : swing;
  const hitSet = new Set(incoming.map((h) => `${h.lane}:${h.step}`));

  return (
    <Part
      type="sequencer"
      width={sequencerWidth(seqSpan)}
      status={following && problem ? <span className="text-live-dark">{problem.short}</span> : `Pattern ${patternName(current)}`}
      ports={[
        { id: 'midi-in', side: 'left', label: 'Control', top: 58 },
        { id: 'midi-out', side: 'right', label: 'Notes', top: 58 },
      ]}
    >
      <div className="mb-2.5 flex items-center gap-2">
        <Select
          ariaLabel="Pattern length"
          className="w-[88px]"
          value={String(pattern.length)}
          onChange={(v) => setLength(Number(v))}
          options={[16, 32, 48, 64].map((n) => ({ value: String(n), label: `${n} steps` }))}
        />
        <Select
          ariaLabel="Key the loop gauges grade against"
          className="w-[104px]"
          value={songKey ? `${songKey.tonic}:${songKey.minor ? 'm' : 'M'}` : 'auto'}
          onChange={(v) => setTop({ songKey: v === 'auto' ? null : { tonic: Number(v.split(':')[0]), minor: v.endsWith('m') } })}
          options={KEY_OPTIONS}
        />
        {windows > 1 && (
          <Segmented
            ariaLabel="Page"
            value={String(start / 16)}
            onChange={(v) => setTop({ page: Number(v) })}
            options={Array.from({ length: windows }, (_, i) => ({ value: String((i * cols) / 16), label: `${i * cols + 1}-${Math.min(pattern.length, (i + 1) * cols)}` }))}
          />
        )}
        {erased ? (
          <Button size="sm" onClick={() => { setTop({ patterns: erased }); setErased(null); setCaptured(0); }}>Undo</Button>
        ) : (
          <Button size="sm" onClick={() => { const before = useProject.getState().patterns; clearAll(); setErased(before); setLive({ selectedStep: null }); }}><Trash2 className="size-3" /> Erase all</Button>
        )}
        <Button
          size="sm"
          disabled={incoming.length === 0}
          onClick={() => {
            setErased(useProject.getState().patterns);
            captureSteps(incoming);
            setCaptured(incoming.length);
            setLive({ incoming: [] });
          }}
        >
          Capture from Cycles
        </Button>
        <Button
          size="sm"
          disabled={!canSend}
          title={midiStatus === 'connected' ? undefined : 'Connect the Cycles first'}
          onClick={() => (sendPhase === 'idle' ? transport.openSend() : transport.endSend())}
        >
          Send to Cycles
        </Button>
        <span className="ml-auto text-xs">Shift all</span>
        <Button size="icon" aria-label="Shift everything left" onClick={() => shift('all', -1)}><ChevronLeft className="size-3.5" /></Button>
        <Button size="icon" aria-label="Shift everything right" onClick={() => shift('all', 1)}><ChevronRight className="size-3.5" /></Button>
      </div>

      <LoopGauges focus={gauge} onFocus={setGauge} />

      <div className="relative">
        <Playhead start={start} cols={shown} />
        <div className="mb-1 flex gap-[2px]" style={{ paddingLeft: LABEL }}>
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} className={clsx('mono text-center text-[10px]', i % 4 === 0 ? 'text-ink' : 'text-muted')} style={{ width: CELL }}>
              {start + i + 1}
            </span>
          ))}
          <span className="ml-3 w-14 text-[10px] text-muted">Volume</span>
        </div>
        {shownLanes(matchRows).map((lane) => (
          <div key={lane} className={clsx('flex items-center', lane === CHOPS_LANE ? 'mt-2 mb-[2px] border-t border-line pt-2' : 'mb-[2px]')}>
            <div style={{ width: LABEL }}><LaneHead lane={lane} /></div>
            <div className="flex gap-[2px]">
              {Array.from({ length: shown }, (_, i) => {
                const index = start + i;
                return (
                  <StepCell
                    key={i}
                    lane={lane}
                    index={index}
                    step={pattern.lanes[lane][index]}
                    muted={pattern.muted[lane]}
                    selected={selected?.lane === lane && selected.step === index}
                    swing={shownSwing}
                    onDevice={hitSet.has(`${lane}:${index}`)}
                    marked={markSet.has(`${lane}:${index}`)}
                    onDown={onDown}
                    onClickStep={onClickStep}
                    onEnter={onEnter}
                    onContext={onContext}
                  />
                );
              })}
            </div>
            <div className="ml-3"><LaneVolume lane={lane} /></div>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <AddRow />
        <div className="ml-auto"><ExportMp3 /></div>
      </div>

      {captured > 0 && (
        <p className="mt-2 text-xs text-live-dark">
          Captured {captured} steps into the app. The Cycles still plays its own copy too, so they double. Clear those trigs on the Cycles, and this grid is what it plays.
        </p>
      )}
      <SendToCycles />
      <div className="mt-3 border-t border-ink pt-2.5"><Inspector /></div>
      <ResizeCorner />
    </Part>
  );
}

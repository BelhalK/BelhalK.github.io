import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addEdge, applyEdgeChanges, applyNodeChanges, type Connection, type Edge, type EdgeChange, type NodeChange,
  Background, BackgroundVariant, ReactFlow, ReactFlowProvider, type IsValidConnection, useReactFlow,
} from '@xyflow/react';
import { Check, Ellipsis, LayoutPanelLeft, MonitorSmartphone, X, Maximize, Minimize, Minus, Moon, Network, Play, Plus, Save, Square, Sun, Volume2 } from 'lucide-react';
import { clsx } from 'clsx';
import { audio, MAIN_MAX } from '@/engine/audio';
import { midi } from '@/engine/midi';
import { transport } from '@/engine/transport';
import { patternName } from '@/lib/cycles';
import { useLive } from '@/store/live';
import { matchesSaved, useProject } from '@/store/project';
import { TipProvider } from '@/components/ui';
import { useApplyTheme, useTheme } from '@/lib/theme';
import { baseType, KIND_OF_HANDLE } from '@/flow/defaults';
import { PartsNav, useShowHome } from '@/flow/PartsNav';
import { LeaderEdge } from '@/flow/LeaderEdge';
import { useTouchCamera } from '@/flow/useTouchCamera';
import { useDragZoom } from '@/flow/useDragZoom';
import { PanelView } from '@/flow/PanelView';
import { CyclesPart } from '@/flow/parts/Cycles';
import { setupStudio } from '@/engine/studio';
import { startLoopMetrics } from '@/engine/loopMetrics';
import { MonitorPart, ReferencePart, SpectrogramPart, SpectrumPart } from '@/flow/parts/Mix';
import { BanksPart, GroovePart, SoundsPart } from '@/flow/parts/Produce';
import { Fm1Part } from '@/flow/parts/Fm1';
import { ChopperPart, RecorderPart } from '@/flow/parts/Sample';
import { SampleToPresetPart } from '@/flow/parts/SampleToPreset';
import { SequencerPart } from '@/flow/parts/Sequencer';
import { LlmPart } from '@/flow/parts/Llm';
const nodeTypes = {
  cycles: CyclesPart, sequencer: SequencerPart, llm: LlmPart, groove: GroovePart, sounds: SoundsPart, banks: BanksPart,
  spectrogram: SpectrogramPart, spectrum: SpectrumPart, recorder: RecorderPart, chopper: ChopperPart, preset: SampleToPresetPart,
  reference: ReferencePart, monitor: MonitorPart, fm1: Fm1Part,
};
const edgeTypes = { leader: LeaderEdge };

function Position() {
  const bar = useLive((s) => s.bar);
  const beat = useLive((s) => s.beat);
  const step = useLive((s) => s.step);
  return <span className="mono w-14">{bar}.{beat}.{(step % 4) + 1}</span>;
}

function Light({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs whitespace-nowrap">
      <span className={clsx('size-2', ok ? 'bg-paper' : 'border border-paper')} />
      <span className="max-[820px]:hidden">{label}</span>
    </span>
  );
}

/** Sets the studio up in one tap, then shows what is connected; tapping again picks up anything plugged in since. */
function StudioButton() {
  const audioStatus = useLive((s) => s.audio);
  const midiStatus = useLive((s) => s.midi);
  const audioReady = useLive((s) => s.audioReady);
  const fm = useLive((s) => s.fmMidi || s.fmAudio === 'connected');
  const iface = useLive((s) => s.iface);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await setupStudio();
    } finally {
      setBusy(false);
    }
  };
  const started = audioStatus !== 'idle' || audioReady;
  if (!started) {
    return (
      <button type="button" disabled={busy} onClick={() => void run()} className="h-8 shrink-0 cursor-pointer rounded-[2px] bg-paper px-3 font-semibold text-ink hover:bg-grid max-[820px]:h-10 max-[820px]:px-2 max-[820px]:text-xs">
        {busy ? 'Connecting' : <><span className="max-[820px]:hidden">Set up studio</span><span className="hidden max-[820px]:inline">Connect</span></>}
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void run()}
      title="Set up again, for anything plugged in since"
      aria-label="Studio connections. Set up again"
      className="flex h-8 shrink-0 cursor-pointer items-center gap-4 rounded-[2px] border border-paper/50 px-3 hover:border-paper max-[820px]:h-10 max-[820px]:gap-1.5 max-[820px]:px-2"
    >
      <Light ok={midiStatus === 'connected' && audioStatus === 'connected'} label="Cycles" />
      <Light ok={fm} label="FM-1" />
      <Light ok={iface === 'connected'} label="Audio 1" />
    </button>
  );
}

const inTempoRange = (v: number) => v >= 40 && v <= 300;

/** Half-typed numbers stay in the box; only a tempo in range reaches the project, and leaving the box drops the rest. */
function BpmInput() {
  const bpm = useProject((s) => s.bpm);
  const setTop = useProject((s) => s.setTop);
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      aria-label="Tempo in BPM"
      min={40}
      max={300}
      step={0.5}
      value={draft ?? bpm}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = Number(e.target.value);
        if (e.target.value !== '' && inTempoRange(v)) setTop({ bpm: v });
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
      className="mono h-7 w-16 rounded-[2px] border border-paper/50 bg-transparent px-1.5 text-right [appearance:textfield] hover:border-paper [&::-webkit-inner-spin-button]:appearance-none"
    />
  );
}

/** Keeps the current tempo and sounds with the open pattern slot. */
function SaveButton() {
  const current = useProject((s) => s.current);
  const saveProject = useProject((s) => s.saveProject);
  const saved = useProject((s) => s.saved[s.current]);
  // Subscribed so the label follows any change Save would keep.
  useProject((s) => [s.bpm, s.swing, s.kitId, s.trackSound].join());
  useLive((s) => s.deviceParams);
  const isClean = matchesSaved(saved);
  return (
    <button
      type="button"
      onClick={saveProject}
      aria-label={`Save the project in ${patternName(current)}`}
      title={isClean ? `Saved in ${patternName(current)}` : `Save tempo and sounds with ${patternName(current)}`}
      className={clsx(
        'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[2px] px-3 font-semibold max-[1100px]:hidden',
        isClean ? 'border border-paper/50 hover:border-paper' : 'bg-paper text-ink hover:bg-grid',
      )}
    >
      {isClean ? <Check className="size-3.5" /> : <Save className="size-3.5" />}
      {isClean ? 'Saved' : 'Save'}
    </button>
  );
}

/**
 * The app's own output level. A web page cannot set the Mac's volume, so this goes past full
 * for when the system level is low and its keys are out of reach.
 */
function VolumeSlider() {
  const masterGain = useProject((s) => s.masterGain);
  const setTop = useProject((s) => s.setTop);
  return (
    <label className="flex shrink-0 items-center gap-2 max-[820px]:hidden" title="Studio volume. Above 100% boosts the app, and loud parts may distort">
      <Volume2 className="size-4 shrink-0" />
      <input
        type="range"
        aria-label="Studio volume"
        min={0}
        max={MAIN_MAX}
        step={0.01}
        value={masterGain}
        onChange={(e) => {
          const v = Number(e.target.value);
          setTop({ masterGain: v });
          audio.setMaster(v);
        }}
        className="h-8 w-36 cursor-pointer accent-paper"
      />
      <span className="mono w-10 text-right text-xs">{Math.round(masterGain * 100)}%</span>
    </label>
  );
}

type View = 'canvas' | 'panel';

/** `?view=panel` in the address opens straight on the Panel, for a kiosk window on the touch strip. */
function useView() {
  const [view, setView] = useState<View>(() => {
    const asked = new URLSearchParams(location.search).get('view');
    if (asked === 'panel' || asked === 'canvas') return asked;
    return localStorage.getItem('modelcycle-view') === 'panel' ? 'panel' : 'canvas';
  });
  useEffect(() => localStorage.setItem('modelcycle-view', view), [view]);
  return [view, setView] as const;
}

/**
 * The Panel behaves like a touch app: no pointer, no hover tooltips, no text selection or
 * long-press menu. Native `title` tooltips are parked in `data-title` meanwhile, since a tap
 * leaves the hidden pointer resting on the button. On a Mac without a touch screen, Escape
 * goes back to the canvas (in full screen the first Escape leaves full screen).
 */
function useTouchPanel(active: boolean, leave: () => void) {
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.classList.add('panel-mode');
    const park = (el: Element) => {
      const t = el.getAttribute('title');
      if (t === null) return;
      el.setAttribute('data-title', t);
      el.removeAttribute('title');
    };
    document.querySelectorAll('[title]').forEach(park);
    const watch = new MutationObserver((changes) => {
      for (const c of changes) {
        if (c.type === 'attributes') park(c.target as Element);
        else c.addedNodes.forEach((n) => {
          if (!(n instanceof Element)) return;
          park(n);
          n.querySelectorAll('[title]').forEach(park);
        });
      }
    });
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    const noMenu = (e: Event) => e.preventDefault();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if ((e.target as HTMLElement).matches('input, select, textarea')) return;
      // An open menu or dialog takes the Escape for itself.
      if (document.querySelector('[data-radix-popper-content-wrapper], [role="dialog"], [role="listbox"]')) return;
      leave();
    };
    document.addEventListener('contextmenu', noMenu);
    document.addEventListener('dragstart', noMenu);
    window.addEventListener('keydown', onKey);
    return () => {
      root.classList.remove('panel-mode');
      watch.disconnect();
      document.querySelectorAll('[data-title]').forEach((el) => {
        if (!el.hasAttribute('title')) el.setAttribute('title', el.getAttribute('data-title')!);
        el.removeAttribute('data-title');
      });
      document.removeEventListener('contextmenu', noMenu);
      document.removeEventListener('dragstart', noMenu);
      window.removeEventListener('keydown', onKey);
    };
  }, [active, leave]);
}

/** Hides the browser's tabs and address bar. Escape, or the same button, leaves. */
function FullscreenButton() {
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  // iPhone Safari has no fullscreen for pages.
  if (!document.fullscreenEnabled) return null;
  return (
    <button
      type="button"
      onClick={() => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
      aria-label={full ? 'Leave full screen' : 'Full screen'}
      title={full ? 'Leave full screen' : 'Full screen'}
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-[2px] border border-paper/50 hover:border-paper max-[820px]:size-10"
    >
      {full ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
    </button>
  );
}

/** Dark cards and parts, for both views. */
function ThemeButton() {
  const dark = useTheme((s) => s.dark);
  const toggle = useTheme((s) => s.toggle);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Light mode' : 'Dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-[2px] border border-paper/50 hover:border-paper max-[820px]:size-10"
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

function TransportBar({ view, onView }: { view: View; onView: (v: View) => void }) {
  const playing = useLive((s) => s.playing);
  const followBpm = useLive((s) => s.followBpm);
  const swing = useProject((s) => s.swing);
  const current = useProject((s) => s.current);
  const clockSource = useLive((s) => s.clockSource);
  const following = playing && clockSource === 'device';

  return (
    <header className="on-ink flex h-[52px] shrink-0 items-center gap-5 overflow-x-auto bg-ink px-4 text-paper max-[820px]:gap-2 max-[820px]:overflow-hidden max-[820px]:px-2">
      <strong className="text-[15px] font-semibold whitespace-nowrap max-[1100px]:hidden">Model:Cycles Studio</strong>
      <strong className="hidden min-w-0 truncate text-[13px] font-semibold max-[820px]:block">Model:Cycles</strong>
      <div className="hidden flex-1 max-[820px]:block" />

      <button
        type="button"
        onClick={() => transport.toggle()}
        aria-label={playing ? 'Stop' : 'Play'}
        className={clsx(
          'flex h-8 w-[84px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[2px] font-semibold max-[820px]:order-last max-[820px]:h-10 max-[820px]:w-11',
          playing ? 'bg-live-dark text-paper' : 'bg-paper text-ink hover:bg-grid',
        )}
      >
        {playing ? <Square className="size-3.5" fill="currentColor" /> : <Play className="size-3.5" fill="currentColor" />}
        <span className="max-[820px]:hidden">{playing ? 'Stop' : 'Play'}</span>
      </button>

      <label className="flex shrink-0 items-center gap-1.5">
        {following ? (
          <span className="mono">{followBpm?.toFixed(1) ?? '--'}</span>
        ) : (
          <BpmInput />
        )}
        <span className="text-xs">BPM</span>
      </label>
      <span className="text-xs whitespace-nowrap max-[1100px]:hidden">Swing <span className="mono">{swing}%</span></span>
      <span className="max-[820px]:hidden"><Position /></span>
      <span className="text-xs whitespace-nowrap max-[1100px]:hidden">Pattern <span className="mono">{patternName(current)}</span></span>
      <SaveButton />
      <VolumeSlider />

      <div className="flex-1 max-[820px]:hidden" />

      <button
        type="button"
        onClick={() => onView(view === 'panel' ? 'canvas' : 'panel')}
        aria-label={view === 'panel' ? 'Show canvas' : 'Show panel for the touch strip'}
        title={view === 'panel' ? 'Back to the canvas' : 'Square tiles, three at a time, for a 1920 x 720 touch strip'}
        className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[2px] border border-paper/50 px-3 font-semibold hover:border-paper max-[820px]:hidden"
      >
        {view === 'panel' ? <Network className="size-3.5" /> : <LayoutPanelLeft className="size-3.5" />}
        {view === 'panel' ? 'Canvas' : 'Panel'}
      </button>
      <a
        href={`${import.meta.env.BASE_URL}display.html`}
        target="modelcycle-display"
        aria-label="Desk display: set up the T-Display-S3 and preview its screens"
        title="Set up the desk display and see what it shows"
        className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[2px] border border-paper/50 px-3 font-semibold hover:border-paper max-[820px]:hidden"
      >
        <MonitorSmartphone className="size-3.5" />
        Display
      </a>
      <ThemeButton />
      <FullscreenButton />

      <StudioButton />
    </header>
  );
}

const MENU_ROW = 'flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-[2px] px-3 text-left text-[14px] font-medium hover:bg-wash active:bg-grid';

/**
 * On a phone the top bar has no room for everything, so what it hides is here instead: a
 * button at the top right of the canvas that opens a short menu. A tap outside, or Escape, closes it.
 */
function MobileMore({ view, onView }: { view: View; onView: (v: View) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = useProject((s) => s.current);
  const swing = useProject((s) => s.swing);
  const saveProject = useProject((s) => s.saveProject);
  const saved = useProject((s) => s.saved[s.current]);
  const masterGain = useProject((s) => s.masterGain);
  const setTop = useProject((s) => s.setTop);
  // Subscribed so the Save row follows any change Save would keep.
  useProject((s) => [s.bpm, s.swing, s.kitId, s.trackSound].join());
  useLive((s) => s.deviceParams);
  const isClean = matchesSaved(saved);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div ref={box} className="absolute top-3 right-3 z-20 hidden flex-col items-end gap-1.5 max-[820px]:flex">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? 'Close more' : 'More: panel, display, save, volume'}
        className="grid size-12 cursor-pointer place-items-center rounded-part border border-ink bg-paper text-ink shadow-[0_2px_8px_rgb(14_17_22/0.18)] active:bg-grid"
      >
        {open ? <X className="size-5" /> : <Ellipsis className="size-5" />}
      </button>
      {open && (
        <div role="menu" className="w-64 rounded-part border border-ink bg-paper p-1 shadow-[0_6px_18px_rgb(14_17_22/0.16)]">
          <button type="button" role="menuitem" className={MENU_ROW} onClick={() => { onView(view === 'panel' ? 'canvas' : 'panel'); setOpen(false); }}>
            {view === 'panel' ? <Network className="size-4" /> : <LayoutPanelLeft className="size-4" />}
            {view === 'panel' ? 'Canvas' : 'Panel'}
          </button>
          <a role="menuitem" className={MENU_ROW} href={`${import.meta.env.BASE_URL}display.html`} target="modelcycle-display" onClick={() => setOpen(false)}>
            <MonitorSmartphone className="size-4" />
            Desk display
          </a>
          <button type="button" role="menuitem" className={MENU_ROW} onClick={saveProject}>
            {isClean ? <Check className="size-4" /> : <Save className="size-4" />}
            {isClean ? `Saved in ${patternName(current)}` : `Save in ${patternName(current)}`}
          </button>
          <label className="flex h-11 items-center gap-2.5 px-3">
            <Volume2 className="size-4 shrink-0" />
            <input
              type="range"
              aria-label="Studio volume"
              min={0}
              max={MAIN_MAX}
              step={0.01}
              value={masterGain}
              onChange={(e) => {
                const v = Number(e.target.value);
                setTop({ masterGain: v });
                audio.setMaster(v);
              }}
              className="h-8 min-w-0 flex-1 cursor-pointer accent-ink"
            />
            <span className="mono w-10 text-right text-xs">{Math.round(masterGain * 100)}%</span>
          </label>
          <p className="flex items-center gap-3 border-t border-line px-3 pt-2 pb-1.5 text-xs text-muted">
            <span>Pattern <span className="mono text-ink">{patternName(current)}</span></span>
            <span>Swing <span className="mono text-ink">{swing}%</span></span>
            <span><Position /></span>
          </p>
        </div>
      )}
    </div>
  );
}

const ZOOM_BUTTON = 'grid size-12 cursor-pointer place-items-center bg-paper text-ink hover:bg-wash active:bg-grid';

/** For when pinching is not available, as on a touch screen a Mac reads as a mouse. */
function ZoomButtons() {
  const { zoomIn, zoomOut } = useReactFlow();
  return (
    <div className="absolute right-3 bottom-3 z-10 flex flex-col overflow-hidden rounded-part border border-ink shadow-[0_2px_8px_rgb(14_17_22/0.18)]">
      <button type="button" aria-label="Zoom in" onClick={() => void zoomIn({ duration: 200 })} className={clsx(ZOOM_BUTTON, 'border-b border-ink')}>
        <Plus className="size-5" />
      </button>
      <button type="button" aria-label="Zoom out" onClick={() => void zoomOut({ duration: 200 })} className={ZOOM_BUTTON}>
        <Minus className="size-5" />
      </button>
    </div>
  );
}

function Canvas() {
  const nodes = useProject((s) => s.nodes);
  const edges = useProject((s) => s.edges);
  const setLayout = useProject((s) => s.setLayout);
  const dark = useTheme((s) => s.dark);

  const showHome = useShowHome();
  useTouchCamera();
  useDragZoom();

  useEffect(() => {
    const id = setTimeout(() => showHome(), 60);
    return () => clearTimeout(id);
  }, [showHome]);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    const s = useProject.getState();
    setLayout(applyNodeChanges(changes, s.nodes), s.edges);
  }, [setLayout]);
  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    const s = useProject.getState();
    setLayout(s.nodes, applyEdgeChanges(changes, s.edges));
  }, [setLayout]);
  const onConnect = useCallback((c: Connection) => {
    const s = useProject.getState();
    const edge: Edge = { ...c, id: `${c.source}-${c.target}-${KIND_OF_HANDLE(c.sourceHandle)}`, type: 'leader', data: { kind: KIND_OF_HANDLE(c.sourceHandle) } };
    setLayout(s.nodes, addEdge(edge, s.edges));
  }, [setLayout]);

  const isValid: IsValidConnection = useCallback((c) => {
    if (c.source === c.target) return false;
    if (KIND_OF_HANDLE(c.sourceHandle) !== KIND_OF_HANDLE(c.targetHandle)) return false;
    // A microphone into the speakers would feed back.
    if (baseType(c.source) === 'recorder' && baseType(c.target) === 'monitor') return false;
    return true;
  }, []);

  const decorated = nodes.map((n) => ({ ...n, dragHandle: '.part-drag' }));

  return (
    <ReactFlow
      nodes={decorated}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onEdgeClick={() => useLive.getState().set({ selectedStep: null })}
      isValidConnection={isValid}
      minZoom={0.2}
      maxZoom={1.5}
      panOnScroll
      zoomOnPinch
      // Double tap and slide zooms instead; see useDragZoom.
      zoomOnDoubleClick={false}
      deleteKeyCode={['Backspace', 'Delete']}
      onNodesDelete={undefined}
      nodesFocusable={false}
      proOptions={{ hideAttribution: true }}
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1.8} color={dark ? '#3a404a' : '#d4d7dc'} />
    </ReactFlow>
  );
}

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.matches('input, select, textarea')) return;
      // Over a Sounds node, Space plays that track, so the pad can be moved while listening.
      const audition = useLive.getState().auditionTrack;
      if (e.code === 'Space' && audition !== null && !el.closest('[role="listbox"]')) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) transport.trigger(audition);
        return;
      }
      if (el.getAttribute('role') === 'slider') return;
      if (e.code === 'Space') {
        e.preventDefault();
        transport.toggle();
        return;
      }
      const sel = useLive.getState().selectedStep;
      if (!sel) return;
      const project = useProject.getState();
      const step = project.pattern().lanes[sel.lane][sel.step];
      if (!step) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const dir = e.key === 'ArrowLeft' ? -1 : 1;
        if (e.altKey) {
          project.updateStep(sel.lane, sel.step, { micro: Math.max(-23, Math.min(23, step.micro + dir)) });
        } else {
          const to = (sel.step + dir + project.pattern().length) % project.pattern().length;
          if (!project.pattern().lanes[sel.lane][to]) {
            project.moveStep(sel.lane, sel.step, to);
            useLive.getState().set({ selectedStep: { lane: sel.lane, step: to } });
          }
        }
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.stopPropagation();
        project.toggleStep(sel.lane, sel.step);
        useLive.getState().set({ selectedStep: null });
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}

/** Routes audio and notes along the cables, whichever view is showing. */
function useAudioRouting() {
  const nodes = useProject((s) => s.nodes);
  const edges = useProject((s) => s.edges);
  useEffect(() => audio.sync(nodes, edges), [nodes, edges]);
}

export default function App() {
  useKeyboard();
  useAudioRouting();
  useApplyTheme();
  const [view, setView] = useView();
  useTouchPanel(view === 'panel', useCallback(() => setView('canvas'), [setView]));
  useEffect(() => { void midi.reconnect(); }, []);
  useEffect(() => startLoopMetrics(), []);
  const kitId = useProject((s) => s.kitId);
  useEffect(() => { void audio.loadKit(kitId); }, [kitId]);
  return (
    <TipProvider>
      <ReactFlowProvider>
        <div className="flex h-full flex-col">
          <TransportBar view={view} onView={setView} />
          <main className="relative min-h-0 flex-1">
            {view === 'panel' ? <PanelView /> : (
              <>
                <PartsNav />
                <Canvas />
                <ZoomButtons />
              </>
            )}
            <MobileMore view={view} onView={setView} />
          </main>
        </div>
      </ReactFlowProvider>
    </TipProvider>
  );
}

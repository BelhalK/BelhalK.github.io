import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addEdge, applyEdgeChanges, applyNodeChanges, type Connection, type Edge, type EdgeChange, type NodeChange,
  Background, BackgroundVariant, ReactFlow, ReactFlowProvider, type IsValidConnection, useReactFlow,
} from '@xyflow/react';
import { Check, Ellipsis, LayoutPanelLeft, MonitorSmartphone, X, Maximize, Minimize, Minus, Moon, Network, Play, Plug, Plus, Save, Square, Sun, Volume2 } from 'lucide-react';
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
import { SoundBrowserPart } from '@/flow/parts/SoundBrowser';
import { findSound } from '@/lib/catalog';
const nodeTypes = {
  cycles: CyclesPart, sequencer: SequencerPart, llm: LlmPart, groove: GroovePart, sounds: SoundsPart, banks: BanksPart,
  spectrogram: SpectrogramPart, spectrum: SpectrumPart, recorder: RecorderPart, chopper: ChopperPart, preset: SampleToPresetPart,
  reference: ReferencePart, monitor: MonitorPart, fm1: Fm1Part, browser: SoundBrowserPart,
};
const edgeTypes = { leader: LeaderEdge };

function Position() {
  const bar = useLive((s) => s.bar);
  const beat = useLive((s) => s.beat);
  const step = useLive((s) => s.step);
  return <span className="mono w-14">{bar}.{beat}.{(step % 4) + 1}</span>;
}

function Light({ ok, label, short }: { ok: boolean; label: string; short?: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs whitespace-nowrap">
      <span className={clsx('size-2', ok ? 'bg-paper' : 'border border-paper')} />
      <span className={clsx('max-[820px]:hidden', short && 'max-[1440px]:hidden')}>{label}</span>
      {short && <span className="hidden max-[1440px]:inline max-[820px]:hidden">{short}</span>}
    </span>
  );
}

/** One square icon button in the top bar. */
const ICON_BUTTON = 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-[2px] border border-paper/50 hover:border-paper max-[820px]:size-10';

/**
 * The connection bar: a light each for the Model:Cycles, the FM-1 and the Komplete Audio 1.
 * While any of them is missing it leads with Connect; a tap sets the studio up again either way.
 */
function StudioButton() {
  const audioStatus = useLive((s) => s.audio);
  const midiStatus = useLive((s) => s.midi);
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
  const cycles = midiStatus === 'connected' && audioStatus === 'connected';
  const a1 = iface === 'connected';
  const allIn = cycles && fm && a1;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void run()}
      title={allIn ? 'All connected. Tap to set up again' : 'Connect the Model:Cycles, FM-1 and Komplete A1'}
      aria-label={allIn ? 'Studio connected. Set up again' : 'Connect the studio'}
      className="flex h-8 shrink-0 cursor-pointer items-stretch overflow-hidden rounded-[2px] border border-paper/50 hover:border-paper max-[820px]:h-10"
    >
      {(!allIn || busy) && (
        <span className="flex items-center gap-1.5 bg-paper px-3 text-xs font-semibold text-ink max-[820px]:px-2">
          <Plug className="size-3.5" />
          <span className="max-[1440px]:hidden">{busy ? 'Connecting' : 'Connect'}</span>
        </span>
      )}
      <span className="flex items-center gap-4 px-3 max-[820px]:gap-1.5 max-[820px]:px-2">
        <Light ok={cycles} label="Cycles" />
        <Light ok={fm} label="FM-1" />
        <Light ok={a1} label="Komplete A1" short="A1" />
      </span>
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
      className={clsx(ICON_BUTTON, 'max-[820px]:hidden', !isClean && 'border-paper bg-paper text-ink hover:bg-grid')}
    >
      <Save className="size-4" />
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
        className="h-8 w-36 cursor-pointer accent-paper max-[1280px]:w-24"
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
      className={ICON_BUTTON}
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
      className={ICON_BUTTON}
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
    <header className="on-ink flex h-[52px] shrink-0 items-center gap-5 overflow-x-auto max-[1280px]:gap-3 bg-ink px-4 text-paper max-[820px]:gap-2 max-[820px]:overflow-hidden max-[820px]:px-2">
      <strong className="text-[15px] font-semibold whitespace-nowrap max-[1100px]:hidden">lalbecycle Studio</strong>
      <strong className="hidden min-w-0 truncate text-[13px] font-semibold max-[820px]:block">lalbecycle</strong>
      <div className="hidden flex-1 max-[820px]:block" />

      <button
        type="button"
        onClick={() => transport.toggle()}
        aria-label={playing ? 'Stop' : 'Play'}
        title={playing ? 'Stop' : 'Play'}
        className={clsx(
          'grid h-8 w-11 shrink-0 cursor-pointer place-items-center rounded-[2px] max-[820px]:order-last max-[820px]:h-10',
          playing ? 'bg-live-dark text-paper' : 'bg-paper text-ink hover:bg-grid',
        )}
      >
        {playing ? <Square className="size-4" fill="currentColor" /> : <Play className="size-4" fill="currentColor" />}
      </button>
      <span className="max-[1440px]:hidden"><Position /></span>

      <label className="flex shrink-0 items-center gap-1.5">
        {following ? (
          <span className="mono">{followBpm?.toFixed(1) ?? '--'}</span>
        ) : (
          <BpmInput />
        )}
        <span className="text-xs">BPM</span>
      </label>
      <span className="text-xs whitespace-nowrap max-[1100px]:hidden">Swing <span className="mono">{swing}%</span></span>
      <VolumeSlider />
      <span className="text-xs whitespace-nowrap max-[1100px]:hidden">Pattern <span className="mono">{patternName(current)}</span></span>

      <div className="flex-1 max-[820px]:hidden" />

      <div className="flex shrink-0 items-center gap-2 max-[820px]:contents">
        <SaveButton />
        <button
          type="button"
          onClick={() => onView(view === 'panel' ? 'canvas' : 'panel')}
          aria-label={view === 'panel' ? 'Show canvas' : 'Show panel for the touch strip'}
          title={view === 'panel' ? 'Back to the canvas' : 'Panel: square tiles, three at a time, for a 1920 x 720 touch strip'}
          className={clsx(ICON_BUTTON, 'max-[820px]:hidden')}
        >
          {view === 'panel' ? <Network className="size-4" /> : <LayoutPanelLeft className="size-4" />}
        </button>
        <a
          href={`${import.meta.env.BASE_URL}display.html`}
          target="modelcycle-display"
          aria-label="Desk display: set up the T-Display-S3 and preview its screens"
          title="Desk display: set it up and see what it shows"
          className={clsx(ICON_BUTTON, 'max-[820px]:hidden')}
        >
          <MonitorSmartphone className="size-4" />
        </a>
        <ThemeButton />
        <FullscreenButton />
      </div>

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
      // The Sound browser takes the arrow keys for itself; Space still plays the loop.
      if (el.closest('[data-sound-browser]') && e.code !== 'Space') return;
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
  const trackSample = useProject((s) => s.trackSample);
  useEffect(() => {
    trackSample.forEach((id, track) => void audio.setTrackSample(track, findSound(id)?.sound.url ?? null).catch(() => {}));
  }, [trackSample]);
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

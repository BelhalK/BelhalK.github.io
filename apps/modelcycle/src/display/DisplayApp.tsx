import { type ButtonHTMLAttributes, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import {
  ArrowDown, ArrowLeft, ArrowUp, Bluetooth, BookOpen, Cable, ChevronDown, Cpu, Eye, EyeOff, LayoutGrid, Moon, RectangleHorizontal,
  RectangleVertical, RotateCw, SlidersHorizontal, Sun, Unplug,
} from 'lucide-react';
import { TipProvider } from '@/components/ui';
import { useApplyTheme, useTheme } from '@/lib/theme';
import {
  CHANNEL, CONFIG_KEY, decodePacket, DEFAULT_CONFIG, type DisplayConfig, encodeConfig, encodeFrame, type Frame,
  encodeShow, loadConfig, NOTE_AGE_OFFSET, type Packet, SCREENS, type ScreenId, type StudioMessage,
} from '@/lib/displayProtocol';
import { canvasGfx, drawScreen, PALETTES, screenSize } from './render';
import { DeviceModel } from './device';
import { bleSupported, link, serialSupported, useLink } from './link';
import { demoFrame } from './demo';

/** No frame from a studio tab for this long, and the demo loop takes over. */
const STUDIO_TIMEOUT_MS = 2500;

function useConfig() {
  const [config, setConfig] = useState<DisplayConfig>(loadConfig);
  useEffect(() => {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  }, [config]);
  return [config, setConfig] as const;
}

/** The newest frame from the studio tab, or null when none is open. */
function useStudioFrame() {
  const [frame, setFrame] = useState<Frame | null>(null);
  const last = useRef(0);
  useEffect(() => {
    if (!('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (e: MessageEvent<StudioMessage>) => {
      if (e.data?.type === 'frame') {
        last.current = Date.now();
        setFrame(e.data.frame);
      } else if (e.data?.type === 'bye') setFrame(null);
    };
    channel.postMessage({ type: 'hello' } satisfies StudioMessage);
    // A stopped studio only posts on changes, so it is asked again now and then.
    const ask = window.setInterval(() => {
      if (Date.now() - last.current > STUDIO_TIMEOUT_MS) channel.postMessage({ type: 'hello' } satisfies StudioMessage);
    }, 1000);
    const stale = window.setInterval(() => {
      if (last.current && Date.now() - last.current > STUDIO_TIMEOUT_MS * 2) setFrame(null);
    }, 1000);
    return () => {
      channel.close();
      window.clearInterval(ask);
      window.clearInterval(stale);
    };
  }, []);
  return frame;
}

// ---------- Controls for this page: rounder than the studio's ----------

function Card({ icon, title, aside, children }: { icon: ReactNode; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-paper p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <header className="mb-3 flex items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-wash text-ink">{icon}</span>
        <h2 className="text-[13px] font-semibold">{title}</h2>
        {aside && <span className="ml-auto">{aside}</span>}
      </header>
      {children}
    </section>
  );
}

function Pill({ variant = 'ghost', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'solid' | 'ghost' | 'outline' }) {
  return (
    <button
      type="button"
      {...props}
      className={clsx(
        'inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'solid' && 'bg-ink text-paper hover:bg-press',
        variant === 'outline' && 'border border-line bg-paper hover:border-ink',
        variant === 'ghost' && 'text-muted hover:bg-wash hover:text-ink',
        className,
      )}
    />
  );
}

function Choice<T extends string>({ value, onChange, options, ariaLabel, className }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={clsx('inline-flex rounded-full bg-wash p-0.5', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150',
            value === o.value ? 'bg-ink text-paper' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx('relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-150', checked ? 'bg-ink' : 'bg-line')}
    >
      <span className={clsx('absolute top-0.5 left-0.5 size-4 rounded-full bg-paper shadow transition-transform duration-150', checked && 'translate-x-4')} />
    </button>
  );
}

/** One labelled setting: name on the left, control on the right. */
function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-[13px]">{label}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

// ---------- Sections ----------

function StatusPill() {
  const { status } = useLink();
  const text = { connected: 'Connected', connecting: 'Connecting', lost: 'Lost', error: 'Failed', idle: 'Not connected' }[status];
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium', status === 'connected' ? 'bg-[#0f8f6b]/12 text-[#0f8f6b]' : status === 'error' || status === 'lost' ? 'bg-live/10 text-live-dark' : 'bg-wash text-muted')}>
      <span className={clsx('size-1.5 rounded-full', status === 'connected' ? 'bg-[#0f8f6b]' : status === 'error' || status === 'lost' ? 'bg-live-dark' : status === 'connecting' ? 'animate-pulse bg-muted' : 'bg-muted')} />
      {text}
    </span>
  );
}

function ConnectionSection() {
  const { status, name, error, sent, lastBytes, kind } = useLink();
  const connected = status === 'connected';
  const busy = status === 'connecting';
  return (
    <Card icon={<Bluetooth className="size-3.5" />} title="Connection" aside={<StatusPill />}>
      {connected ? (
        <div className="flex items-center gap-3 rounded-xl bg-wash px-3 py-2.5">
          {kind === 'serial' ? <Cable className="size-4 text-muted" /> : <Bluetooth className="size-4 text-muted" />}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium">{name}</div>
            <div className="mono text-[11px] text-muted">{sent} packets · {lastBytes} B</div>
          </div>
          <Pill variant="outline" className="h-8 px-3" onClick={() => void link.disconnect()}><Unplug className="size-3.5" /> Disconnect</Pill>
        </div>
      ) : !bleSupported() ? (
        <p className="rounded-xl bg-wash px-3 py-2.5 text-xs text-live-dark">No Web Bluetooth in this browser. Open this page in Chrome.</p>
      ) : (
        <>
          {status === 'lost' && kind === 'ble' ? (
            <Pill variant="solid" className="w-full" onClick={() => void link.reconnectBle()}><Bluetooth className="size-4" /> Reconnect</Pill>
          ) : (
            <Pill variant="solid" className="w-full" disabled={busy} onClick={() => void link.connectBle()}>
              <Bluetooth className="size-4" /> {busy ? 'Connecting…' : 'Set up Bluetooth'}
            </Pill>
          )}
          <p className="mt-2 text-center text-xs text-muted">
            Turn the board on near the Mac, then pick <span className="mono text-ink">MC Display</span>.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-1">
            <Pill className="h-7 px-3 text-xs" disabled={busy} onClick={() => void link.connectBle(true)}>Not listed? Show all devices</Pill>
            {serialSupported() && <Pill className="h-7 px-3 text-xs" disabled={busy} onClick={() => void link.connectSerial()}><Cable className="size-3" /> USB cable</Pill>}
          </div>
        </>
      )}
      {error && status === 'error' && <p className="mt-2 rounded-xl bg-live/10 px-3 py-2 text-xs text-live-dark">{error}</p>}
    </Card>
  );
}

function LayoutSection({ config, setConfig }: { config: DisplayConfig; setConfig: (c: DisplayConfig) => void }) {
  return (
    <Card icon={<RotateCw className="size-3.5" />} title="Orientation">
      <Choice
        ariaLabel="Orientation"
        className="w-full"
        value={config.portrait ? 'portrait' : 'landscape'}
        onChange={(v) => setConfig({ ...config, portrait: v === 'portrait' })}
        options={[
          { value: 'landscape', label: <><RectangleHorizontal className="size-3.5" /> Landscape</> },
          { value: 'portrait', label: <><RectangleVertical className="size-3.5" /> Portrait</> },
        ]}
      />
      <div className="mt-3">
        <Row label="Turn 180°" hint={config.portrait ? 'USB-C at the top' : 'USB-C on the left'}>
          <Toggle checked={config.flip} onChange={(flip) => setConfig({ ...config, flip })} label="Turn the picture 180°" />
        </Row>
      </div>
    </Card>
  );
}

function ScreensSection({ config, setConfig, shown, onPick }: {
  config: DisplayConfig;
  setConfig: (c: DisplayConfig) => void;
  shown: ScreenId;
  onPick: (id: ScreenId) => void;
}) {
  // Shown screens first, in button order, then the hidden ones.
  const ordered = [...config.screens, ...SCREENS.map((s) => s.id).filter((id) => !config.screens.includes(id))];
  const move = (id: ScreenId, by: number) => {
    const list = [...config.screens];
    const i = list.indexOf(id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setConfig({ ...config, screens: list });
  };
  const toggle = (id: ScreenId) => {
    const on = config.screens.includes(id);
    if (on && config.screens.length === 1) return;
    setConfig({ ...config, screens: on ? config.screens.filter((s) => s !== id) : [...config.screens, id] });
  };
  const icon = 'grid size-7 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-paper hover:text-ink disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent';
  return (
    <Card icon={<LayoutGrid className="size-3.5" />} title="Screens" aside={<span className="text-xs text-muted">{config.screens.length} of {SCREENS.length} shown</span>}>
      <ol className="flex flex-col gap-1">
        {ordered.map((id) => {
          const s = SCREENS.find((x) => x.id === id)!;
          const on = config.screens.includes(id);
          const pos = config.screens.indexOf(id);
          return (
            <li key={id} className={clsx('group flex items-center gap-1 rounded-xl py-1 pr-1 pl-1.5 transition-colors', shown === id ? 'bg-wash ring-1 ring-ink' : 'hover:bg-wash')}>
              <span className={clsx('mono grid size-6 shrink-0 place-items-center rounded-full text-[11px]', on ? 'bg-ink text-paper' : 'border border-dashed border-line text-muted')}>{on ? pos + 1 : ''}</span>
              <button type="button" onClick={() => onPick(id)} title={s.about} className={clsx('min-w-0 flex-1 cursor-pointer truncate px-1.5 text-left text-[13px]', on ? 'font-medium' : 'text-muted')} aria-label={`Preview ${s.name}`}>
                {s.name}
              </button>
              <button type="button" className={icon} aria-label={`Move ${s.name} up`} disabled={!on || pos === 0} onClick={() => move(id, -1)}><ArrowUp className="size-3.5" /></button>
              <button type="button" className={icon} aria-label={`Move ${s.name} down`} disabled={!on || pos === config.screens.length - 1} onClick={() => move(id, 1)}><ArrowDown className="size-3.5" /></button>
              <button type="button" className={clsx(icon, on && 'text-ink')} aria-label={on ? `Hide ${s.name}` : `Show ${s.name}`} disabled={on && config.screens.length === 1} onClick={() => toggle(id)}>
                {on ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 px-1 text-xs text-muted">Tap a name to preview it. The board's buttons go through them in this order.</p>
    </Card>
  );
}

function LookSection({ config, setConfig }: { config: DisplayConfig; setConfig: (c: DisplayConfig) => void }) {
  const up = (patch: Partial<DisplayConfig>) => setConfig({ ...config, ...patch });
  return (
    <Card
      icon={<SlidersHorizontal className="size-3.5" />}
      title="Look and behaviour"
      aside={<button type="button" className="cursor-pointer rounded-full px-2 py-1 text-xs text-muted hover:bg-wash hover:text-ink" onClick={() => setConfig({ ...DEFAULT_CONFIG, portrait: config.portrait, flip: config.flip })}>Reset</button>}
    >
      <div className="flex flex-col gap-2">
        <Row label="Colours">
          <Choice ariaLabel="Colours" value={config.theme} onChange={(theme) => up({ theme })} options={[{ value: 'night', label: 'Night' }, { value: 'paper', label: 'Paper' }]} />
        </Row>
        <Row label="Brightness">
          <label className="flex items-center gap-2">
            <input type="range" min={20} max={255} value={config.brightness} aria-label="Brightness" onChange={(e) => up({ brightness: Number(e.target.value) })} className="w-32 cursor-pointer accent-ink" />
            <span className="mono w-9 text-right text-xs text-muted">{Math.round((config.brightness / 255) * 100)}%</span>
          </label>
        </Row>
        <Row label="Next screen">
          <Choice
            ariaLabel="Next screen"
            value={String(config.cycleSeconds)}
            onChange={(v) => up({ cycleSeconds: Number(v) })}
            options={[{ value: '0', label: 'Buttons' }, { value: '5', label: '5 s' }, { value: '10', label: '10 s' }, { value: '20', label: '20 s' }]}
          />
        </Row>
        <Row label="Pop up live notes" hint="Shows each FM-1 note for 2.5 s">
          <Toggle checked={config.popLive} onChange={(popLive) => up({ popLive })} label="Pop up live notes" />
        </Row>
      </div>
    </Card>
  );
}

// ---------- Glossary: what each number on the board means ----------

type Band = { tone: 'good' | 'warn' | 'bad'; text: string };

const GLOSSARY: { name: string; label: string; asks: string; read: ReactNode; bands: Band[]; fix: string }[] = [
  {
    name: 'Key fit',
    label: 'KEY',
    asks: 'Harmony: do the notes agree on one key?',
    read: <>The key set on the Sequencer (Key: auto lets the notes pick one, and a few notes nearly always fit some key, so set it), and the % of the pitched notes (Tone, Chord, FM-1) inside it. A note off the key on a beat counts 1.5x, because there it sounds like a choice. Bars: the 12 notes, green in key, red outside.</>,
    bands: [{ tone: 'good', text: '85% +' }, { tone: 'warn', text: '70–84%' }, { tone: 'bad', text: 'under 70%, or "no key clearly wins"' }],
    fix: 'Move the red notes a semitone, or put them off the beat as passing notes.',
  },
  {
    name: 'Clashes',
    label: 'CLASH',
    asks: 'Tension: which notes rub when they sound together?',
    read: <>How many pairs of notes fight when one comes in over the other: a semitone (b2) or a major 7th, then a tritone. Under C2 everything counts double, and two bass notes closer than a fifth are mud. The strip shows where in the loop; the text names the worst step. Lower is better.</>,
    bands: [{ tone: 'good', text: '0' }, { tone: 'warn', text: '1–2 mild ones' }, { tone: 'bad', text: '3 +, or a semitone / mud in the bass' }],
    fix: 'Shift one of the two notes, move it an octave up, or let the held note stop first.',
  },
  {
    name: 'Groove',
    label: 'GROOVE',
    asks: 'Rhythm: does it move the body?',
    read: <>A word and a %. <b>Pulse</b> is how much weight lands on the four beats (kick and snare count double). <b>syn</b> is syncopation, 0 to 1: how many notes are pushed ahead of a stronger beat. <b>Lock</b>: FM-1 and Chops land on the kick or clear of it, not one step beside it (a flam).</>,
    bands: [{ tone: 'good', text: '75% +, usually "tight"' }, { tone: 'warn', text: '55–74%, or "stiff" (syn under .08)' }, { tone: 'bad', text: 'under 55%, usually "loose" or "falling over"' }],
    fix: 'Stiff: push one note off the beat. Loose: kick back on the beats. Falling over: anchor beat 1. Sweet spot syn .08–.50.',
  },
  {
    name: 'Melody',
    label: 'MELODY',
    asks: 'Line: can you follow the FM-1 as one tune?',
    read: <>The FM-1 line (or the busiest Tone / Chord lane when FM-1 is empty), note by note, including what you play live. Every move between two notes costs: up to a major third is free, past a fifth a little, past an octave a lot. A range wider than an octave and a fifth, or one note over and over, costs too. The drawing is the line itself: amber notes come in by a leap past a fifth, red past an octave. <b>smooth</b> is the share of moves of a third or less.</>,
    bands: [{ tone: 'good', text: '75% +' }, { tone: 'warn', text: '55–74%: a few big leaps, or a flat line' }, { tone: 'bad', text: 'under 55%: jumps across octaves' }],
    fix: 'Bring the red notes an octave towards their neighbours, keep the line within two octaves, and move mostly by steps.',
  },
  {
    name: 'Live note',
    label: 'LIVE',
    asks: 'Performance: did the note you just played fit?',
    read: <>The last FM-1 note. Its colour is the key check, the dot is timing against the grid and swing (60 ms either side), and red text names a clash with the loop.</>,
    bands: [{ tone: 'good', text: 'in key, within 15 ms' }, { tone: 'warn', text: 'outside off the beat, 15–35 ms' }, { tone: 'bad', text: 'outside on a beat, 35 ms +' }],
    fix: 'Red name: try a semitone either way. Dot off centre: play with the kick, not ahead of it.',
  },
];

const BAND_COLOR = { good: 'bg-[#0f8f6b]', warn: 'bg-warn', bad: 'bg-live-dark' } as const;

function GlossarySection() {
  return (
    <Card icon={<BookOpen className="size-3.5" />} title="Glossary" aside={<span className="text-xs text-muted">reading the numbers</span>}>
      <p className="mb-2 px-1 text-xs text-muted">
        Each metric hears a different side of the loop. Colours on the board: <span className="text-[#0f8f6b]">green</span> sounds right,{' '}
        <span className="text-warn">amber</span> worth a look, <span className="text-live-dark">red</span> likely heard as a mistake. The small
        arrows show what your live playing changed: green better, red worse.
      </p>
      <div className="flex flex-col gap-1">
        {GLOSSARY.map((g, i) => (
          <details key={g.name} open={i === 0} className="group rounded-xl px-3 py-2 open:bg-wash hover:bg-wash">
            <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
              <span className="mono w-14 shrink-0 text-[11px] text-muted">{g.label}</span>
              <span className="min-w-0 flex-1">
                <span className="text-[13px] font-medium">{g.name}</span>
                <span className="block text-xs text-muted">{g.asks}</span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-2 space-y-2 text-xs">
              <p className="text-muted [&_b]:font-medium [&_b]:text-ink">{g.read}</p>
              <ul className="space-y-1">
                {g.bands.map((b) => (
                  <li key={b.tone} className="flex items-baseline gap-2">
                    <span className={clsx('size-2 shrink-0 translate-y-[1px] rounded-full', BAND_COLOR[b.tone])} />
                    <span>{b.text}</span>
                  </li>
                ))}
              </ul>
              <p><span className="font-medium">Fix: </span><span className="text-muted">{g.fix}</span></p>
            </div>
          </details>
        ))}
      </div>
    </Card>
  );
}

function FirmwareSection() {
  return (
    <details open className="group rounded-2xl border border-line bg-paper p-4">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-wash"><Cpu className="size-3.5" /></span>
        <span className="text-[13px] font-semibold">Firmware</span>
        <ChevronDown className="ml-auto size-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs text-muted">
        <li>Open <span className="mono text-ink">firmware/modelcycle_display</span> in the Arduino IDE.</li>
        <li>Board <span className="text-ink">ESP32S3 Dev Module</span>, USB CDC on, PSRAM OPI. Libraries: TFT_eSPI, NimBLE-Arduino.</li>
        <li>Upload, then Set up Bluetooth. BOOT = next, KEY = previous, hold KEY to switch off, press KEY to wake.</li>
      </ol>
    </details>
  );
}

const ZOOMS = [1, 1.5, 2, 3] as const;

/**
 * The largest zoom at which the whole board, bezel and buttons included, fits: next to the
 * settings in portrait, above them (in the top part of the window) in landscape.
 */
function fitZoom(portrait: boolean) {
  const side = portrait && window.innerWidth >= 1000;
  const roomW = side ? window.innerWidth - 440 - 64 : window.innerWidth - 64;
  const roomH = portrait ? window.innerHeight - 52 - 140 : (window.innerHeight - 52) * 0.6 - 110;
  // Board size in panel pixels per zoom step: screen + 2 x 10 bezel + 34 tail + 5 USB-C.
  const [bw, bh] = portrait ? [170 + 20, 320 + 20 + 39] : [320 + 20 + 39, 170 + 20];
  const fits = ZOOMS.filter((z) => bw * z <= roomW && bh * z <= roomH);
  return fits.length ? fits[fits.length - 1] : 1;
}

/** The board as it sits on the desk: the LCD drawn by the same code as the firmware, and its two buttons. */
function Simulator({ packet, config, screen, model, onButton, pageLabel, zoom, setZoom }: {
  packet: Packet | null;
  config: DisplayConfig;
  screen: ScreenId;
  model: DeviceModel;
  onButton: (which: 'next' | 'prev') => void;
  pageLabel: string;
  zoom: number;
  setZoom: (z: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dpr = window.devicePixelRatio || 1;
  const { w, h } = screenSize(config);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.save();
    const g = canvasGfx(ctx, zoom * dpr);
    if (config.flip) {
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
    }
    drawScreen(g, config, screen, packet, pageLabel);
    ctx.restore();
  });
  const light = model.brightness(config) / 255;
  const p = PALETTES[config.theme];
  const sw = w * zoom;
  const sh = h * zoom;
  // The T-Display-S3 is about 62 x 26 mm around a 42 x 23 mm panel; USB-C and both buttons at one end:
  // the right in landscape, the bottom in portrait, the other side when turned 180°.
  const portrait = config.portrait;
  const bezel = 10 * zoom;
  const tail = 34 * zoom;
  const direction = portrait ? (config.flip ? 'column-reverse' : 'column') : config.flip ? 'row-reverse' : 'row';
  const buttons = (
    <div className={clsx('flex justify-between', portrait ? (config.flip ? 'flex-row-reverse' : 'flex-row') : 'flex-col')} style={portrait ? { height: tail, paddingInline: 6 * zoom, gap: 12 * zoom } : { width: tail, paddingBlock: 6 * zoom }}>
      {(['next', 'prev'] as const).map((b) => (
        <button
          key={b}
          type="button"
          onClick={() => onButton(b)}
          aria-label={b === 'next' ? 'BOOT button: next screen' : 'KEY button: previous screen'}
          className="group flex cursor-pointer flex-col items-center justify-center gap-1"
        >
          <span
            className="block rounded-[3px] border border-[#555] bg-[#d9d9d9] shadow-[inset_0_-2px_0_#999] group-active:translate-y-px group-active:shadow-none"
            style={portrait ? { width: 8 * zoom, height: 14 * zoom } : { width: 14 * zoom, height: 8 * zoom }}
          />
          <span className="mono text-[10px] text-[#aab]">{b === 'next' ? 'BOOT' : 'KEY'}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-5">
      <div
        className="flex items-stretch rounded-[14px] bg-[#16181c] shadow-[0_18px_40px_rgb(0_0_0/0.35)] transition-[padding] duration-300"
        style={{ padding: bezel, flexDirection: direction }}
      >
        <div className="relative overflow-hidden rounded-[3px]" style={{ width: sw, height: sh, background: p.bg }}>
          <canvas
            key={portrait ? 'p' : 'l'}
            ref={canvas}
            width={sw * dpr}
            height={sh * dpr}
            className="animate-[mc-turn_300ms_ease-out]"
            style={{ width: sw, height: sh, filter: `brightness(${0.35 + light * 0.65})` }}
            aria-label={`Simulated T-Display-S3 showing ${SCREENS.find((s) => s.id === screen)?.name}`}
            role="img"
          />
        </div>
        <div className="flex items-center" style={{ flexDirection: direction }}>
          {buttons}
          <span className="block rounded-full bg-[#8a8f96]" style={portrait ? { width: 16 * zoom, height: 5 * zoom } : { width: 5 * zoom, height: 16 * zoom }} title="USB-C" />
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-full bg-paper px-3 py-1.5 text-xs text-muted shadow-[0_1px_2px_rgb(0_0_0/0.06)]">
        <span className="mono">{w} x {h} · ST7789 1.9"</span>
        <Choice ariaLabel="Zoom" value={String(zoom)} onChange={(v) => setZoom(Number(v))} options={ZOOMS.map((z) => ({ value: String(z), label: `${z}x` }))} />
      </div>
    </div>
  );
}

function ThemeToggle() {
  const dark = useTheme((s) => s.dark);
  const toggle = useTheme((s) => s.toggle);
  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Light mode' : 'Dark mode'} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-[2px] border border-paper/50 hover:border-paper">
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

export default function DisplayApp() {
  useApplyTheme();
  const [config, setConfig] = useConfig();
  const studio = useStudioFrame();
  const [zoom, setZoom] = useState<number>(1);
  // Turning the board keeps the zoom, unless the board would no longer fit the window.
  const turned = useRef(config.portrait);
  useEffect(() => {
    if (turned.current === config.portrait) return;
    turned.current = config.portrait;
    setZoom((z) => Math.min(z, fitZoom(config.portrait)));
  }, [config.portrait]);
  const model = useMemo(() => new DeviceModel(), []);
  const [, setTick] = useState(0);
  const boardScreen = useLink((s) => s.boardScreen);
  const status = useLink((s) => s.status);

  // The demo loop and the board's own clock (pop-ups, cycling, dimming) run on a timer.
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 100);
    return () => window.clearInterval(id);
  }, []);

  // A screen picked on the left stays up, even a hidden one, until a board button is pressed.
  const [preview, setPreview] = useState<ScreenId | null>(null);

  const now = Date.now();
  const frame = studio ?? demoFrame(now);
  const bytes = encodeFrame(frame, now);
  // The board gets the demo as stopped, so it dims and goes to sleep instead of playing it all night.
  const boardBytes = studio ? bytes : encodeFrame({ ...frame, playing: false }, now);
  const packet = decodePacket(bytes);
  if (packet) model.onPacket(config, packet, now);
  model.tick(config, now);

  // The board says which screen its buttons picked; the simulator follows it.
  useEffect(() => {
    if (boardScreen === null) return;
    model.index = boardScreen;
    setPreview(null);
  }, [boardScreen, model]);

  const screen = preview ?? model.current(config, now);
  // What is picked here goes to the board too, so both show the same screen.
  const showOnBoard = () => {
    if (useLink.getState().status === 'connected') link.sendConfig(encodeShow(model.index));
  };
  const pageLabel = config.screens.length > 1 && config.screens.includes(screen) ? `${config.screens.indexOf(screen) + 1}/${config.screens.length}` : '';

  // To the board: config on connect and on every change, metrics whenever they change.
  const configBytes = useMemo(() => encodeConfig(config), [config]);
  useEffect(() => {
    link.onConnect = () => {
      link.sendConfig(encodeConfig(loadConfig()));
    };
  }, []);
  useEffect(() => {
    if (status === 'connected') link.sendConfig(configBytes);
  }, [configBytes, status]);
  const sentKey = useRef('');
  useEffect(() => {
    if (status !== 'connected') return;
    // The note's age ticks every 100 ms; only send when something else moved or the age crossed a second.
    const shown = Array.from(boardBytes);
    shown[NOTE_AGE_OFFSET] = Math.floor(shown[NOTE_AGE_OFFSET] / 10);
    const key = shown.join(',');
    if (key === sentKey.current) return;
    sentKey.current = key;
    link.sendMetrics(boardBytes);
  });

  return (
    <TipProvider>
      <div className="flex h-full flex-col">
        <header className="on-ink flex h-[52px] shrink-0 items-center gap-4 bg-ink px-4 text-paper">
          <a href={import.meta.env.BASE_URL} className="flex h-8 items-center gap-1.5 rounded-[2px] border border-paper/50 px-3 font-semibold hover:border-paper">
            <ArrowLeft className="size-3.5" /> Studio
          </a>
          <strong className="text-[15px] font-semibold whitespace-nowrap">Desk display</strong>
          <span className="text-xs whitespace-nowrap text-paper/70">LILYGO T-Display-S3</span>
          <div className="flex-1" />
          <span className="flex items-center gap-1.5 text-xs whitespace-nowrap">
            <span className={clsx('size-2', studio ? 'bg-paper' : 'border border-paper')} />
            {studio ? `Studio open · ${studio.pattern}` : 'Studio not open: demo loop'}
          </span>
          <ThemeToggle />
        </header>
        {/* Portrait: the board on the right of the settings. Landscape: the board on top, settings under it. */}
        <main className={clsx('relative grid min-h-0 flex-1', config.portrait ? 'grid-cols-[minmax(0,3fr)_minmax(360px,2fr)] max-[1000px]:grid-cols-1 max-[1000px]:overflow-auto' : 'grid-cols-1 content-start overflow-auto')}>
          <div className={clsx('grid min-h-0 grid-cols-[repeat(auto-fit,minmax(320px,1fr))] content-start items-start gap-3 p-4', config.portrait ? 'overflow-y-auto border-r border-line max-[1000px]:order-2 max-[1000px]:overflow-visible max-[1000px]:border-r-0' : 'order-2')}>
            <div className="flex flex-col gap-3">
              <ConnectionSection />
              <LayoutSection config={config} setConfig={setConfig} />
              <LookSection config={config} setConfig={setConfig} />
              <FirmwareSection />
            </div>
            <div className="flex flex-col gap-3">
              <ScreensSection config={config} setConfig={setConfig} shown={screen} onPick={(id) => {
                model.show(config, id, Date.now());
                setPreview(id);
                if (config.screens.includes(id)) showOnBoard();
              }} />
              <GlossarySection />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfig({ ...config, portrait: !config.portrait })}
            aria-label={config.portrait ? 'Turn to landscape' : 'Turn to portrait'}
            title={config.portrait ? 'Turn to landscape' : 'Turn to portrait'}
            className="absolute top-3 right-4 z-10 grid size-8 cursor-pointer place-items-center rounded-[2px] border border-line bg-paper text-ink hover:border-ink"
          >
            {config.portrait ? <RectangleHorizontal className="size-4" /> : <RectangleVertical className="size-4" />}
          </button>
          <div className={clsx('flex min-h-0 flex-col items-center justify-[safe_center] gap-6 bg-wash p-8', config.portrait ? 'overflow-auto max-[1000px]:order-1' : 'order-1 border-b border-line')}>
            <Simulator
              packet={packet}
              config={config}
              screen={screen}
              model={model}
              pageLabel={pageLabel}
              zoom={zoom}
              setZoom={setZoom}
              onButton={(b) => {
                setPreview(null);
                if (b === 'next') model.next(config, Date.now());
                else model.prev(config, Date.now());
                showOnBoard();
              }}
            />
            {preview && (
              <p className="flex items-center gap-2 text-xs">
                <span>Holding {SCREENS.find((s) => s.id === preview)?.name}{config.screens.includes(preview) ? '' : ' (hidden on the board)'}.</span>
                <Pill variant="outline" className="h-7 px-3 text-xs" onClick={() => setPreview(null)}>Run like the board</Pill>
              </p>
            )}
            <p className="max-w-[420px] text-center text-xs text-muted">
              {studio ? 'Live from the studio tab: exactly what the board shows.' : 'Demo loop. Open the studio in another tab and this follows it.'}
            </p>
          </div>
        </main>
      </div>
    </TipProvider>
  );
}

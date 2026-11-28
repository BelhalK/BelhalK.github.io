import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { ArrowDown, ArrowLeft, ArrowUp, Bluetooth, Cable, Eye, EyeOff, Moon, Sun, Unplug, Wifi } from 'lucide-react';
import { Button, Segmented, Switch, TipProvider } from '@/components/ui';
import { useApplyTheme, useTheme } from '@/lib/theme';
import {
  CHANNEL, CONFIG_KEY, decodePacket, DEFAULT_CONFIG, type DisplayConfig, encodeConfig, encodeFrame, type Frame,
  encodeShow, loadConfig, NOTE_AGE_OFFSET, type Packet, SCREENS, type ScreenId, type StudioMessage,
} from '@/lib/displayProtocol';
import { canvasGfx, drawScreen, H, PALETTES, W } from './render';
import { DeviceModel } from './device';
import { bleSupported, link, type LinkKind, serialSupported, useLink } from './link';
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

const SECTION = 'border-b border-line px-5 py-4';

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={SECTION}>
      <header className="mb-3 flex items-baseline gap-3">
        <h2 className="text-[13px] font-semibold">{title}</h2>
        {aside && <span className="ml-auto text-xs text-muted">{aside}</span>}
      </header>
      {children}
    </section>
  );
}

function ConnectionSection({ kind, setKind }: { kind: LinkKind | 'wifi'; setKind: (k: LinkKind | 'wifi') => void }) {
  const { status, name, error, sent, lastBytes, kind: linked } = useLink();
  const connected = status === 'connected';
  const statusText = status === 'connected' ? `Connected to ${name}` : status === 'connecting' ? 'Connecting' : status === 'lost' ? 'Lost the board' : status === 'error' ? 'Could not connect' : 'Not connected';
  return (
    <Section title="Connection" aside={<span className="flex items-center gap-1.5"><span className={clsx('size-2', connected ? 'bg-[#0f8f6b]' : status === 'error' || status === 'lost' ? 'bg-live-dark' : 'border border-ink')} />{statusText}</span>}>
      <Segmented
        ariaLabel="How the board connects"
        className="mb-3 w-full"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'ble', label: 'Bluetooth LE' },
          { value: 'serial', label: 'USB cable' },
          { value: 'wifi', label: 'Wi-Fi' },
        ]}
      />
      {kind === 'ble' && (
        <>
          <p className="mb-3 text-xs text-muted">
            The board advertises as <span className="mono text-ink">MC Display</span>. No server, nothing on the VPS: Chrome talks to it straight from this page.
            Press Connect once per session; keep this tab open while you play.
          </p>
          {!bleSupported() ? (
            <p className="text-xs text-live-dark">This browser has no Web Bluetooth. Use Chrome on the Mac.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {connected && linked === 'ble' ? (
                <Button onClick={() => void link.disconnect()}><Unplug className="size-3.5" /> Disconnect</Button>
              ) : status === 'lost' && linked === 'ble' ? (
                <Button variant="solid" onClick={() => void link.reconnectBle()}><Bluetooth className="size-3.5" /> Reconnect</Button>
              ) : (
                <Button variant="solid" disabled={status === 'connecting'} onClick={() => void link.connectBle()}><Bluetooth className="size-3.5" /> Connect display</Button>
              )}
            </div>
          )}
        </>
      )}
      {kind === 'serial' && (
        <>
          <p className="mb-3 text-xs text-muted">
            For writing and testing the firmware: same packets over the USB-C cable at 115200 baud. Close the Arduino serial monitor first, only one program can hold the port.
          </p>
          {!serialSupported() ? (
            <p className="text-xs text-live-dark">This browser has no Web Serial. Use Chrome on the Mac.</p>
          ) : connected && linked === 'serial' ? (
            <Button onClick={() => void link.disconnect()}><Unplug className="size-3.5" /> Disconnect</Button>
          ) : (
            <Button variant="solid" disabled={status === 'connecting'} onClick={() => void link.connectSerial()}><Cable className="size-3.5" /> Choose USB port</Button>
          )}
        </>
      )}
      {kind === 'wifi' && (
        <div className="flex gap-2.5 text-xs">
          <Wifi className="mt-0.5 size-4 shrink-0 text-muted" />
          <p className="text-muted">
            Not offered. belhal.com is HTTPS, and Chrome blocks an HTTPS page from opening a plain <span className="mono">ws://</span> link to a board on the home network.
            A relay through a cloud service would add delay and an outside dependency. Bluetooth does the same job with nothing in between, so it is the one to use.
          </p>
        </div>
      )}
      {error && status === 'error' && <p className="mt-2 text-xs text-live-dark">{error}</p>}
      {connected && <p className="mono mt-2 text-[11px] text-muted">{sent} packets sent · last {lastBytes} bytes</p>}
    </Section>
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
  return (
    <Section title="Screens" aside="Tap one to preview it. The buttons step through the shown ones in this order">
      <ol className="flex flex-col gap-1">
        {ordered.map((id) => {
          const s = SCREENS.find((x) => x.id === id)!;
          const on = config.screens.includes(id);
          const pos = config.screens.indexOf(id);
          return (
            <li key={id} className={clsx('flex items-center gap-2 rounded-[2px] border px-2 py-1.5', shown === id ? 'border-ink bg-wash' : 'border-line', !on && 'opacity-60')}>
              <span className="mono w-5 text-center text-[11px] text-muted">{on ? pos + 1 : ''}</span>
              <button type="button" onClick={() => onPick(id)} className="min-w-0 flex-1 cursor-pointer text-left" aria-label={`Preview ${s.name}`}>
                <span className="block text-[13px] font-medium">{s.name}</span>
                <span className="block truncate text-xs text-muted">{s.about}</span>
              </button>
              <Button size="icon" variant="ghost" aria-label={`Move ${s.name} up`} disabled={!on || pos === 0} onClick={() => move(id, -1)}><ArrowUp className="size-3.5" /></Button>
              <Button size="icon" variant="ghost" aria-label={`Move ${s.name} down`} disabled={!on || pos === config.screens.length - 1} onClick={() => move(id, 1)}><ArrowDown className="size-3.5" /></Button>
              <Button size="icon" pressed={on} aria-label={on ? `Hide ${s.name}` : `Show ${s.name}`} title={on ? 'Shown on the board' : 'Hidden'} disabled={on && config.screens.length === 1} onClick={() => toggle(id)}>
                {on ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              </Button>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

function LookSection({ config, setConfig }: { config: DisplayConfig; setConfig: (c: DisplayConfig) => void }) {
  const up = (patch: Partial<DisplayConfig>) => setConfig({ ...config, ...patch });
  return (
    <Section title="On the board">
      <div className="grid grid-cols-[120px_1fr] items-center gap-x-4 gap-y-3 text-xs">
        <span>Colours</span>
        <Segmented ariaLabel="Colours" value={config.theme} onChange={(theme) => up({ theme })} options={[{ value: 'night', label: 'Night' }, { value: 'paper', label: 'Paper' }]} className="w-fit" />
        <span>Brightness</span>
        <label className="flex items-center gap-2">
          <input type="range" min={20} max={255} value={config.brightness} aria-label="Brightness" onChange={(e) => up({ brightness: Number(e.target.value) })} className="w-48 cursor-pointer accent-ink" />
          <span className="mono w-10">{Math.round((config.brightness / 255) * 100)}%</span>
        </label>
        <span>Change screen</span>
        <Segmented
          ariaLabel="Change screen"
          className="w-fit"
          value={String(config.cycleSeconds)}
          onChange={(v) => up({ cycleSeconds: Number(v) })}
          options={[{ value: '0', label: 'Buttons only' }, { value: '5', label: 'Every 5 s' }, { value: '10', label: '10 s' }, { value: '20', label: '20 s' }]}
        />
        <span>Live note</span>
        <Switch checked={config.popLive} onChange={(popLive) => up({ popLive })} label="Jump to Live note for 2.5 s when an FM-1 note comes in" />
        <span>Battery</span>
        <Switch checked={config.dimWhenStopped} onChange={(dimWhenStopped) => up({ dimWhenStopped })} label="Dim to a quarter after 30 s stopped" />
        <span>Orientation</span>
        <Switch checked={config.flip} onChange={(flip) => up({ flip })} label="Turn the picture 180°, for a stand with USB-C on the other side" />
      </div>
      <Button size="sm" variant="ghost" className="mt-3" onClick={() => setConfig(DEFAULT_CONFIG)}>Back to defaults</Button>
    </Section>
  );
}

function FirmwareSection() {
  return (
    <Section title="Firmware">
      <ol className="list-decimal space-y-1 pl-4 text-xs text-muted">
        <li>In the repo: <span className="mono text-ink">apps/modelcycle/firmware/modelcycle_display</span>. Open the sketch in the Arduino IDE.</li>
        <li>Board <span className="text-ink">ESP32S3 Dev Module</span>, USB CDC On Boot enabled, PSRAM OPI. Libraries: TFT_eSPI (with the LilyGo T-Display-S3 setup) and NimBLE-Arduino.</li>
        <li>Upload, then Connect above. BOOT (IO0) is next screen, KEY (IO14) is previous; hold KEY to turn the backlight off.</li>
      </ol>
    </Section>
  );
}

const ZOOMS = [1, 2, 3] as const;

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
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.save();
    const g = canvasGfx(ctx, zoom * dpr);
    if (config.flip) {
      ctx.translate(W, H);
      ctx.rotate(Math.PI);
    }
    drawScreen(g, config, screen, packet, pageLabel);
    ctx.restore();
  });
  const light = model.brightness(config, Date.now()) / 255;
  const p = PALETTES[config.theme];
  const sw = W * zoom;
  const sh = H * zoom;
  // The T-Display-S3 is about 62 x 26 mm around a 42 x 23 mm panel; USB-C and both buttons at one end.
  const bezel = 10 * zoom;
  const tail = 34 * zoom;
  const usbRight = !config.flip;
  const buttons = (
    <div className="flex flex-col justify-between" style={{ width: tail, paddingBlock: 6 * zoom }}>
      {(['next', 'prev'] as const).map((b) => (
        <button
          key={b}
          type="button"
          onClick={() => onButton(b)}
          aria-label={b === 'next' ? 'BOOT button: next screen' : 'KEY button: previous screen'}
          className="group flex cursor-pointer flex-col items-center gap-1"
        >
          <span className="block rounded-[2px] border border-[#555] bg-[#d9d9d9] shadow-[inset_0_-2px_0_#999] group-active:translate-y-px group-active:shadow-none" style={{ width: 14 * zoom, height: 8 * zoom }} />
          <span className="mono text-[10px] text-[#aab]">{b === 'next' ? 'BOOT' : 'KEY'}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="flex items-stretch rounded-[6px] bg-[#16181c] shadow-[0_12px_32px_rgb(0_0_0/0.35)]"
        style={{ padding: bezel, flexDirection: usbRight ? 'row' : 'row-reverse' }}
      >
        <div className="relative" style={{ width: sw, height: sh, background: p.bg }}>
          <canvas
            ref={canvas}
            width={sw * dpr}
            height={sh * dpr}
            style={{ width: sw, height: sh, filter: `brightness(${0.35 + light * 0.65})` }}
            aria-label={`Simulated T-Display-S3 showing ${SCREENS.find((s) => s.id === screen)?.name}`}
            role="img"
          />
        </div>
        <div className="flex items-center" style={{ flexDirection: usbRight ? 'row' : 'row-reverse' }}>
          {buttons}
          <span className="block rounded-[3px] bg-[#8a8f96]" style={{ width: 5 * zoom, height: 16 * zoom }} title="USB-C" />
        </div>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="mono">320 x 170 · ST7789 1.9"</span>
        <Segmented ariaLabel="Zoom" value={String(zoom)} onChange={(v) => setZoom(Number(v))} options={ZOOMS.map((z) => ({ value: String(z), label: `${z}x` }))} />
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
  const [kind, setKind] = useState<LinkKind | 'wifi'>('ble');
  const [zoom, setZoom] = useState(() => (window.innerWidth >= 1100 ? 2 : 1));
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
    const shown = Array.from(bytes);
    shown[NOTE_AGE_OFFSET] = Math.floor(shown[NOTE_AGE_OFFSET] / 10);
    const key = shown.join(',');
    if (key === sentKey.current) return;
    sentKey.current = key;
    link.sendMetrics(bytes);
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
        <main className="grid min-h-0 flex-1 grid-cols-[minmax(420px,520px)_1fr] max-[1000px]:grid-cols-1 max-[1000px]:overflow-auto">
          <div className="min-h-0 overflow-y-auto border-r border-ink max-[1000px]:order-2 max-[1000px]:overflow-visible max-[1000px]:border-r-0">
            <ConnectionSection kind={kind} setKind={setKind} />
            <ScreensSection config={config} setConfig={setConfig} shown={screen} onPick={(id) => {
              model.show(config, id, Date.now());
              setPreview(id);
              if (config.screens.includes(id)) showOnBoard();
            }} />
            <LookSection config={config} setConfig={setConfig} />
            <FirmwareSection />
          </div>
          <div className="flex min-h-0 flex-col items-center justify-center gap-6 bg-wash p-8 max-[1000px]:order-1">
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
                <Button size="sm" onClick={() => setPreview(null)}>Run like the board</Button>
              </p>
            )}
            <p className="max-w-[520px] text-center text-xs text-muted">
              {studio
                ? 'Live from the studio tab. Play the loop and the FM-1 there; this is what the board shows.'
                : 'Open the studio in another tab of this browser and this follows it. Until then a demo loop plays, with an FM-1 note over it each time round.'}
            </p>
          </div>
        </main>
      </div>
    </TipProvider>
  );
}

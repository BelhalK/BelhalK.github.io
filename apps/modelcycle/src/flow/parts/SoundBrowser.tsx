import { useEffect, useRef, useState } from 'react';
import { useNodeId, useReactFlow } from '@xyflow/react';
import { clsx } from 'clsx';
import { Plus } from 'lucide-react';
import { audio } from '@/engine/audio';
import { CATALOG, findSound } from '@/lib/catalog';
import { DEVICE_TRACKS, LANE_NAMES, MATCH_LANE, shownLanes } from '@/lib/cycles';
import { KIT_LANE_NAMES } from '@/lib/kits';
import { useLive } from '@/store/live';
import { useProject } from '@/store/project';
import { Button, Select } from '@/components/ui';
import { Part } from '../Part';
import { baseType } from '../defaults';
import { FIT_PADDING } from '../PartsNav';

/** Puts the Sound browser on the canvas, pointed at a row, and brings it into view. */
export function openBrowser(lane: number | null) {
  const { nodes, addPart } = useProject.getState();
  if (!nodes.some((n) => baseType(n.id) === 'browser')) addPart('browser', { x: 0, y: 0 });
  const live = useLive.getState();
  live.set({ browseLane: lane, browseOpened: live.browseOpened + 1 });
}

/** A new extra row with the catalog sound picked last, then the browser on it to change it. */
export async function addCatalogRow() {
  const sound = findSound(useLive.getState().browseSound)?.sound ?? CATALOG[0].sounds[0];
  const id = crypto.randomUUID();
  await audio.addCatalogSound(id, sound.url);
  const lane = useProject.getState().addMatchRow({ id, name: sound.name, soundId: sound.id });
  if (lane === null) {
    audio.removeMatch(id);
    return null;
  }
  openBrowser(lane);
  return lane;
}

// The catalog sound closest to what T5 (bass) and T6 (chord) play in the laptop kit.
const KIT_TRACK_LIKE: Record<number, string> = { 4: 'instruments/bass-electric/Cs2', 5: 'instruments/piano/C4' };

/** T1 to T6 by track and sound, the laptop kit's own unless a catalog sound replaced it; extra rows by sound. */
const rowLabel = (lane: number, name?: string, sample?: string | null) =>
  lane < DEVICE_TRACKS ? `${LANE_NAMES[lane]} ${findSound(sample)?.sound.name ?? KIT_LANE_NAMES[lane]}` : name ?? LANE_NAMES[lane];

/**
 * Kits on the left, their sounds on the right. Up and down step through the sounds, left and right
 * through the kits on the same slot, so kick moves to the next kit's kick. Every move plays the
 * sound and puts it on the row at once.
 */
export function SoundBrowserPart() {
  const id = useNodeId();
  const { fitView } = useReactFlow();
  const lane = useLive((s) => s.browseLane);
  const opened = useLive((s) => s.browseOpened);
  const onDevice = useLive((s) => s.midi === 'connected');
  const matchRows = useProject((s) => s.matchRows);
  const trackSample = useProject((s) => s.trackSample);
  const setTrackSample = useProject((s) => s.setTrackSample);
  const renameMatchRow = useProject((s) => s.renameMatchRow);
  const rowsFull = matchRows.every(Boolean);

  const row = lane !== null && lane >= MATCH_LANE ? matchRows[lane - MATCH_LANE] : null;
  const target = lane !== null && (lane < DEVICE_TRACKS || row) ? lane : null;
  const currentId = target === null ? null : target < DEVICE_TRACKS ? trackSample[target] : row?.soundId ?? null;
  const current = findSound(currentId);

  const [bank, setBank] = useState(current?.bank ?? 0);
  const [index, setIndex] = useState(current?.index ?? 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const bankList = useRef<HTMLDivElement>(null);
  const soundList = useRef<HTMLDivElement>(null);

  // Pointed at another row: show the sound that row has. A kit track still on its own sound
  // starts on the same kind of sound, in the kit being browsed for drums.
  useEffect(() => {
    if (current) {
      setBank(current.bank);
      setIndex(current.index);
    } else if (target !== null && target < 4) {
      setBank((b) => (CATALOG[b].id === 'instruments' ? 0 : b));
      setIndex(target);
    } else if (target !== null && target < DEVICE_TRACKS) {
      const like = findSound(KIT_TRACK_LIKE[target])!;
      setBank(like.bank);
      setIndex(like.index);
    }
  }, [target, currentId]);

  // Opened from the Sequencer: frame it with the Sequencer, and take the arrow keys.
  useEffect(() => {
    if (!opened || !id) return;
    box.current?.focus({ preventScroll: true });
    // A new part stays hidden until it is measured, and a hidden element cannot take focus.
    const t = setTimeout(() => {
      box.current?.focus({ preventScroll: true });
      void fitView({ nodes: [{ id }, { id: 'sequencer' }], padding: FIT_PADDING, maxZoom: 1, duration: 250 });
    }, 80);
    return () => clearTimeout(t);
  }, [opened, id, fitView]);

  useEffect(() => {
    bankList.current?.querySelector<HTMLElement>(`[data-i="${bank}"]`)?.scrollIntoView({ block: 'nearest' });
    soundList.current?.querySelector<HTMLElement>(`[data-i="${index}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [bank, index]);

  const choose = async (b: number, i: number) => {
    const sound = CATALOG[b].sounds[i];
    setBank(b);
    setIndex(i);
    setError(null);
    useLive.getState().set({ browseSound: sound.id });
    const t = ++token.current;
    setLoading(true);
    try {
      const sample = await audio.catalogSample(sound.url);
      // Arrowing fast: only the last sound reached plays and stays.
      if (t !== token.current) return;
      void audio.previewSound(sound.url);
      if (target === null) return;
      if (target < DEVICE_TRACKS) {
        setTrackSample(target, sound.id);
      } else if (row) {
        await audio.addMatch(row.id, sample.data, sample.sampleRate);
        renameMatchRow(target, { ...row, name: sound.name, soundId: sound.id });
      }
    } catch {
      if (t === token.current) setError('Could not load that sound. Check the connection.');
    } finally {
      if (t === token.current) setLoading(false);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    const sounds = CATALOG[bank].sounds;
    let next: [number, number] | null = null;
    if (e.key === 'ArrowDown') next = [bank, Math.min(sounds.length - 1, index + 1)];
    else if (e.key === 'ArrowUp') next = [bank, Math.max(0, index - 1)];
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const b = Math.max(0, Math.min(CATALOG.length - 1, bank + (e.key === 'ArrowRight' ? 1 : -1)));
      next = [b, Math.min(index, CATALOG[b].sounds.length - 1)];
    } else if (e.key === 'Enter') next = [bank, index];
    if (!next) return;
    e.preventDefault();
    e.stopPropagation();
    void choose(...next);
  };

  const rows = shownLanes(matchRows).filter((l) => l < DEVICE_TRACKS || l >= MATCH_LANE);
  const sounds = CATALOG[bank].sounds;
  const active = (b: number, i?: number) => current?.bank === b && (i === undefined || current.index === i);

  return (
    <Part
      type="browser"
      width={420}
      status={loading ? 'Loading…' : target === null ? 'Pick a row' : rowLabel(target, row?.name, trackSample[target])}
    >
      <div className="mb-2 flex items-center gap-1.5">
        <Select
          ariaLabel="Row to change"
          className="min-w-0 flex-1"
          value={target === null ? undefined : String(target)}
          placeholder="Row to change"
          onChange={(v) => openBrowser(Number(v))}
          options={rows.map((l) => ({ value: String(l), label: rowLabel(l, matchRows[l - MATCH_LANE]?.name, trackSample[l]) }))}
        />
        <Button size="sm" disabled={rowsFull} title={rowsFull ? 'All four extra rows are in use' : 'A new row with the sound picked here'} onClick={() => void addCatalogRow().catch(() => setError('Could not load that sound. Check the connection.'))}>
          <Plus className="size-3" /> New row
        </Button>
      </div>

      <div
        ref={box}
        tabIndex={0}
        data-sound-browser
        role="group"
        aria-label="Sound catalog. Up and down change the sound, left and right the kit."
        onKeyDown={onKey}
        className="grid grid-cols-[150px_1fr] gap-2 rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
      >
        <div ref={bankList} className="nowheel h-[260px] overflow-y-auto border-y border-line">
          {CATALOG.map((b, i) => (
            <button
              key={b.id}
              type="button"
              tabIndex={-1}
              data-i={i}
              onClick={() => { box.current?.focus({ preventScroll: true }); void choose(i, Math.min(index, b.sounds.length - 1)); }}
              className={clsx(
                'flex w-full cursor-pointer items-center gap-1.5 border-b border-line px-1.5 py-1 text-left text-xs last:border-b-0',
                i === bank ? 'bg-ink text-paper' : 'hover:bg-wash',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{b.name}</span>
              {active(i) && <span className={clsx('size-1.5 shrink-0 rounded-full', i === bank ? 'bg-paper' : 'bg-live')} />}
            </button>
          ))}
        </div>
        <div ref={soundList} className="nowheel h-[260px] overflow-y-auto border-y border-line">
          {sounds.map((s, i) => (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              data-i={i}
              onClick={() => { box.current?.focus({ preventScroll: true }); void choose(bank, i); }}
              className={clsx(
                'flex w-full cursor-pointer items-center gap-1.5 border-b border-line px-1.5 py-1 text-left text-xs last:border-b-0',
                i === index ? 'bg-ink text-paper' : 'hover:bg-wash',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              {active(bank, i) && <span className="mono shrink-0 text-[10px]">on row</span>}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-2 text-xs text-muted">
        <span className="mono text-ink">↑ ↓</span> sound, <span className="mono text-ink">← →</span> kit, <span className="mono text-ink">Enter</span> plays it again, <span className="mono text-ink">Space</span> plays the loop. Each pick goes on the row at once.
      </p>
      {target !== null && target < DEVICE_TRACKS && (
        <div className="mt-1.5 flex items-center gap-2">
          <p className="flex-1 text-xs text-muted">
            {onDevice
              ? `${LANE_NAMES[target]} plays on the Cycles while it is connected. This sample plays when the laptop kit does.`
              : `Replaces the laptop kit's ${KIT_LANE_NAMES[target].toLowerCase()} on ${LANE_NAMES[target]}.`}
          </p>
          {trackSample[target] && <Button size="sm" onClick={() => setTrackSample(target, null)}>Kit sound</Button>}
        </div>
      )}
      {error && <p className="mt-1.5 text-xs text-live-dark">{error}</p>}
    </Part>
  );
}

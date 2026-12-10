import { useEffect, useState } from 'react';
import { Download, Plus, Share2, X } from 'lucide-react';
import { type ExportProgress, transport } from '@/engine/transport';
import { patternName } from '@/lib/cycles';
import { encodeMp3, fadeOut } from '@/lib/mp3';
import { useProject } from '@/store/project';
import { Button, Select, Tip } from '@/components/ui';
import { addCatalogRow } from './SoundBrowser';

/** A new Sequencer row with a catalog sound, and the Sound browser opened on it. */
export function AddRow() {
  const rowsFull = useProject((s) => s.matchRows.every(Boolean));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const add = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if ((await addCatalogRow()) === null) setMessage('All four extra rows are in use.');
    } catch {
      setMessage('Could not load the sound. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-2">
      <Tip text={rowsFull ? 'All four extra rows are in use. Clear a row, then remove it with its X.' : 'Add a row, then pick its sound in the Sound browser'}>
        <span><Button size="sm" disabled={rowsFull || busy} onClick={() => void add()}><Plus className="size-3" /> {busy ? 'Adding…' : 'Add row'}</Button></span>
      </Tip>
      {message && <span className="text-xs text-live-dark">{message}</span>}
    </div>
  );
}

const LOOP_OPTIONS = [1, 2, 4, 8, 16];

type ExportState =
  | { phase: 'idle' }
  | { phase: 'recording'; progress: ExportProgress | null }
  | { phase: 'encoding'; done: number }
  | { phase: 'ready'; file: File; url: string }
  | { phase: 'error'; message: string };

/** Records the pattern played from step 1 a few times over, and saves it as an MP3 to share. */
export function ExportMp3() {
  const [loops, setLoops] = useState(4);
  const [state, setState] = useState<ExportState>({ phase: 'idle' });

  useEffect(() => () => {
    if (state.phase === 'ready') URL.revokeObjectURL(state.url);
  }, [state]);

  const start = async () => {
    const { current, bpm } = useProject.getState();
    setState({ phase: 'recording', progress: null });
    try {
      const audioOut = await transport.exportLoops(loops, (progress) => setState({ phase: 'recording', progress }));
      setState({ phase: 'encoding', done: 0 });
      fadeOut(audioOut.left, audioOut.tailSamples);
      fadeOut(audioOut.right, audioOut.tailSamples);
      const blob = await encodeMp3(audioOut.left, audioOut.right, audioOut.sampleRate, 192, (done) => setState({ phase: 'encoding', done }));
      const file = new File([blob], `lalbecycle-${patternName(current)}-${bpm}bpm-x${loops}.mp3`, { type: 'audio/mpeg' });
      setState({ phase: 'ready', file, url: URL.createObjectURL(file) });
    } catch (err) {
      setState(err instanceof Error && err.message === 'Stopped' ? { phase: 'idle' } : { phase: 'error', message: 'The export failed. Try again.' });
    }
  };

  if (state.phase === 'recording') {
    const p = state.progress;
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-live-dark">{!p ? 'Starting…' : p.tail ? 'Letting the last hits ring…' : `Recording loop ${p.loop} of ${p.loops}`}</span>
        <Button size="sm" onClick={() => transport.stop()}>Cancel</Button>
      </div>
    );
  }
  if (state.phase === 'encoding') return <span className="text-xs">Encoding MP3 {Math.round(state.done * 100)}%</span>;
  if (state.phase === 'ready') {
    const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [state.file] });
    return (
      <div className="flex items-center gap-1.5">
        <a href={state.url} download={state.file.name} className="inline-flex h-6 items-center gap-1.5 rounded-[2px] border border-ink bg-ink px-2 text-xs font-medium text-paper hover:bg-press">
          <Download className="size-3" /> Download MP3
        </a>
        {canShare && (
          <Button size="sm" onClick={() => void navigator.share({ files: [state.file], title: state.file.name }).catch(() => {})}><Share2 className="size-3" /> Share</Button>
        )}
        <Button size="icon" variant="ghost" aria-label="Done" onClick={() => setState({ phase: 'idle' })}><X className="size-3.5" /></Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      {state.phase === 'error' && <span className="text-xs text-live-dark">{state.message}</span>}
      <Select
        ariaLabel="Times the loop repeats in the export"
        className="w-[96px]"
        value={String(loops)}
        onChange={(v) => setLoops(Number(v))}
        options={LOOP_OPTIONS.map((n) => ({ value: String(n), label: n === 1 ? 'Once' : `${n} times` }))}
      />
      <Tip text="Plays the pattern from step 1 that many times and records everything you hear, the Cycles included, as an MP3">
        <Button size="sm" variant="solid" onClick={() => void start()}><Download className="size-3" /> Export MP3</Button>
      </Tip>
    </div>
  );
}

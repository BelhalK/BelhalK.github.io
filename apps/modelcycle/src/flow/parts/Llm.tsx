import { useState } from 'react';
import { useNodeId } from '@xyflow/react';
import { Sparkles } from 'lucide-react';
import { DEVICE_TRACKS, MATCH_LANE, patternName } from '@/lib/cycles';
import { emptyPattern } from '@/lib/pattern';
import { readGenerated } from '@/lib/generated';
import { useLive } from '@/store/live';
import { beforeWrite, goBack, type PatternReturn, useProject } from '@/store/project';
import { Button, Segmented } from '@/components/ui';
import { baseType } from '../defaults';
import { Part } from '../Part';

type Length = '16' | '32' | '64';

/** The extra rows in use, by lane: a catalog instrument is pitched, a drum or a found sound is not. */
const extraRows = () => useProject.getState().matchRows.flatMap((row, i) => (row
  ? [{ lane: MATCH_LANE + i, name: row.name, pitched: !!row.soundId?.startsWith('instruments/') }]
  : []));

/** Writes every row of the first section, T1 to T6 and the extra rows, from a prompt, into an empty slot. */
export function useGenerator() {
  const setTop = useProject((s) => s.setTop);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const [undo, setUndo] = useState<PatternReturn | null>(null);
  const [full, setFull] = useState(false);

  const generate = async (prompt: string, steps: number) => {
    setBusy(true);
    setError(null);
    // The extra rows as they are now, so rows added while it thinks are left alone.
    const rows = extraRows();
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, length: steps, extra: rows.map(({ name, pitched }) => ({ name, pitched })) }),
      });
      // A static host such as GitHub Pages has no generator and refuses the POST without JSON.
      // Any other page without JSON is a proxy error, usually from a model that took too long.
      const data = await response.json().catch(() => ({
        error: response.status === 404 || response.status === 405 ? 'Generating is not available on this site.' : 'The generator did not answer in time. Try again.',
      }));
      if (!response.ok) throw new Error(data.error);
      const result = readGenerated(data, steps, rows);
      if (!result) throw new Error('The model returned an empty pattern. Try again.');
      const s = useProject.getState();
      // Never over a loop: into this slot only when it has no steps, else the next empty one.
      const slot = s.freeSlot();
      if (slot === null) {
        setFull(true);
        throw new Error('Every pattern slot has steps. Erase one in Banks first.');
      }
      setFull(false);
      const before = s.patterns[s.current] ?? emptyPattern();
      const patterns = [...s.patterns];
      // Chops, FM-1 and the extra rows belong to their own parts, so they come along as they are.
      const extraAt = new Map(rows.map((r, i) => [r.lane, result.extra[i]]));
      patterns[slot] = { ...before, length: steps, lanes: before.lanes.map((l, i) => (i < DEVICE_TRACKS ? result.lanes[i] : extraAt.get(i) ?? l)) };
      setUndo({ ...beforeWrite(), to: slot });
      setTop({ patterns, bpm: result.bpm, swing: result.swing, grooveId: null, page: 0 });
      if (slot !== s.current) s.selectPattern(slot);
      useLive.getState().set({ selectedStep: null });
      setMade(`${result.name}, ${result.bpm} BPM${slot !== s.current ? `, in ${patternName(slot)}. Your loop is still in ${patternName(s.current)}` : ''}`);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Generation failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const restore = () => {
    if (!undo) return;
    goBack(undo);
    setUndo(null);
    setMade(null);
  };

  return { generate, busy, error, made, canUndo: !!undo, undoLabel: undo && undo.to !== undo.from ? `Back to ${patternName(undo.from)}` : 'Undo', full, restore };
}

export function LlmPart() {
  const id = useNodeId();
  const wired = useProject((s) => s.edges.some((e) => e.source === id && baseType(e.target) === 'sequencer'));
  const [prompt, setPrompt] = useState('');
  const [length, setLength] = useState<Length>('32');
  const { generate, busy, error, made, canUndo, undoLabel, restore } = useGenerator();

  return (
    <Part type="llm" width={340} status={busy ? 'Generating' : wired ? 'Ready' : 'Not connected'} ports={[{ id: 'midi-out', side: 'right', label: 'Notes', top: 58 }]}>
      <textarea
        value={prompt}
        aria-label="Describe the pattern"
        placeholder="Hip hop house line"
        rows={3}
        maxLength={500}
        onChange={(e) => setPrompt(e.target.value)}
        className="nowheel nopan block w-full resize-none rounded-[2px] border border-ink bg-paper p-2 text-xs placeholder:text-muted"
      />
      <div className="mt-2 flex items-center gap-2">
        <Segmented
          ariaLabel="Pattern length"
          value={length}
          onChange={setLength}
          options={[{ value: '16', label: '16' }, { value: '32', label: '32' }, { value: '64', label: '64' }]}
        />
        <span className="text-xs text-muted">steps</span>
        <Button className="ml-auto" variant="solid" disabled={!wired || busy || !prompt.trim()} onClick={() => void generate(prompt, Number(length))}>
          <Sparkles className="size-3.5" /> {busy ? 'Generating' : 'Generate'}
        </Button>
      </div>
      {!wired && <p className="mt-2 text-xs text-muted">Connect Notes to the Sequencer to generate.</p>}
      {error && <p className="mt-2 text-xs text-live-dark">{error}</p>}
      {made && !error && (
        <div className="mt-2 flex items-center gap-2">
          <p className="min-w-0 truncate text-xs text-muted" title={made}>{made}</p>
          {canUndo && <Button size="sm" className="ml-auto" onClick={restore}>{undoLabel}</Button>}
        </div>
      )}
    </Part>
  );
}

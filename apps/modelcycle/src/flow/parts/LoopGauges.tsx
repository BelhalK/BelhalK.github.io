import { clsx } from 'clsx';
import { gaugeValues, type Health, type Metrics } from '@/lib/loopMetrics';
import { useLoopMetrics } from '@/engine/loopMetrics';
import { GAUGES_HEIGHT } from '../defaults';

export type GaugeId = 'key' | 'clash' | 'groove' | 'melody';

export const HEALTH_COLOR: Record<Health, string> = {
  good: '#0f8f6b',
  warn: 'var(--color-warn)',
  bad: 'var(--color-live-dark)',
  none: 'var(--color-line)',
};

const pct = (v: number | null) => (v === null ? '--' : `${v}%`);

function Delta({ now, before, lowerIsBetter }: { now: number | null; before: number | null; lowerIsBetter?: boolean }) {
  if (now === null || before === null || now === before) return null;
  const better = lowerIsBetter ? now < before : now > before;
  return (
    <span className="mono text-[11px]" style={{ color: better ? HEALTH_COLOR.good : HEALTH_COLOR.bad }}>
      {' '}{lowerIsBetter ? before : `${before}%`} → {lowerIsBetter ? now : `${now}%`} {better ? '▲' : '▼'}
    </span>
  );
}

function rows(m: Metrics) {
  const g = gaugeValues(m);
  return [
    { id: 'key' as const, label: 'Key fit', value: m.key.fit === null ? '--' : `${pct(g.key)}`, sub: m.key.tonic === null ? '' : m.key.name, fill: m.key.fit ?? 0, health: m.key.health, hint: m.key.hint },
    { id: 'clash' as const, label: 'Clashes', value: m.clash.health === 'none' ? '--' : String(m.clash.count), sub: '', fill: m.clash.health === 'none' ? 0 : Math.max(0.08, 1 - m.clash.count / 6), health: m.clash.health, hint: m.clash.hint },
    { id: 'groove' as const, label: 'Groove', value: m.groove.score === null ? '--' : `${m.groove.label} ${pct(g.groove)}`, sub: m.groove.score === null ? '' : `synco ${m.groove.synco.toFixed(2)}`, fill: m.groove.score ?? 0, health: m.groove.health, hint: m.groove.hint },
    { id: 'melody' as const, label: 'Melody', value: pct(g.melody), sub: m.melody.score === null ? '' : `range ${m.melody.range} st`, fill: m.melody.score ?? 0, health: m.melody.health, hint: m.melody.hint },
  ];
}

/**
 * Four small gauges above the grid that say whether the loop is going well. Tapping one marks
 * the steps behind it; tapping it again clears the marks.
 */
export function LoopGauges({ focus, onFocus }: { focus: GaugeId | null; onFocus: (id: GaugeId | null) => void }) {
  const metrics = useLoopMetrics((s) => s.metrics);
  const base = useLoopMetrics((s) => s.base);
  const liveActive = useLoopMetrics((s) => s.liveActive);
  const note = useLoopMetrics((s) => s.note);
  const edit = useLoopMetrics((s) => s.edit);
  const now = gaugeValues(metrics);
  // Live FM-1 notes compare against the loop without them; a step edit, against the loop before it.
  const before = liveActive ? gaugeValues(base) : edit?.before ?? null;

  return (
    <div className="mb-2.5 grid grid-cols-[repeat(4,1fr)_128px] gap-1.5" style={{ height: GAUGES_HEIGHT - 10 }}>
      {rows(metrics).map((r) => (
        <button
          key={r.id}
          type="button"
          aria-pressed={focus === r.id}
          onClick={() => onFocus(focus === r.id ? null : r.id)}
          title={`${r.label}: ${r.hint}. Tap to mark the steps behind it`}
          className={clsx(
            'flex min-w-0 cursor-pointer flex-col gap-1 rounded-[2px] border px-2 py-1.5 text-left',
            focus === r.id ? 'border-ink bg-wash' : 'border-line hover:border-ink',
          )}
        >
          <span className="flex items-baseline gap-1.5 text-[11px] text-muted">
            <span className="size-2 shrink-0 self-center" style={{ background: HEALTH_COLOR[r.health] }} />
            {r.label}
            {before && <Delta now={now[r.id]} before={before[r.id]} lowerIsBetter={r.id === 'clash'} />}
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="mono text-[15px] leading-none">{r.value}</span>
            <span className="truncate text-[11px] text-muted">{r.sub}</span>
          </span>
          <span className="h-1 w-full bg-grid">
            <span className="block h-full" style={{ width: `${Math.round(r.fill * 100)}%`, background: HEALTH_COLOR[r.health] }} />
          </span>
          <span className="truncate text-[11px]">{r.hint}</span>
        </button>
      ))}
      <div className="flex min-w-0 flex-col justify-between rounded-[2px] border border-line px-2 py-1.5" aria-live="polite">
        <span className="text-[11px] text-muted">Live FM-1</span>
        {note ? (
          <>
            <span className="mono text-[18px] leading-none" style={{ color: HEALTH_COLOR[note.health] }}>{note.name}</span>
            <span className="mono truncate text-[11px]">
              {note.timingMs === null ? 'not playing' : `${note.timingMs > 0 ? '+' : ''}${Math.round(note.timingMs)} ms`}
            </span>
            <span className="truncate text-[11px] text-live-dark">{note.clash ?? ''}</span>
          </>
        ) : (
          <span className="text-[11px] text-muted">Play the FM-1 over the loop</span>
        )}
      </div>
    </div>
  );
}

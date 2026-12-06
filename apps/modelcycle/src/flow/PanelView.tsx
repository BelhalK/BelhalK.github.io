import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Settings2 } from 'lucide-react';
import { useProject } from '@/store/project';
import { baseType, type PartType } from './defaults';
import { type CardId, partOf, useLayout } from './panel/layout';
import { PanelEditor } from './panel/PanelEditor';
import { CyclesTile, GrooveTile, MonitorTile, PatternsTile, ReferenceTile } from './panel/PartTiles';
import { BankTile, Fm1Tile, MixTile, TempoTile } from './panel/StudioTiles';
import { Card, ChopperTile, LlmTile, PadTile, PresetTile, RecorderTile, SequencerTile, SpectrogramTile, SpectrumTile } from './panel/Tiles';

/**
 * Three cards at a time on the top bar's black, sized for a 1920 x 720 touch strip: as wide as
 * three fit across, and as tall as the strip allows, so no black is left above and below.
 * Each card does one job with large targets. The canvas is not mounted meanwhile; its parts
 * and cables stay in the project, so notes and audio route exactly as they do there.
 * Which card is on which page is set in the editor behind the gear (see panel/layout.ts).
 */

const GAP = 24;
const NAV = 48;
/** Never so wide that three and the page buttons stop fitting across, nor wider than the strip is tall. */
const WIDTH = `min(100cqh, calc((100cqw - ${3 * GAP + NAV}px) / 3))`;
/** The strip's full height, up to a third taller than wide, so a tall window doesn't stretch them into columns. */
const HEIGHT = `min(100cqh, calc(${WIDTH} * 4 / 3))`;

function Square({ children }: { children: ReactNode }) {
  return <Card className="shrink-0 shadow-[0_14px_44px_rgb(0_0_0/0.55)]" style={{ width: WIDTH, height: HEIGHT }}>{children}</Card>;
}

export function PanelView() {
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const pages = useLayout((s) => s.pages);
  const nodes = useProject((s) => s.nodes);
  const addPart = useProject((s) => s.addPart);
  const here = Math.min(page, pages.length - 1);
  const cards = pages[here].filter((c): c is CardId => !!c);
  const key = cards.join(',');
  const parts = useMemo(() => (key ? key.split(',') : []).flatMap((c) => partOf(c as CardId) ?? []), [key]);

  // The tiles need their parts on the canvas, with the usual cables, for sound to reach them.
  useEffect(() => {
    const have = useProject.getState().nodes;
    for (const type of parts) if (!have.some((n) => baseType(n.id) === type)) addPart(type, { x: 0, y: 0 });
  }, [parts, addPart]);

  const idOf = (type: PartType) => nodes.find((n) => n.id === type)?.id ?? nodes.find((n) => baseType(n.id) === type)?.id;
  const spectrogram = idOf('spectrogram');
  const spectrum = idOf('spectrum');

  const tile = (card: CardId) => {
    switch (card) {
      case 'pad': return <PadTile />;
      case 'sequencer': return <SequencerTile />;
      case 'spectrogram': return spectrogram && <SpectrogramTile id={spectrogram} />;
      case 'llm': return <LlmTile />;
      case 'recorder': return <RecorderTile />;
      case 'chopper': return <ChopperTile />;
      case 'preset': return <PresetTile />;
      case 'spectrum': return spectrum && <SpectrumTile id={spectrum} />;
      case 'bank': return <BankTile />;
      case 'mix': return <MixTile />;
      case 'fm1': return <Fm1Tile />;
      case 'tempo': return <TempoTile />;
      case 'cycles': return <CyclesTile />;
      case 'groove': return <GrooveTile />;
      case 'patterns': return <PatternsTile />;
      case 'reference': return <ReferenceTile />;
      case 'monitor': return <MonitorTile />;
    }
  };

  if (editing) return <PanelEditor onDone={() => setEditing(false)} />;

  return (
    <div className="h-full bg-night p-4">
      <div className="flex size-full items-center justify-center" style={{ containerType: 'size', gap: GAP }}>
        {cards.map((card) => <Square key={card}>{tile(card)}</Square>)}
        {!cards.length && <p className="on-ink grow text-center text-[17px] text-paper/60">No cards on this page. Tap the gear to add some.</p>}
        <nav aria-label="Panel pages" className="on-ink flex shrink-0 flex-col gap-2" style={{ width: NAV, height: HEIGHT }}>
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPage(i)}
              aria-label={`Page ${i + 1}`}
              aria-current={i === here}
              className={clsx(
                'mono flex-1 cursor-pointer rounded-part border text-[17px]',
                i === here ? 'border-paper bg-paper text-ink' : 'border-paper/40 text-paper active:bg-paper/15',
              )}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Arrange the cards and pages"
            title="Arrange the cards and pages"
            className="flex h-12 shrink-0 cursor-pointer items-center justify-center rounded-part border border-paper/40 text-paper active:bg-paper/15"
          >
            <Settings2 className="size-5" />
          </button>
        </nav>
      </div>
    </div>
  );
}

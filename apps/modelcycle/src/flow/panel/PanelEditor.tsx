import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { ChevronDown, ChevronUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { CARD_IDS, CARDS, type CardId, GROUPS, useLayout } from './layout';

/*
 * Arranging the Panel: one row per page, three slots each, and on the right every card there is.
 * Drag a card from the list onto a slot to add it there; the same card can go on several pages.
 * Drag a placed card to another slot to move it (it swaps with the card there), or back onto the
 * list to take it off that page. Tapping a card and then where it goes does the same.
 */

type Target = { slot: [number, number] } | 'tray';
/** A card being handled, and the slot it came from; none when it comes from the list. */
type Held = { card: CardId; from?: [number, number] };
const DRAG_START = 8;
const same = (a: Held | null, b: Held) => !!a && a.card === b.card && a.from?.[0] === b.from?.[0] && a.from?.[1] === b.from?.[1];

export function PanelEditor({ onDone }: { onDone: () => void }) {
  const { pages, place, remove, addPage, removePage, movePage, reset } = useLayout();
  const [picked, setPicked] = useState<Held | null>(null);
  const [drag, setDrag] = useState<(Held & { x: number; y: number }) | null>(null);
  const press = useRef<(Held & { x: number; y: number; moved: boolean }) | null>(null);

  // Escape closes the editor first, before it would leave the Panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      onDone();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onDone]);

  /** The pages each card is on, numbered from one. */
  const onPages = (card: CardId) => pages.flatMap((page, p) => (page.includes(card) ? [p + 1] : []));

  const drop = (held: Held, target: Target) => {
    if (target === 'tray') {
      if (held.from) remove(held.from[0], held.from[1]);
    } else place(held.card, target.slot[0], target.slot[1], held.from);
    setPicked(null);
  };

  const targetAt = (x: number, y: number): Target | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]');
    if (!el) return null;
    const at = el.dataset.drop!;
    if (at === 'tray') return 'tray';
    const [p, i] = at.split(':').map(Number);
    return { slot: [p, i] };
  };

  const chip = (held: Held) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      press.current = { ...held, x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (!p) return;
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_START) return;
      p.moved = true;
      setDrag({ ...held, x: e.clientX, y: e.clientY });
    },
    onPointerUp: (e: React.PointerEvent) => {
      const p = press.current;
      press.current = null;
      setDrag(null);
      if (!p) return;
      if (p.moved) {
        const target = targetAt(e.clientX, e.clientY);
        if (target) drop(held, target);
        return;
      }
      // A tap: pick this card, or, with another card picked, put that one here.
      if (picked && !same(picked, held)) {
        const at = targetAt(e.clientX, e.clientY);
        // A tap on another card in the list just picks that one instead.
        if (at && !(at === 'tray' && !picked.from)) return drop(picked, at);
      }
      setPicked(same(picked, held) ? null : held);
    },
    onPointerCancel: () => {
      press.current = null;
      setDrag(null);
    },
  });

  /** A plain function, not a component, so a re-render mid-drag keeps the same element and its pointer capture. */
  const renderChip = (held: Held, pageNumbers?: number[]) => (
    <div
      {...chip(held)}
      role="button"
      tabIndex={0}
      aria-pressed={same(picked, held)}
      aria-label={pageNumbers ? `${CARDS[held.card].name}${pageNumbers.length ? `, on page ${pageNumbers.join(', ')}` : ', on no page'}` : undefined}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setPicked(same(picked, held) ? null : held)}
      className={clsx(
        'flex size-full cursor-grab touch-none items-center justify-center gap-2 rounded-part border px-3 text-center text-[17px] font-semibold select-none',
        same(picked, held) ? 'border-live bg-live text-paper' : 'border-ink bg-paper text-ink',
        same(drag, held) && 'opacity-30',
      )}
    >
      <span className="min-w-0 flex-1 truncate">{CARDS[held.card].name}</span>
      {pageNumbers && pageNumbers.length > 0 && (
        <span className="flex shrink-0 gap-1" aria-hidden>
          {pageNumbers.map((n) => (
            <span key={n} className="mono grid size-6 place-items-center rounded-[2px] border border-current text-[13px] font-normal">{n}</span>
          ))}
        </span>
      )}
    </div>
  );

  /** An empty slot or the list takes the picked card on a tap. */
  const tapTarget = (target: Target) => () => picked && drop(picked, target);

  const ICON = 'flex size-11 cursor-pointer items-center justify-center rounded-part border border-paper/40 text-paper active:bg-paper/15 disabled:cursor-not-allowed disabled:opacity-30';

  return (
    <div className="on-ink flex h-full gap-6 bg-night p-4 text-paper">
      <div className="flex min-w-0 flex-[3] flex-col gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[20px] font-semibold">Arrange the panel</h2>
          <p className="text-[15px] text-paper/60">Drag a card from the list to a slot, or tap a card, then tap where it goes. Drag one back to the list to take it off.</p>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
          {pages.map((page, p) => (
            <div key={p} className="flex shrink-0 items-center gap-2">
              <span className="mono w-8 shrink-0 text-center text-[17px]">{p + 1}</span>
              {page.map((card, i) => (
                <div
                  key={i}
                  data-drop={`${p}:${i}`}
                  onClick={card ? undefined : tapTarget({ slot: [p, i] })}
                  className={clsx(
                    'h-20 min-w-0 flex-1 rounded-part',
                    !card && 'border border-dashed border-paper/35',
                    !card && picked && 'cursor-pointer border-paper/80 bg-paper/10',
                  )}
                >
                  {card && renderChip({ card, from: [p, i] })}
                </div>
              ))}
              <button type="button" className={ICON} aria-label={`Move page ${p + 1} up`} disabled={p === 0} onClick={() => movePage(p, -1)}><ChevronUp className="size-5" /></button>
              <button type="button" className={ICON} aria-label={`Move page ${p + 1} down`} disabled={p === pages.length - 1} onClick={() => movePage(p, 1)}><ChevronDown className="size-5" /></button>
              <button type="button" className={ICON} aria-label={`Remove page ${p + 1}`} disabled={pages.length === 1} onClick={() => removePage(p)}><Trash2 className="size-5" /></button>
            </div>
          ))}
          <button type="button" onClick={addPage} className="ml-10 flex h-14 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-part border border-dashed border-paper/40 text-[16px] active:bg-paper/15">
            <Plus className="size-5" /> Add a page
          </button>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex gap-2">
          <button type="button" onClick={reset} className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-part border border-paper/40 text-[16px] active:bg-paper/15">
            <RotateCcw className="size-4" /> Default
          </button>
          <button type="button" onClick={onDone} className="h-11 flex-1 cursor-pointer rounded-part border border-paper bg-paper text-[16px] font-semibold text-ink">
            Done
          </button>
        </div>
        <div
          data-drop="tray"
          onClick={(e) => e.target === e.currentTarget && tapTarget('tray')()}
          className={clsx('flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-part border border-dashed p-2', picked?.from || drag?.from ? 'border-paper/80 bg-paper/10' : 'border-paper/35')}
        >
          <p className="pointer-events-none text-[14px] text-paper/60">
            All {CARD_IDS.length} cards. {picked?.from || drag?.from ? 'Drop here to take it off the page.' : 'Numbers show the pages a card is on.'}
          </p>
          {GROUPS.map((group) => (
            <div key={group} className="contents">
              <p className="pointer-events-none mt-1 text-[13px] font-semibold tracking-wide text-paper/50 uppercase">{group}</p>
              {CARD_IDS.filter((id) => CARDS[id].group === group).map((card) => (
                <div key={card} className="h-14 shrink-0">{renderChip({ card }, onPages(card))}</div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {drag && (
        <div
          className="pointer-events-none fixed z-50 flex h-16 w-56 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-part border border-ink bg-paper text-[17px] font-semibold text-ink shadow-[0_14px_44px_rgb(0_0_0/0.55)]"
          style={{ left: drag.x, top: drag.y }}
        >
          {CARDS[drag.card].name}
        </div>
      )}
    </div>
  );
}

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PartType } from '../defaults';

/*
 * Which card sits on which Panel page. Each page has three slots and an empty slot is null.
 * A card can sit on several pages at once, but only once per page. Kept in this browser only.
 */

/** Every card there is, in the order the editor lists them. Each canvas part has at least one. */
export const CARDS = {
  sequencer: { name: 'Sequencer', group: 'Produce', part: 'sequencer' },
  pad: { name: 'Shape and color', group: 'Produce', part: 'sounds' },
  llm: { name: 'Generate', group: 'Produce', part: 'llm' },
  groove: { name: 'Groove', group: 'Produce', part: 'groove' },
  patterns: { name: 'Banks', group: 'Produce', part: 'banks' },
  tempo: { name: 'Tempo', group: 'Produce' },
  bank: { name: 'Projects', group: 'Produce' },
  cycles: { name: 'Model:Cycles', group: 'Sources', part: 'cycles' },
  fm1: { name: 'FM-1', group: 'Sources', part: 'fm1' },
  recorder: { name: 'Recorder', group: 'Sources', part: 'recorder' },
  chopper: { name: 'Chopper', group: 'Sources', part: 'chopper' },
  preset: { name: 'Preset match', group: 'Sources', part: 'preset' },
  mix: { name: 'Mix', group: 'Mix' },
  monitor: { name: 'Monitor', group: 'Mix', part: 'monitor' },
  spectrogram: { name: 'Spectrogram', group: 'Mix', part: 'spectrogram' },
  spectrum: { name: 'Spectrum', group: 'Mix', part: 'spectrum' },
  reference: { name: 'Reference', group: 'Mix', part: 'reference' },
} satisfies Record<string, { name: string; group: 'Produce' | 'Sources' | 'Mix'; part?: PartType }>;

export type CardId = keyof typeof CARDS;
export type Slot = CardId | null;
export const SLOTS = 3;
export const CARD_IDS = Object.keys(CARDS) as CardId[];
export const partOf = (id: CardId): PartType | undefined => (CARDS[id] as { part?: PartType }).part;

export const DEFAULT_PAGES: Slot[][] = [
  ['pad', 'sequencer', 'spectrogram'],
  ['llm', 'recorder', 'chopper'],
  ['preset', 'spectrum', 'bank'],
  ['mix', 'fm1', 'tempo'],
  ['cycles', 'groove', 'patterns'],
  ['monitor', 'reference', null],
];

export const GROUPS = ['Produce', 'Sources', 'Mix'] as const;

/** Drops unknown cards and repeats within a page, and pads every page to three slots, so an old or edited save still loads. */
function clean(pages: unknown): Slot[][] {
  if (!Array.isArray(pages) || !pages.length) return DEFAULT_PAGES;
  return pages.map((page) => {
    const seen = new Set<string>();
    return Array.from({ length: SLOTS }, (_, i) => {
      const id = Array.isArray(page) ? page[i] : null;
      if (typeof id !== 'string' || !(id in CARDS) || seen.has(id)) return null;
      seen.add(id);
      return id as CardId;
    });
  });
}

/** Empties any other slot on the page holding the same card as `keep`. */
const unique = (page: Slot[], keep: number) => page.map((c, i) => (i !== keep && c && c === page[keep] ? null : c));

type Layout = {
  pages: Slot[][];
  /**
   * Puts a card in a slot. From the list (no `from`) it is a copy and whatever was there is taken off.
   * From another slot it is a move, and the card that was there swaps into the old slot.
   */
  place: (card: CardId, page: number, slot: number, from?: [number, number]) => void;
  /** Takes a card off a page. It stays in the list, and on any other page it is on. */
  remove: (page: number, slot: number) => void;
  addPage: () => void;
  removePage: (page: number) => void;
  movePage: (page: number, by: -1 | 1) => void;
  reset: () => void;
};

export const useLayout = create<Layout>()(
  persist(
    (set) => ({
      pages: DEFAULT_PAGES,
      place: (card, page, slot, from) =>
        set((s) => {
          if (from && from[0] === page && from[1] === slot) return s;
          const pages = s.pages.map((p) => [...p]);
          const there = pages[page][slot];
          if (from) pages[from[0]][from[1]] = there;
          pages[page][slot] = card;
          // A card lands only once per page: a copy already there gives way.
          pages[page] = unique(pages[page], slot);
          if (from && from[0] !== page) pages[from[0]] = unique(pages[from[0]], from[1]);
          return { pages };
        }),
      remove: (page, slot) =>
        set((s) => {
          const pages = s.pages.map((p) => [...p]);
          pages[page][slot] = null;
          return { pages };
        }),
      addPage: () => set((s) => ({ pages: [...s.pages, Array<Slot>(SLOTS).fill(null)] })),
      removePage: (page) => set((s) => (s.pages.length > 1 ? { pages: s.pages.filter((_, i) => i !== page) } : s)),
      movePage: (page, by) =>
        set((s) => {
          const to = page + by;
          if (to < 0 || to >= s.pages.length) return s;
          const pages = [...s.pages];
          [pages[page], pages[to]] = [pages[to], pages[page]];
          return { pages };
        }),
      reset: () => set({ pages: DEFAULT_PAGES }),
    }),
    {
      name: 'modelcycle-panel-layout',
      version: 1,
      partialize: (s) => ({ pages: s.pages }),
      merge: (saved, current) => ({ ...current, pages: clean((saved as { pages?: unknown } | undefined)?.pages) }),
    },
  ),
);

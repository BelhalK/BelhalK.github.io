// Sounds that can be loaded onto a new Sequencer row. All are fetched on demand from two
// public GitHub Pages sites that allow cross-origin loads:
// drum kits from the Tone.js audio repository (github.com/Tonejs/audio), and one note
// per instrument from tonejs-instruments by Nicholaus Brosowsky (CC-BY 3.0).

export type CatalogSound = { id: string; name: string; url: string };
export type CatalogBank = { id: string; name: string; sounds: CatalogSound[] };

const DRUM_KITS: [string, string][] = [
  ['acoustic-kit', 'Acoustic'],
  ['Techno', 'Techno'],
  ['CR78', 'CR-78'],
  ['KPR77', 'KPR-77'],
  ['LINN', 'LinnDrum'],
  ['R8', 'R-8'],
  ['4OP-FM', '4-op FM'],
  ['Kit3', 'Kit 3'],
  ['Kit8', 'Electro'],
  ['Stark', 'Stark'],
  ['Bongos', 'Bongos'],
  ['breakbeat8', 'Breakbeat 8'],
  ['breakbeat9', 'Breakbeat 9'],
  ['breakbeat13', 'Breakbeat 13'],
  ['TheCheebacabra1', 'Cheebacabra 1'],
  ['TheCheebacabra2', 'Cheebacabra 2'],
];

const DRUM_FILES: [string, string][] = [
  ['kick', 'Kick'],
  ['snare', 'Snare'],
  ['hihat', 'Hat'],
  ['tom1', 'Tom 1'],
  ['tom2', 'Tom 2'],
  ['tom3', 'Tom 3'],
];

// File names use sharps as "s" (Cs2 is C#2), in scientific pitch, where C4 is MIDI note 60.
const INSTRUMENTS: [string, string, string[]][] = [
  ['piano', 'Piano', ['C2', 'C3', 'C4', 'C5']],
  ['organ', 'Organ', ['C2', 'C3', 'C4']],
  ['harmonium', 'Harmonium', ['C3', 'C4']],
  ['bass-electric', 'Electric bass', ['Cs1', 'Cs2', 'Cs3']],
  ['contrabass', 'Double bass', ['C2']],
  ['guitar-acoustic', 'Acoustic guitar', ['C3', 'C4']],
  ['guitar-electric', 'Electric guitar', ['C3', 'C4']],
  ['guitar-nylon', 'Nylon guitar', ['Cs3', 'Cs4']],
  ['harp', 'Harp', ['C3', 'C5']],
  ['xylophone', 'Xylophone', ['C5', 'C6']],
  ['cello', 'Cello', ['C2', 'C3']],
  ['violin', 'Violin', ['C4', 'C5']],
  ['flute', 'Flute', ['C4', 'C5']],
  ['clarinet', 'Clarinet', ['D3', 'D4']],
  ['saxophone', 'Saxophone', ['C4', 'C5']],
  ['bassoon', 'Bassoon', ['C3', 'C4']],
  ['trumpet', 'Trumpet', ['C4']],
  ['trombone', 'Trombone', ['C3', 'C4']],
  ['french-horn', 'French horn', ['C2', 'C4']],
  ['tuba', 'Tuba', ['As1', 'As2']],
];

const noteLabel = (file: string) => file.replace('s', '#');

export const CATALOG: CatalogBank[] = [
  ...DRUM_KITS.map(([dir, name]) => ({
    id: `drums/${dir}`,
    name: `${name} drums`,
    sounds: DRUM_FILES.map(([file, label]) => ({
      id: `drums/${dir}/${file}`,
      name: `${name} ${label.toLowerCase()}`,
      url: `https://tonejs.github.io/audio/drum-samples/${dir}/${file}.mp3`,
    })),
  })),
  {
    id: 'instruments',
    name: 'Instruments',
    sounds: INSTRUMENTS.flatMap(([dir, name, notes]) => notes.map((note) => ({
      id: `instruments/${dir}/${note}`,
      name: `${name} ${noteLabel(note)}`,
      url: `https://nbrosowsky.github.io/tonejs-instruments/samples/${dir}/${note}.mp3`,
    }))),
  },
];

const BY_ID = new Map(CATALOG.flatMap((bank, b) => bank.sounds.map((sound, s) => [sound.id, { sound, bank: b, index: s }] as const)));

/** A catalog sound by id, with where it sits: its bank's index and its own index in that bank. */
export const findSound = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined);

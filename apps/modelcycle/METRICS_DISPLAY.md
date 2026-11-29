# Loop metrics + T-Display-S3 desk display

Planned 2026-11-28; first version built the same day (not yet deployed: building modelcycle rewrites
`dist/`, which deploys belhal.com/modelcycle at once, so build only when asked).

## Where it lives
- `src/lib/loopMetrics.ts`: the four metrics and live-note feedback, pure functions (tests in `loopMetrics.test.ts`).
  Not `analysis.ts`, which already holds the audio analysis.
- `src/engine/loopMetrics.ts`: works them out on every change (rAF-coalesced), fades live notes after two loops,
  posts a frame on the `modelcycle-display` BroadcastChannel.
- `src/flow/parts/LoopGauges.tsx`: four gauges + a Live FM-1 box above the Sequencer grid; tapping one outlines its steps.
  The Sequencer is taller by `GAUGES_HEIGHT`, so store version 9 moves the parts below it down once.
- FM-1 note-off (0x80 / 0x90 vel 0) in `engine/midi.ts`; `transport.recordLiveNote` places each key on its step with ms timing.
- `display.html` (`src/display/`): the "Display" button next to Panel/Canvas opens it. Left, in cards: connection ("Set up Bluetooth"
  opens Chrome's device chooser, with "Show all devices" and USB cable as fallbacks; no Wi-Fi), orientation (landscape /
  portrait, turn 180°), which screens and in what order, colours, brightness, cycling, pop-up, dim.
  Right: a simulator drawn by `render.ts` from the decoded bytes, so it shows exactly what the board can.
  Portrait (170 x 320) has its own layout per screen (`*Portrait` in `render.ts` and `screens.h`); the simulator stands up to match.
  With no studio tab open it plays a demo loop.
- `src/lib/displayProtocol.ts`: BLE UUIDs and the binary packets ('M' metrics ~100-320 bytes, 'C' config, 'P' show screen).
- `firmware/modelcycle_display/`: Arduino sketch (TFT_eSPI + NimBLE 2.x). `screens.h` mirrors `render.ts`. Not compiled yet.

## Not done / differs from the plan
- Chops slices have no pitch yet (no autocorrelation on slice creation): they count only for Groove.
- Match rows count as unpitched. The Chord machine counts as its root note only.
- `flow/panel/Keyboard.tsx` is a text keyboard, not a music one, so nothing from it reaches the live layer.

## When the board arrives
The firmware has to be flashed from the Mac (the board plugs into it), so the sketch must be on the Mac.
The setup page needs nothing local: it is served from belhal.com, and Chrome talks to the board directly.

1. **Copy the firmware to the Mac.** It is only on the VPS and not committed, so `git pull` will not get it:
   ```bash
   # on the Mac (or use your usual SSH alias for this box)
   scp -r <you>@cloud-laptop.taildcf87b.ts.net:/srv/projects/BelhalK.github.io/apps/modelcycle/firmware ~/modelcycle-firmware
   ```
   Alternative: commit it and `git pull` on the Mac. But pushing to `master` also redeploys belhalk.github.io.
2. **Arduino IDE 2** on the Mac, Boards Manager: **esp32 by Espressif**.
3. **Libraries:** TFT_eSPI (switch it to `Setup206_LilyGo_T_Display_S3.h`) and NimBLE-Arduino 2.x.
   Details in `firmware/README.md`.
4. Open `modelcycle_display/modelcycle_display.ino`. Board **ESP32S3 Dev Module**, USB CDC On Boot **Enabled**,
   PSRAM **OPI PSRAM**, Flash **16MB**. Plug in over USB-C and Upload. If it will not start: hold BOOT, tap RST, let go, upload again.
   The sketch has never been compiled, so expect small fixes for library versions on the first build.
5. Close the Arduino serial monitor, open **belhal.com/modelcycle/display.html** in Chrome, and connect:
   **USB cable** to test over the cable, or **Bluetooth LE** (`MC Display`) to go wireless.
   Once flashed, the board only needs power (battery or any USB charger) for Bluetooth.
6. Check the screens on the board against the simulator. Pick **Landscape** or **Portrait** on the page; if the picture is upside down, turn on **Turn 180°**.
   Portrait assumes TFT_eSPI rotation 0 puts USB-C at the bottom; if it is at the top, swap 0 and 2 in `applyOrientation()`.
7. Battery: the socket is JST 1.25 mm 2-pin; check polarity before connecting (see "Hardware" below).

The original plan follows.

## Goal
While building a Sequencer loop from Cycles sounds and FM-1 notes, show four metrics
that say whether it's going well: notes in key, no clashes, in rhythm, not too busy or repetitive.
They should also react live to FM-1 notes played over the running loop.
They appear in the app and on a small LILYGO T-Display-S3 on the desk.

## The four metrics
All of them come from the pattern alone (`Pattern.lanes[].{note, vel, micro, chance}`, `bpm`, `swing`),
so they are pure functions with no audio analysis. Planned home: `src/lib/analysis.ts`, run from `useMemo` on the current pattern.

### 1. Key fit: are the notes in the same key?
- Pitched notes only: the FM-1 lane, Tone/Chord tracks among T1–T6, and Match rows that hold pitched sounds.
  Kick, snare, metal and perc are left out.
- Build a 12-bin pitch-class histogram, weighted by vel × chance. Correlate it with the 24 Krumhansl major/minor key profiles.
  The best match is the key, and its correlation tells you how clear that key is.
- Show: `F minor · 88% in key`, plus a red dot on steps with out-of-key notes.
- Green ≥ 85%, amber 70–85%, red below that or when no key clearly wins.
  Outside notes mostly matter when they are on strong beats or repeat.

### 2. Clashes: do the notes sounding together fight?
- For each step, take every pitched note sounding at that moment. Each note is held until that lane's next note
  (or until its note-off, for live notes).
- Score each pair of notes by interval: minor 2nd or major 7th = 1.0, tritone = 0.6, major 2nd = 0.3, consonant = 0.
  Scale the score up a lot below MIDI note 48: two notes less than a 5th apart in the bass turn to mud.
- Show: `Clashes: 2`, a heat strip, and the worst step ("step 11: FM-1 E♭2 vs T5 E2").

### 3. Groove: is it in rhythm?
- Pulse clarity: how much velocity lands on beats (steps 0, 4, 8, 12) compared with everywhere else, mostly from the kick and snare.
- Syncopation: the Longuet-Higgins–Lee score. Aim for a middle band
  (near 0 is stiff, very high sounds like it's falling over).
- Lock: a bonus for FM-1 and Chops notes that land with the kick or fill its gaps, not just before or after it.
- Flag steps whose `micro` offset pushes against the swing amount instead of following it.
- Show: `Groove: tight · synco 0.35`.

### 4. Melody: can you follow the line? (replaced Space, 2026-11-29)
Space (voices per step, register spread, bar variation) barely moved for a single FM-1 line over drums,
and Key fit / Clashes could not see wild notes either: a few random notes always fit *some* key, and one
line alone never clashes. So Space was dropped for Melody, and Key fit can be graded against a key set by hand.
- The line: FM-1 steps plus live notes (a live note wins its step), or the busiest pitched lane when FM-1 is empty.
- Each move between consecutive notes (wrapping round the loop) costs: <= major 3rd 0, <= 5th 0.2, <= octave 0.55, more 1.
  Score = 1 - 0.9 x mean cost, minus up to 0.4 for a range over 19 semitones, minus 0.35 for one note repeated.
- Good >= 75%, warn >= 55%. Cells: notes reached by a leap past a fifth.
- Display: score, notes, range, leaps, smooth %, and the contour (amber after a leap past a fifth, red past an octave).
  Packet protocol 2: the 7-byte Space block became Melody (same offsets), plus one byte per step for the line at the end.

### Key set by hand
The Sequencer's "Key: auto" menu stores `songKey` in the project. When set, Key fit grades the pitched notes
against it instead of the best-matching key, and live notes are coloured against it.

### UI in the app
A row of four small gauges above the Sequencer grid, each with a one-line hint.
Tapping a gauge highlights the steps behind it.

### Limits
- Chops slices have no known pitch. Find each slice's pitch once, when it's created (autocorrelation), and save it with the slice.
  Until then, slices only count towards Groove.
- Cycles Tone/Chord pitch comes from both the step note and the track's `pitch` CC. Use both.

## Live layer: FM-1 notes played over the loop
- The app already hears these notes: `engine/midi.ts` `receiveFm` → `onFmNote`, and the Sequencer's `incoming`
  list records the step where each one landed (used by Capture).
- Notes from roughly the last two times round the loop are mixed into the pattern, and the metrics are worked out again.
  Each gauge shows the change, e.g. `Key fit 88% → 74% ▼`. When you stop playing, the live notes fade out after a loop or two.
- Feedback for each note, shown for about a second:
  - the note name, coloured by key fit (green in key / amber outside note / red out of key on a strong beat)
  - any clash with what's playing at that step ("♭2 against T5")
  - timing compared with the grid and swing (`-18 ms`). Only possible live, because captured steps are snapped to the grid.
- Notes from the on-screen keyboard (`flow/panel/Keyboard.tsx`) go into the same live layer.
- **Gap:** `receiveFm` only handles note-on. Add note-off (0x80, or 0x90 with velocity 0) so held notes are tracked properly for clashes.
- Timing: the metrics take under 1 ms to work out, and the Bluetooth hop on macOS takes about 15–50 ms, so updates feel instant.

## Hardware: LILYGO T-Display-S3
- ESP32-S3, 1.9" ST7789, 320×170, two buttons (flip between the gauges / a detail page), USB-C, built-in LiPo charging.
- Non-touch version is enough. Loose (unsoldered) headers are fine: no soldering needed for this project.
- Battery: 3.7 V single-cell LiPo. The board's battery socket is a **JST 1.25 mm 2-pin** (check the listing and board).
  An EEMB 103454 2000 mAh with a **JST PH 2.0 mm** plug will NOT plug in directly: you need an adapter cable
  or a battery with a 1.25 mm plug. Always check polarity (red = + on the board's BAT marking) before connecting.
- Battery life: about 60–100 mA with Bluetooth plus the backlight → 2000 mAh lasts about 20 hours. Dim the backlight between updates to stretch it.
- A small 3D-printed case or stand.

## How the board gets the data
- **Bluetooth LE via Web Bluetooth from Chrome (chosen).** It works from the HTTPS belhal.com page and needs no server
  and no VPS changes. Press "Connect display" once per session.
  Web MIDI already requires Chrome, and Chrome also has Web Bluetooth (Safari has neither).
- Rejected: a Wi-Fi WebSocket to the board (Chrome blocks an HTTPS page from opening plain `ws://` to a device on the network;
  it only works if the app runs from localhost). A cloud MQTT relay (an outside service plus delay, and not via the VPS).
- Fallback while writing the firmware: USB with Web Serial.
- Data: a small packet sent on each change (four scores plus their states, key, worst step, last live note + timing). A few dozen bytes.

## Build order (when ready)
1. `src/lib/analysis.ts`: the four metrics plus the live layer (and note-off in `midi.ts`).
2. Gauges inside modelcycle above the Sequencer, to try before the hardware arrives.
3. "Connect display" Web Bluetooth link in the app, plus firmware
   (Arduino + LovyanGFX or TFT_eSPI + NimBLE; 2×2 or four-column layout, big numbers, green/amber/red bars, short hints).

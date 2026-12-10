# Model:Cycles Studio

A node workspace for producing with an Elektron Model:Cycles.

    npm install
    npm run dev

Open http://localhost:5173 in Chrome, connect the Cycles over USB, click **Connect Model:Cycles**, and allow MIDI and microphone access. Chrome is required for Web MIDI and device audio capture.

With no Cycles connected, tracks 1 to 6 play a laptop kit: samples downloaded from the Tone.js audio repository, plus a synth bass and chord. Choose the kit in the Model:Cycles part.

Everything else works without a device too: the Spectrogram, Spectrum and Monitor read whatever is playing, the FM-1 lane plays a simple FM voice from the app, and the Recorder opens this device's microphone by itself, on a laptop or a phone. Connecting a Cycles or FM-1 moves its lanes onto the hardware.

The LLM part writes a pattern from a prompt, on T1 to T6 and every extra row in use (it is told each extra row's sound, and whether it is pitched). Like the Groove part's Open as a pattern, it never writes over a pattern with steps: it uses the next empty slot and offers Back. It works using `GEMINI_API_KEY` from the git-ignored `.env` at the repo root. The key stays on the server and the browser only ever calls `/modelcycle/api/generate`. Under `npm run dev` that route is `gemini-plugin.ts`. On belhal.com it is `server/service.ts`, a systemd service on `127.0.0.1:8791` (`server/modelcycle-generate.service`) behind a Caddy route, limited to 50 generations a day because the page is public. That service uses the paid Gemini key shared with the home dashboard's voice chat (`/etc/hermes-brief-dashboard/gemini_key`, loaded as a systemd credential, not copied) and tries Gemini 3.1 Pro first, then 3.5 Flash and Flash-Lite. Never add `VITE_GEMINI_*` to `.env`: it would publish the key in the build.

Phones get the same canvas, with a compact top bar and a dock that always fits the screen. Pinch and drag move the canvas, even over a part.

Tests: `npm test`. Type-check and production build: `npm run build`.

**Sample to Preset** finds a Cycles sound close to a recorded hit. Record a sound, choose **Match on Cycles**, pick a track and choose **Find preset**. The app plays about 150 trials on that track, listening to each over USB, then leaves the closest one there to save from the Cycles' own preset menu. It replaces the track's sound, and needs the Cycles connected with MIDI and USB audio. **Add as new row** gives the result its own row under FM-1, up to four, which plays the recording from the laptop like Chops.

**Add row** under the Sequencer grid adds a row and opens the **Sound browser** on it. The list button on any row, T1 to T6 included, opens it on that row. Its catalog is fetched online: kick, snare, hat and toms from 16 drum kits in the Tone.js audio repository, and notes of 20 instruments from tonejs-instruments (samples CC-BY 3.0, by Nicholaus Brosowsky). Up and down change the sound, left and right the kit on the same slot (kick to the next kit's kick), and every pick plays and goes on the row at once. Extra rows share the four rows with Sample to Preset, play from the laptop, and follow each step's Note (60 is the sound's own pitch). On T1 to T6 the sound replaces the laptop kit's while no Cycles is connected; with one connected those tracks play on the device. The list is in `src/lib/catalog.ts`.

A **groove** plays the loop with its feel and never edits it: its swing, and its accents where its kick, snare, hat and perc land, on T1 to T4 and on drum rows from the catalog (a kick row follows the groove's kick). Hits off the groove's play at 70 percent. Click the groove again to turn it off; **Open as a pattern** puts its own steps in an empty slot. Each extra row has its own volume.

Drag the Sequencer's bottom-right corner to show 32, 48 or 64 steps side by side; the parts on its right move over with it.

**Export MP3**, next to it, plays the current pattern from step 1 the chosen number of times (once to 16) and records the app's main output, so a connected Cycles is in the file too. It runs in real time, lets the last hits ring for 2 seconds with a fade, then offers Download, and Share where the browser can share files. Stop cancels it. Encoding uses lamejs in the browser.

**Send to Cycles** in the Sequencer records the current pattern's T1 to T6 into the device: it sends the track sounds, plays a silent count-in in whole loops, then plays the pattern once while you hold the Cycles in live record. The app then stays silent while you play the result back, and compares the steps it hears with what it sent. The device's pattern length and tempo, arming record and saving the project all stay manual.

The Model:Cycles has no sample memory, so chopped and recorded audio plays from the laptop in time with it. CC numbers in `src/lib/cycles.ts` come from the community table at github.com/pencilresearch/midi.

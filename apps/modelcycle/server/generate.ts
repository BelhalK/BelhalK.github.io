import type { IncomingMessage, ServerResponse } from 'node:http';

// Runs on the server only, for the dev server plugin and the belhal.com service.
// The API key never leaves this side.
// Tried in order, each with its own time limit; together they stay inside Cloudflare's 100 s.
// 3.1 Pro writes the best grooves (about 14 s when tested on 2026-12-09) but needs the paid key;
// on the free .env key (npm run dev) it is refused at once and Flash answers instead.
const MODELS: [model: string, ms: number][] = [
  ['gemini-3.1-pro-preview', 40_000],
  ['gemini-3.5-flash', 25_000],
  ['gemini-3.5-flash-lite', 25_000],
];
const geminiUrl = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
const MAX_BODY = 4096;
const MAX_PROMPT = 500;

const INSTRUCTIONS = `You write drum machine patterns for a six-track groovebox with a sixteenth-note step sequencer.
Steps are numbered from 0. Four steps make a beat and sixteen make a bar.
The tracks are kick, snare (or clap), hat, perc, bass and chord.
Give only the steps that play. Leave a track empty when the style does not need it.
velocity is 1 to 127; vary it to make the groove feel played.
note is a MIDI note. Use it on bass (28 to 48) and chord (48 to 72, the chord root), in one key. Drums ignore it.
bpm is a fitting tempo. swing is 50 for straight, up to 75 for a heavy shuffle.
name is a short title for the pattern.
Some patterns also have extra tracks, named extra1 to extra4, each a sample described in the request.
Write every extra track too, as part of the same groove. On a pitched extra track, note 60 plays the
sample at its recorded pitch and each step away is a semitone; keep its notes in the pattern's key.
Drum extra tracks ignore note.`;

/** At most four extra rows, each a short name and whether it is played at different pitches. */
export const MAX_EXTRA = 4;
type Extra = { name: string; pitched: boolean };

const hits = (withNote: boolean) => ({
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      step: { type: 'INTEGER' },
      velocity: { type: 'INTEGER' },
      ...(withNote ? { note: { type: 'INTEGER' } } : {}),
    },
    required: withNote ? ['step', 'velocity', 'note'] : ['step', 'velocity'],
  },
});

const schema = (extra: Extra[]) => ({
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    bpm: { type: 'INTEGER' },
    swing: { type: 'INTEGER' },
    kick: hits(false),
    snare: hits(false),
    hat: hits(false),
    perc: hits(false),
    bass: hits(true),
    chord: hits(true),
    ...Object.fromEntries(extra.map((x, i) => [`extra${i + 1}`, hits(x.pitched)])),
  },
  required: ['name', 'bpm', 'swing', 'kick', 'snare', 'hat', 'perc', 'bass', 'chord', ...extra.map((_, i) => `extra${i + 1}`)],
});

const describeExtra = (extra: Extra[]) => extra.length
  ? `\nExtra tracks:\n${extra.map((x, i) => `extra${i + 1}: "${x.name}", ${x.pitched ? 'pitched' : 'drum'}`).join('\n')}`
  : '';

/** One Gemini attempt, for usage tracking: model, tokens (0 when it failed before answering), outcome. Never the prompt. */
export type Call = { model: string; input: number; cached: number; output: number; ok: boolean; error?: string };
export type Recorder = (call: Call) => void;

type Usage = { promptTokenCount?: number; cachedContentTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };

async function askModel(model: string, ms: number, key: string, prompt: string, length: number, extra: Extra[], record?: Recorder): Promise<unknown> {
  const call: Call = { model, input: 0, cached: 0, output: 0, ok: false };
  try {
    const pattern = await requestModel(model, ms, key, prompt, length, extra, call);
    call.ok = true;
    return pattern;
  } catch (err) {
    call.error = err instanceof Error ? err.message : 'failed';
    throw err;
  } finally {
    record?.(call);
  }
}

async function requestModel(model: string, ms: number, key: string, prompt: string, length: number, extra: Extra[], call: Call): Promise<unknown> {
  const response = await fetch(geminiUrl(model), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    signal: AbortSignal.timeout(ms),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
      contents: [{ role: 'user', parts: [{ text: `Style: ${prompt}\nPattern length: ${length} steps, so steps run from 0 to ${length - 1}.${describeExtra(extra)}` }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema(extra) },
    }),
  });
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
  const data = await response.json() as { candidates?: { content?: { parts?: { text?: unknown }[] } }[]; usageMetadata?: Usage };
  const u = data.usageMetadata ?? {};
  call.input = u.promptTokenCount ?? 0;
  call.cached = u.cachedContentTokenCount ?? 0;
  call.output = (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string') throw new Error('Gemini returned no pattern');
  return JSON.parse(text);
}

async function askGemini(key: string, prompt: string, length: number, extra: Extra[], record?: Recorder): Promise<unknown> {
  let last: unknown;
  for (const [model, ms] of MODELS) {
    try {
      return await askModel(model, ms, key, prompt, length, extra, record);
    } catch (err) {
      last = err;
    }
  }
  const timedOut = last instanceof DOMException && last.name === 'TimeoutError';
  throw new Error(timedOut ? 'The model took too long. Try again.' : `The model is unavailable right now (${last instanceof Error ? last.message : 'no answer'}). Try again in a minute.`);
}

export const reply = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
};

const readBody = async (req: IncomingMessage) => {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) throw new Error('Request too large');
  }
  return JSON.parse(body) as { prompt?: unknown; length?: unknown; extra?: unknown };
};

/** The extra rows as sent, names cut to one short line. Null when they are not a list of rows. */
function readExtra(raw: unknown): Extra[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_EXTRA) return null;
  const rows = raw.map((x) => ({
    name: typeof x?.name === 'string' ? x.name.replace(/[^\p{L}\p{N} #'.,()-]/gu, ' ').trim().slice(0, 40) : '',
    pitched: x?.pitched === true,
  }));
  return rows.every((x) => x.name) ? rows : null;
}

/** Answers one generate request. admit may refuse it, with a reason, once it is known to be valid. */
export async function handleGenerate(req: IncomingMessage, res: ServerResponse, key: string | undefined, admit?: () => string | null, record?: Recorder) {
  try {
    if (!key) return reply(res, 500, { error: 'GEMINI_API_KEY is missing from .env' });
    const { prompt, length, extra } = await readBody(req);
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT) return reply(res, 400, { error: `Enter a prompt of up to ${MAX_PROMPT} characters` });
    if (length !== 16 && length !== 32 && length !== 64) return reply(res, 400, { error: 'Length must be 16, 32 or 64' });
    const rows = readExtra(extra);
    if (!rows) return reply(res, 400, { error: `Up to ${MAX_EXTRA} extra rows, each with a name` });
    const refused = admit?.();
    if (refused) return reply(res, 429, { error: refused });
    reply(res, 200, await askGemini(key, prompt.trim(), length, rows, record));
  } catch (err) {
    // Not 502 or 504: Cloudflare swaps those for its own page, and the reason would be lost.
    reply(res, 500, { error: err instanceof Error ? err.message : 'Generation failed' });
  }
}

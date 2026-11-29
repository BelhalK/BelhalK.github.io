// The screens, line for line from src/display/render.ts (the simulator on the display page).
// Same coordinates, same four FreeSansBold sizes. Change one, change the other.
#pragma once
#include <TFT_eSPI.h>
#include "protocol.h"

static const int W = 320;
static const int H = 170;
// Portrait: the same panel stood up.
static const int PW = H;
static const int PH = W;

enum Font : uint8_t { F_S, F_M, F_L, F_XL, F_XXL };
enum Align : uint8_t { LEFT, CENTER, RIGHT };

struct Palette { uint16_t bg, ink, muted, line, good, warn, bad, live; };

static constexpr uint16_t rgb(uint8_t r, uint8_t g, uint8_t b) { return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3); }

// PALETTES in render.ts.
static const Palette NIGHT = { rgb(0x0e, 0x11, 0x16), rgb(0xee, 0xf0, 0xf2), rgb(0x8a, 0x91, 0x9b), rgb(0x2a, 0x2f, 0x37), rgb(0x2f, 0xbf, 0x71), rgb(0xf0, 0xa4, 0x00), rgb(0xff, 0x4a, 0x2b), rgb(0xe5, 0x39, 0x1b) };
static const Palette PAPER = { rgb(0xff, 0xff, 0xff), rgb(0x0e, 0x11, 0x16), rgb(0x56, 0x5c, 0x65), rgb(0xd4, 0xd7, 0xdc), rgb(0x0f, 0x8f, 0x6b), rgb(0xb0, 0x76, 0x00), rgb(0xc2, 0x2c, 0x11), rgb(0xe5, 0x39, 0x1b) };

static const char *NOTE_NAMES[] = {"C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"};
static const uint8_t MAJOR_SCALE[] = {0, 2, 4, 5, 7, 9, 11};
static const uint8_t MINOR_SCALE[] = {0, 2, 3, 5, 7, 8, 10, 11};

static bool inKey(int note, int tonic, bool minor) {
  int d = ((note - tonic) % 12 + 12) % 12;
  const uint8_t *s = minor ? MINOR_SCALE : MAJOR_SCALE;
  int n = minor ? 8 : 7;
  for (int i = 0; i < n; i++) if (s[i] == d) return true;
  return false;
}

class Gfx {
 public:
  Gfx(TFT_eSprite &s, const Palette &p) : s(s), p(p) {}
  TFT_eSprite &s;
  const Palette &p;

  void font(Font f) {
    switch (f) {
      case F_S: s.setFreeFont(&FreeSansBold9pt7b); s.setTextSize(1); break;
      case F_M: s.setFreeFont(&FreeSansBold12pt7b); s.setTextSize(1); break;
      case F_L: s.setFreeFont(&FreeSansBold18pt7b); s.setTextSize(1); break;
      case F_XL: s.setFreeFont(&FreeSansBold24pt7b); s.setTextSize(1); break;
      case F_XXL: s.setFreeFont(&FreeSansBold24pt7b); s.setTextSize(2); break;
    }
  }
  void fill(uint16_t c) { s.fillSprite(c); }
  void rect(int x, int y, int w, int h, uint16_t c) { if (w > 0 && h > 0) s.fillRect(x, y, w, h, c); }
  void tri(int x0, int y0, int x1, int y1, int x2, int y2, uint16_t c) { s.fillTriangle(x0, y0, x1, y1, x2, y2, c); }
  void circle(int x, int y, int r, uint16_t c) { s.fillCircle(x, y, r, c); }
  void text(const String &str, int x, int y, Font f, uint16_t c, Align a = LEFT) {
    font(f);
    s.setTextColor(c);
    s.setTextDatum(a == LEFT ? L_BASELINE : a == CENTER ? C_BASELINE : R_BASELINE);
    s.drawString(str, x, y);
  }
  int width(const String &str, Font f) { font(f); return s.textWidth(str); }
};

static uint16_t healthColor(const Palette &p, Health h) { return h == GOOD ? p.good : h == WARN ? p.warn : h == BAD ? p.bad : p.muted; }
static String pct(uint8_t v) { return v == NONE ? String("--") : String(v) + "%"; }
static String fixed(float v, int places) { return String(v, places); }

static Font fit(Gfx &g, const String &s, int maxW, const Font *fonts, int n) {
  for (int i = 0; i < n; i++) if (g.width(s, fonts[i]) <= maxW) return fonts[i];
  return fonts[n - 1];
}

static String clip(Gfx &g, const String &s, int maxW, Font f) {
  if (g.width(s, f) <= maxW) return s;
  String t = s;
  while (t.length() > 1 && g.width(t + "..", f) > maxW) t.remove(t.length() - 1);
  return t + "..";
}

// Splits text into lines that fit, at most `max` of them (up to 4); the last one is clipped. Returns the count.
static int wrap(Gfx &g, const String &s, int maxW, Font f, int max, String out[4]) {
  int n = 0;
  String line = "", rest = s;
  while (rest.length()) {
    int sp = rest.indexOf(' ');
    String w = sp < 0 ? rest : rest.substring(0, sp);
    rest = sp < 0 ? String("") : rest.substring(sp + 1);
    if (!w.length()) continue;
    String t = line.length() ? line + " " + w : w;
    if (g.width(t, f) > maxW && line.length() && n < max - 1) {
      out[n++] = line;
      line = w;
    } else line = t;
  }
  if (line.length()) out[n++] = line;
  if (n) out[n - 1] = clip(g, out[n - 1], maxW, f);
  return n;
}

static void header(Gfx &g, const char *title, const Packet &d, const String &page) {
  const Palette &p = g.p;
  g.text(title, 6, 15, F_S, p.muted, LEFT);
  String right = String(d.pattern) + "  " + (fmodf(d.bpm, 1) != 0 ? fixed(d.bpm, 1) : String(int(d.bpm)));
  g.text(right, W - 22, 15, F_S, p.muted, RIGHT);
  if (d.playing) g.tri(W - 15, 5, W - 15, 15, W - 6, 10, p.good);
  else g.rect(W - 15, 6, 9, 9, p.muted);
  g.text(page, W / 2, 15, F_S, p.line, CENTER);
  g.rect(0, 21, W, 1, p.line);
}

static void hbar(Gfx &g, int x, int y, int w, int h, float v, uint16_t c) {
  g.rect(x, y, w, h, g.p.line);
  g.rect(x, y, round(w * constrain(v, 0.0f, 1.0f)), h, c);
}

static void delta(Gfx &g, int x, int y, int d, bool lowerIsBetter = false) {
  if (!d) return;
  bool better = lowerIsBetter ? d < 0 : d > 0;
  uint16_t c = better ? g.p.good : g.p.bad;
  if (d > 0) g.tri(x, y, x + 10, y, x + 5, y - 9, c);
  else g.tri(x, y - 9, x + 10, y - 9, x + 5, y, c);
  g.text(String(abs(d)), x + 13, y, F_S, c, LEFT);
}

// color(i, bits) returns -1 for "no colour": an empty cell.
template <typename F>
static void strip(Gfx &g, const Packet &d, int x, int y, int w, int h, F color) {
  const Palette &p = g.p;
  int n = max<int>(1, d.stepCount);
  float cw = float(w) / n;
  for (int i = 0; i < n; i++) {
    int cx = round(x + i * cw), nx = round(x + (i + 1) * cw);
    int c = color(i, d.steps[i]);
    int bw = max(1, nx - cx - 1);
    g.rect(cx, y, bw, h, c >= 0 ? uint16_t(c) : (i % 4 == 0 ? p.line : p.bg));
    if (c < 0 && i % 4 != 0) g.rect(cx, y + h - 1, bw, 1, p.line);
  }
  if (d.playing && d.step < n) g.rect(round(x + d.step * cw), y + h + 2, max<int>(2, round(cw) - 1), 3, p.live);
}

struct Gauge { const char *label; String sub, value; float fill; Health health; int delta; bool lowerIsBetter; };

static void gauges(const Packet &d, Gauge out[4]) {
  String keyShort = d.tonic == NONE ? String("") : String(NOTE_NAMES[d.tonic]) + (d.minor ? " min" : " maj");
  out[0] = {"KEY", keyShort, pct(d.keyFit), d.keyFit == NONE ? 0 : d.keyFit / 100.0f, d.keyHealth, d.dKey, false};
  out[1] = {"CLASH", d.worstStep == NONE ? String("") : "step " + String(d.worstStep + 1), d.clashHealth == HNONE ? String("--") : String(d.clashCount),
            d.clashHealth == HNONE ? 0 : max(0.08f, 1 - d.clashCount / 6.0f), d.clashHealth, d.dClash, true};
  String syn = fixed(d.synco / 100.0f, 2);
  if (syn.startsWith("0")) syn.remove(0, 1);
  out[2] = {"GROOVE", d.grooveScore == NONE ? String("") : "syn " + syn, GROOVE_LABELS[d.grooveLabel], d.grooveScore == NONE ? 0 : d.grooveScore / 100.0f, d.grooveHealth, d.dGroove, false};
  out[3] = {"MELODY", d.melodyScore == NONE ? String("") : "range " + String(d.range), pct(d.melodyScore),
            d.melodyScore == NONE ? 0 : d.melodyScore / 100.0f, d.melodyHealth, d.dMelody, false};
}

static void gridScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  g.rect(160, 22, 1, H - 22, p.line);
  g.rect(0, 96, W, 1, p.line);
  Gauge gs[4];
  gauges(d, gs);
  static const Font big[] = {F_XL, F_L, F_M};
  for (int i = 0; i < 4; i++) {
    const Gauge &m = gs[i];
    int x = (i % 2) * 161, y = 22 + (i / 2) * 75, w = 159;
    uint16_t c = healthColor(p, m.health);
    g.rect(x + 8, y + 7, 8, 8, c);
    g.text(m.label, x + 21, y + 16, F_S, p.muted, LEFT);
    if (g.width(m.sub, F_S) <= w - 37 - g.width(m.label, F_S)) g.text(m.sub, x + w - 8, y + 16, F_S, p.muted, RIGHT);
    int room = d.liveActive && m.delta ? 92 : 140;
    Font f = fit(g, m.value, room, big, 3);
    g.text(m.value, x + 8, y + 55, f, p.ink, LEFT);
    if (d.liveActive) delta(g, x + 12 + g.width(m.value, f), y + 54, m.delta, m.lowerIsBetter);
    hbar(g, x + 8, y + 63, w - 16, 5, m.fill, c);
  }
}

static void columnsScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  Gauge gs[4];
  gauges(d, gs);
  static const Font fonts[] = {F_M, F_S};
  for (int i = 0; i < 4; i++) {
    const Gauge &m = gs[i];
    int x = i * 80;
    uint16_t c = healthColor(p, m.health);
    if (i) g.rect(x, 26, 1, H - 30, p.line);
    g.text(m.label, x + 40, 40, F_S, p.muted, CENTER);
    int top = 48, h = 86;
    g.rect(x + 22, top, 36, h, p.line);
    int fh = round(h * constrain(m.fill, 0.0f, 1.0f));
    g.rect(x + 22, top + h - fh, 36, fh, c);
    g.text(m.value, x + 40, 162, fit(g, m.value, 74, fonts, 2), p.ink, CENTER);
  }
}

static void keyScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String name = d.tonic == NONE ? String("No key yet") : String(NOTE_NAMES[d.tonic]) + (d.minor ? " minor" : " major");
  static const Font fonts[] = {F_L, F_M};
  g.text(name, 8, 56, fit(g, name, 190, fonts, 2), p.ink, LEFT);
  g.text(pct(d.keyFit), W - 8, 56, F_L, healthColor(p, d.keyHealth), RIGHT);
  g.text(clip(g, d.tKey, W - 16, F_S), 8, 78, F_S, p.muted, LEFT);
  const int top = 86, h = 46, bw = 23;
  const float gap = 2.5;
  for (int pc = 0; pc < 12; pc++) {
    int x = round(8 + pc * (bw + gap));
    float v = d.hist[pc] / 255.0f;
    int bh = round(h * v);
    uint16_t c = d.tonic == NONE ? p.muted : inKey(pc, d.tonic, d.minor) ? p.good : p.bad;
    g.rect(x, top, bw, h, p.bg);
    g.rect(x, top + h - 1, bw, 1, p.line);
    if (bh) g.rect(x, top + h - bh, bw, bh, c);
    g.text(NOTE_NAMES[pc], x + bw / 2, top + h + 15, F_S, pc == d.tonic ? p.ink : p.muted, CENTER);
  }
  strip(g, d, 8, 154, W - 16, 8, [&](int, uint8_t bits) { return bits & 1 ? int(p.bad) : -1; });
}

static void clashScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  uint16_t color = healthColor(p, d.clashHealth);
  String value = d.clashHealth == HNONE ? String("--") : String(d.clashCount);
  g.text(value, 8, 76, F_XL, color, LEFT);
  int x = 18 + g.width(value, F_XL);
  g.text(d.clashCount == 1 ? "clash" : "clashes", x, 76, F_M, p.ink, LEFT);
  if (d.liveActive) delta(g, W - 40, 76, d.dClash, true);
  // The worst one, on up to two lines.
  String lines[2] = {"", ""};
  int line = 0;
  String rest = d.tClash;
  while (rest.length()) {
    int sp = rest.indexOf(' ');
    String w = sp < 0 ? rest : rest.substring(0, sp);
    rest = sp < 0 ? String("") : rest.substring(sp + 1);
    String t = lines[line].length() ? lines[line] + " " + w : w;
    if (g.width(t, F_M) > W - 16 && line == 0) lines[++line] = w;
    else lines[line] = t;
  }
  for (int i = 0; i <= line; i++) g.text(clip(g, lines[i], W - 16, F_M), 8, 106 + i * 22, F_M, i ? p.ink : p.muted, LEFT);
  strip(g, d, 8, 148, W - 16, 14, [&](int, uint8_t bits) {
    int level = (bits >> 1) & 3;
    return level == 3 ? int(p.bad) : level == 2 ? int(p.warn) : level == 1 ? int(p.muted) : -1;
  });
}

static void grooveScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String label = GROOVE_LABELS[d.grooveLabel];
  static const Font fonts[] = {F_XL, F_L};
  g.text(label, 8, 58, fit(g, label, 200, fonts, 2), healthColor(p, d.grooveHealth), LEFT);
  if (d.grooveScore != NONE) g.text(pct(d.grooveScore), W - 8, 58, F_L, p.ink, RIGHT);
  String facts = "pulse " + String(d.pulse) + "%  syn " + fixed(d.synco / 100.0f, 2) + (d.lock == NONE ? String("") : "  lock " + String(d.lock) + "%");
  g.text(clip(g, facts, W - 16, F_S), 8, 80, F_S, p.muted, LEFT);
  int n = max<int>(1, d.stepCount);
  const int top = 88, h = 44, w = W - 16;
  float cw = float(w) / n;
  for (int i = 0; i < n; i++) {
    float a = (d.steps[i] >> 3) / 31.0f;
    int x = round(8 + i * cw);
    int bw = max<int>(1, round(8 + (i + 1) * cw) - x - 1);
    g.rect(x, top + h - 1, bw, 1, p.line);
    int bh = round(h * a);
    if (bh) g.rect(x, top + h - bh, bw, bh, i % 4 == 0 ? p.ink : p.muted);
  }
  if (d.playing && d.step < n) g.rect(round(8 + d.step * cw), top + h + 2, max<int>(2, round(cw) - 1), 3, p.live);
  g.text(clip(g, d.tGroove, W - 16, F_S), 8, 164, F_S, p.ink, LEFT);
}

// Range in octaves and semitones, as "2 oct 3".
static String octaves(int st) { return String(st / 12) + " oct" + (st % 12 ? " " + String(st % 12) : String("")); }

// The melody line, one bar per note at its height; amber after a leap past a fifth, red past an octave.
static void contour(Gfx &g, const Packet &d, int x, int y, int w, int h) {
  const Palette &p = g.p;
  int n = max<int>(1, d.stepCount);
  float cw = float(w) / n;
  int lo = 255, hi = -1, last = -1;
  for (int i = 0; i < d.stepCount; i++) {
    if (d.line[i] == NONE) continue;
    lo = min<int>(lo, d.line[i]); hi = max<int>(hi, d.line[i]); last = d.line[i];
  }
  for (int i = 0; i < n; i += 4) g.rect(round(x + i * cw), y + h - 1, 1, 1, p.line);
  g.rect(x, y + h - 1, w, 1, p.line);
  if (last >= 0) {
    int span = max(12, hi - lo);
    int prev = last;
    for (int i = 0; i < d.stepCount; i++) {
      int v = d.line[i];
      if (v == NONE) continue;
      int jump = abs(v - prev);
      prev = v;
      int cx = round(x + i * cw);
      int bw = max<int>(2, round(x + (i + 1) * cw) - cx - 1);
      int top = round(y + (h - 7) * (1 - float(v - lo) / span));
      g.rect(cx, top, bw, 5, jump > 12 ? p.bad : jump > 7 ? p.warn : p.ink);
    }
  }
  if (d.playing && d.step < n) g.rect(round(x + d.step * cw), y + h + 2, max<int>(2, round(cw) - 1), 3, p.live);
}

static String melodyFact(const Packet &d, int i) {
  if (i == 0) return "range " + octaves(d.range);
  if (i == 1) return String(d.jumps) + (d.jumps == 1 ? " leap" : " leaps");
  return "smooth " + String(d.smooth) + "%";
}

static void melodyScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String value = pct(d.melodyScore);
  g.text(value, 8, 58, F_XL, healthColor(p, d.melodyHealth), LEFT);
  if (d.liveActive) delta(g, 14 + g.width(value, F_XL), 57, d.dMelody);
  if (d.melodyScore != NONE) {
    g.text(String(d.melodyNotes) + " notes", W - 8, 58, F_M, p.ink, RIGHT);
    g.text(clip(g, melodyFact(d, 0) + "  " + melodyFact(d, 1) + "  " + melodyFact(d, 2), W - 16, F_S), 8, 80, F_S, p.muted, LEFT);
  }
  contour(g, d, 8, 88, W - 16, 56);
  g.text(clip(g, d.tMelody, W - 16, F_S), 8, 164, F_S, p.ink, LEFT);
}

static String noteLabel(int n) { return String(NOTE_NAMES[n % 12]) + String(n / 12 - 2); }

static void liveScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  if (d.note == NONE) {
    g.text("Play the FM-1", W / 2, 92, F_L, p.muted, CENTER);
    g.text("over the running loop", W / 2, 118, F_S, p.muted, CENTER);
    return;
  }
  bool stale = d.ageDs > 15;
  g.text(noteLabel(d.note), W / 2, 100, F_XXL, stale ? p.muted : healthColor(p, d.noteHealth), CENTER);
  int t = d.timingMs;
  String timing = !d.hasTiming ? String("loop stopped") : abs(t) < 8 ? String("on time") : String(t > 0 ? "+" : "") + String(t) + (t > 0 ? " ms late" : " ms early");
  g.text(timing, W / 2, 128, F_M, stale ? p.muted : p.ink, CENTER);
  g.rect(40, 140, W - 80, 4, p.line);
  g.rect(W / 2 - 1, 136, 2, 12, p.muted);
  if (d.hasTiming) {
    int x = round(W / 2 + constrain(t / 60.0f, -1.0f, 1.0f) * (W / 2 - 40));
    g.circle(x, 142, 5, stale ? p.muted : abs(t) < 15 ? p.good : abs(t) < 35 ? p.warn : p.bad);
  }
  if (d.tNoteClash[0]) g.text(d.tNoteClash, W / 2, 166, F_S, p.bad, CENTER);
}

static void transportScreen(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String bpm = fixed(d.bpm, 1);
  g.text(bpm, 8, 74, F_XL, p.ink, LEFT);
  g.text("BPM", 14 + g.width(bpm, F_XL), 74, F_S, p.muted, LEFT);
  g.text(d.pattern, W - 8, 74, F_L, p.ink, RIGHT);
  int bars = max(1, (d.length + 15) / 16);
  String pos = "bar " + String(d.step / 16 + 1) + "/" + String(bars) + "   beat " + String((d.step % 16) / 4 + 1) + "   step " + String(d.step % 4 + 1);
  g.text(d.playing ? pos : String("stopped"), 8, 110, F_M, d.playing ? p.ink : p.muted, LEFT);
  strip(g, d, 8, 128, W - 16, 24, [&](int i, uint8_t) { return d.playing && i == d.step ? int(p.live) : i % 4 == 0 ? int(p.muted) : -1; });
}


// ---------- Portrait, 170 x 320 ----------
// Header 0-21, footer from 298 (pattern, tempo, page), content in between, 8 px margins.

static const int PIN = PW - 16;

static void headerPortrait(Gfx &g, const char *title, const Packet &d, const String &page) {
  const Palette &p = g.p;
  g.text(title, 6, 15, F_S, p.muted, LEFT);
  if (d.playing) g.tri(PW - 15, 5, PW - 15, 15, PW - 6, 10, p.good);
  else g.rect(PW - 15, 6, 9, 9, p.muted);
  g.rect(0, 21, PW, 1, p.line);
  g.rect(0, PH - 22, PW, 1, p.line);
  String left = String(d.pattern) + "  " + (fmodf(d.bpm, 1) != 0 ? fixed(d.bpm, 1) : String(int(d.bpm)));
  g.text(left, 6, PH - 7, F_S, p.muted, LEFT);
  g.text(page, PW - 6, PH - 7, F_S, p.line, RIGHT);
}

static void gridPortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  Gauge gs[4];
  gauges(d, gs);
  static const Font big[] = {F_XL, F_L, F_M};
  for (int i = 0; i < 4; i++) {
    const Gauge &m = gs[i];
    int y = 22 + i * 69;
    uint16_t c = healthColor(p, m.health);
    if (i) g.rect(0, y, PW, 1, p.line);
    g.rect(8, y + 8, 8, 8, c);
    g.text(m.label, 21, y + 17, F_S, p.muted, LEFT);
    if (g.width(m.sub, F_S) <= PW - 37 - g.width(m.label, F_S)) g.text(m.sub, PW - 8, y + 17, F_S, p.muted, RIGHT);
    int room = d.liveActive && m.delta ? 110 : PIN;
    Font f = fit(g, m.value, room, big, 3);
    g.text(m.value, 8, y + 52, f, p.ink, LEFT);
    if (d.liveActive) delta(g, 12 + g.width(m.value, f), y + 51, m.delta, m.lowerIsBetter);
    hbar(g, 8, y + 59, PIN, 5, m.fill, c);
  }
}

static void columnsPortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  g.rect(85, 26, 1, PH - 52, p.line);
  g.rect(0, 160, PW, 1, p.line);
  Gauge gs[4];
  gauges(d, gs);
  static const Font fonts[] = {F_M, F_S};
  for (int i = 0; i < 4; i++) {
    const Gauge &m = gs[i];
    int x = (i % 2) * 85, y = 22 + (i / 2) * 138;
    uint16_t c = healthColor(p, m.health);
    g.text(m.label, x + 42, y + 20, F_S, p.muted, CENTER);
    int top = y + 28, h = 78;
    g.rect(x + 26, top, 32, h, p.line);
    int fh = round(h * constrain(m.fill, 0.0f, 1.0f));
    g.rect(x + 26, top + h - fh, 32, fh, c);
    Font f = fit(g, m.value, 80, fonts, 2);
    g.text(clip(g, m.value, 80, f), x + 42, y + 130, f, p.ink, CENTER);
  }
}

static void keyPortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String name = d.tonic == NONE ? String("No key yet") : String(NOTE_NAMES[d.tonic]) + (d.minor ? " minor" : " major");
  static const Font fonts[] = {F_L, F_M, F_S};
  g.text(name, 8, 52, fit(g, name, PIN, fonts, 3), p.ink, LEFT);
  String fitText = pct(d.keyFit);
  g.text(fitText, 8, 88, F_L, healthColor(p, d.keyHealth), LEFT);
  g.text("in key", 16 + g.width(fitText, F_L), 88, F_S, p.muted, LEFT);
  String lines[4];
  int n = wrap(g, d.tKey, PIN, F_S, 2, lines);
  for (int i = 0; i < n; i++) g.text(lines[i], 8, 108 + i * 17, F_S, p.muted, LEFT);
  // The 12 pitch classes in two rows of six.
  const int h = 38, bw = 23;
  const float gap = 3.2;
  for (int pc = 0; pc < 12; pc++) {
    int top = pc < 6 ? 134 : 196;
    int x = round(8 + (pc % 6) * (bw + gap));
    int bh = round(h * (d.hist[pc] / 255.0f));
    uint16_t c = d.tonic == NONE ? p.muted : inKey(pc, d.tonic, d.minor) ? p.good : p.bad;
    g.rect(x, top + h - 1, bw, 1, p.line);
    if (bh) g.rect(x, top + h - bh, bw, bh, c);
    g.text(NOTE_NAMES[pc], x + bw / 2, top + h + 15, F_S, pc == d.tonic ? p.ink : p.muted, CENTER);
  }
  strip(g, d, 8, 262, PIN, 10, [&](int, uint8_t bits) { return bits & 1 ? int(p.bad) : -1; });
}

static void clashPortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String value = d.clashHealth == HNONE ? String("--") : String(d.clashCount);
  g.text(value, 8, 72, F_XL, healthColor(p, d.clashHealth), LEFT);
  g.text(d.clashCount == 1 ? "clash" : "clashes", 18 + g.width(value, F_XL), 72, F_M, p.ink, LEFT);
  if (d.liveActive) delta(g, PW - 36, 72, d.dClash, true);
  String lines[4];
  int n = wrap(g, d.tClash, PIN, F_M, 4, lines);
  for (int i = 0; i < n; i++) g.text(lines[i], 8, 108 + i * 24, F_M, i ? p.ink : p.muted, LEFT);
  strip(g, d, 8, 236, PIN, 24, [&](int, uint8_t bits) {
    int level = (bits >> 1) & 3;
    return level == 3 ? int(p.bad) : level == 2 ? int(p.warn) : level == 1 ? int(p.muted) : -1;
  });
}

static void groovePortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String label = GROOVE_LABELS[d.grooveLabel];
  static const Font fonts[] = {F_XL, F_L, F_M};
  g.text(label, 8, 56, fit(g, label, PIN, fonts, 3), healthColor(p, d.grooveHealth), LEFT);
  if (d.grooveScore != NONE) g.text(pct(d.grooveScore), 8, 92, F_L, p.ink, LEFT);
  g.text("pulse " + String(d.pulse) + "%", 8, 114, F_S, p.muted, LEFT);
  g.text("syn " + fixed(d.synco / 100.0f, 2), 8, 131, F_S, p.muted, LEFT);
  if (d.lock != NONE) g.text("lock " + String(d.lock) + "%", 8, 148, F_S, p.muted, LEFT);
  int n = max<int>(1, d.stepCount);
  const int top = 160, h = 66;
  float cw = float(PIN) / n;
  for (int i = 0; i < n; i++) {
    float a = (d.steps[i] >> 3) / 31.0f;
    int x = round(8 + i * cw);
    int bw = max<int>(1, round(8 + (i + 1) * cw) - x - 1);
    g.rect(x, top + h - 1, bw, 1, p.line);
    int bh = round(h * a);
    if (bh) g.rect(x, top + h - bh, bw, bh, i % 4 == 0 ? p.ink : p.muted);
  }
  if (d.playing && d.step < n) g.rect(round(8 + d.step * cw), top + h + 2, max<int>(2, round(cw) - 1), 3, p.live);
  String lines[4];
  int k = wrap(g, d.tGroove, PIN, F_S, 3, lines);
  for (int i = 0; i < k; i++) g.text(lines[i], 8, 250 + i * 17, F_S, p.ink, LEFT);
}

static void melodyPortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  String value = pct(d.melodyScore);
  g.text(value, 8, 66, F_XL, healthColor(p, d.melodyHealth), LEFT);
  if (d.liveActive) delta(g, 14 + g.width(value, F_XL), 65, d.dMelody);
  if (d.melodyScore != NONE) {
    g.text(String(d.melodyNotes) + " notes", 8, 92, F_M, p.ink, LEFT);
    for (int i = 0; i < 3; i++) g.text(melodyFact(d, i), 8, 114 + i * 17, F_S, p.muted, LEFT);
  }
  contour(g, d, 8, 162, PIN, 70);
  String lines[4];
  int n = wrap(g, d.tMelody, PIN, F_S, 3, lines);
  for (int i = 0; i < n; i++) g.text(lines[i], 8, 250 + i * 17, F_S, p.ink, LEFT);
}

static void livePortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  if (d.note == NONE) {
    g.text("Play the", PW / 2, 140, F_L, p.muted, CENTER);
    g.text("FM-1", PW / 2, 176, F_L, p.muted, CENTER);
    g.text("over the loop", PW / 2, 204, F_S, p.muted, CENTER);
    return;
  }
  bool stale = d.ageDs > 15;
  String label = noteLabel(d.note);
  static const Font big[] = {F_XXL, F_XL};
  g.text(label, PW / 2, 150, fit(g, label, PW - 10, big, 2), stale ? p.muted : healthColor(p, d.noteHealth), CENTER);
  int t = d.timingMs;
  String timing = !d.hasTiming ? String("loop stopped") : abs(t) < 8 ? String("on time") : String(t > 0 ? "+" : "") + String(t) + (t > 0 ? " ms late" : " ms early");
  static const Font mid[] = {F_M, F_S};
  g.text(timing, PW / 2, 190, fit(g, timing, PIN, mid, 2), stale ? p.muted : p.ink, CENTER);
  g.rect(20, 206, PW - 40, 4, p.line);
  g.rect(PW / 2 - 1, 202, 2, 12, p.muted);
  if (d.hasTiming) {
    int x = round(PW / 2 + constrain(t / 60.0f, -1.0f, 1.0f) * (PW / 2 - 20));
    g.circle(x, 208, 5, stale ? p.muted : abs(t) < 15 ? p.good : abs(t) < 35 ? p.warn : p.bad);
  }
  String lines[4];
  int n = wrap(g, d.tNoteClash, PIN, F_S, 2, lines);
  for (int i = 0; i < n; i++) g.text(lines[i], PW / 2, 240 + i * 17, F_S, p.bad, CENTER);
}

static void transportPortrait(Gfx &g, const Packet &d) {
  const Palette &p = g.p;
  g.text(fixed(d.bpm, 1), 8, 74, F_XL, p.ink, LEFT);
  g.text("BPM", 8, 96, F_S, p.muted, LEFT);
  g.text(d.pattern, 8, 140, F_L, p.ink, LEFT);
  if (d.playing) {
    int bars = max(1, (d.length + 15) / 16);
    g.text("bar " + String(d.step / 16 + 1) + "/" + String(bars), 8, 176, F_M, p.ink, LEFT);
    g.text("beat " + String((d.step % 16) / 4 + 1), 8, 200, F_M, p.ink, LEFT);
    g.text("step " + String(d.step % 4 + 1), 8, 224, F_M, p.ink, LEFT);
  } else {
    g.text("stopped", 8, 176, F_M, p.muted, LEFT);
  }
  strip(g, d, 8, 244, PIN, 24, [&](int i, uint8_t) { return d.playing && i == d.step ? int(p.live) : i % 4 == 0 ? int(p.muted) : -1; });
}

static const char *TITLES[] = {"LOOP", "LOOP", "KEY FIT", "CLASHES", "GROOVE", "MELODY", "LIVE FM-1", "TRANSPORT"};

static void drawScreen(Gfx &g, uint8_t screen, const Packet &d, const String &page, bool portrait) {
  g.fill(g.p.bg);
  if (!d.valid) {
    int w = portrait ? PW : W, h = portrait ? PH : H;
    g.text("modelcycle", w / 2, h / 2 - 5, F_L, g.p.ink, CENTER);
    g.text(portrait ? "waiting" : "waiting for the studio", w / 2, h / 2 + 23, F_S, g.p.muted, CENTER);
    return;
  }
  if (portrait) {
    headerPortrait(g, TITLES[screen], d, page);
    switch (screen) {
      case S_GRID: gridPortrait(g, d); break;
      case S_COLUMNS: columnsPortrait(g, d); break;
      case S_KEY: keyPortrait(g, d); break;
      case S_CLASH: clashPortrait(g, d); break;
      case S_GROOVE: groovePortrait(g, d); break;
      case S_MELODY: melodyPortrait(g, d); break;
      case S_LIVE: livePortrait(g, d); break;
      case S_TRANSPORT: transportPortrait(g, d); break;
    }
    return;
  }
  header(g, TITLES[screen], d, page);
  switch (screen) {
    case S_GRID: gridScreen(g, d); break;
    case S_COLUMNS: columnsScreen(g, d); break;
    case S_KEY: keyScreen(g, d); break;
    case S_CLASH: clashScreen(g, d); break;
    case S_GROOVE: grooveScreen(g, d); break;
    case S_MELODY: melodyScreen(g, d); break;
    case S_LIVE: liveScreen(g, d); break;
    case S_TRANSPORT: transportScreen(g, d); break;
  }
}

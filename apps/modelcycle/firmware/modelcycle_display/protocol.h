// The packets from src/lib/displayProtocol.ts. Keep the two in step.
#pragma once
#include <Arduino.h>

#define BLE_NAME "MC Display"
#define BLE_SERVICE "4d430001-6d63-4c63-9e1a-6d6f64656c63"
#define BLE_METRICS "4d430002-6d63-4c63-9e1a-6d6f64656c63"
#define BLE_CONFIG "4d430003-6d63-4c63-9e1a-6d6f64656c63"
#define BLE_STATE "4d430004-6d63-4c63-9e1a-6d6f64656c63"
#define SERIAL_SYNC 0xA5
#define PROTOCOL_VERSION 2
#define NONE 255

enum Health : uint8_t { GOOD = 0, WARN = 1, BAD = 2, HNONE = 3 };

// Screens, by their index in SCREENS in displayProtocol.ts.
enum Screen : uint8_t { S_GRID = 0, S_COLUMNS, S_KEY, S_CLASH, S_GROOVE, S_MELODY, S_LIVE, S_TRANSPORT, SCREEN_COUNT };

struct Packet {
  bool valid = false;
  bool playing = false, liveActive = false;
  float bpm = 0;
  uint8_t length = 16, step = 0;
  char pattern[4] = "---";
  // Key
  uint8_t tonic = NONE; bool minor = false; uint8_t keyFit = NONE; Health keyHealth = HNONE; uint8_t hist[12] = {0};
  // Clashes
  uint8_t clashCount = 0; Health clashHealth = HNONE; uint8_t worstStep = NONE;
  // Groove
  uint8_t grooveScore = NONE, pulse = 0, synco = 0, lock = NONE, grooveLabel = 0; Health grooveHealth = HNONE;
  // Melody
  uint8_t melodyScore = NONE, melodyNotes = 0, range = 0, jumps = 0, biggest = 0, smooth = 0; Health melodyHealth = HNONE;
  int8_t dKey = 0, dClash = 0, dGroove = 0, dMelody = 0;
  // Last live note
  uint8_t note = NONE; Health noteHealth = HNONE; int16_t timingMs = 0; bool hasTiming = false; uint8_t ageDs = NONE;
  char tKey[41] = "", tClash[41] = "", tGroove[41] = "", tMelody[41] = "", tNoteClash[41] = "";
  uint8_t stepCount = 0;
  uint8_t steps[64] = {0};  // bit 0 outside the key, bits 1-2 clash level, bits 3-7 accent
  uint8_t line[64] = {0};   // the melody note starting on each step, or NONE
};

struct Config {
  uint8_t brightness = 200;
  bool flip = false, dimWhenStopped = true, popLive = true, paper = false, portrait = false;
  uint8_t cycleSeconds = 0;
  uint8_t screenCount = 6;
  uint8_t screens[SCREEN_COUNT] = {S_GRID, S_LIVE, S_KEY, S_CLASH, S_GROOVE, S_MELODY};
};

static const char *GROOVE_LABELS[] = {"--", "stiff", "tight", "loose", "falling over"};

class Reader {
 public:
  Reader(const uint8_t *d, size_t n) : d(d), n(n) {}
  uint8_t u8() { return i < n ? d[i++] : 0; }
  uint16_t u16() { uint16_t v = u8(); return v | (uint16_t(u8()) << 8); }
  void text(char *out) {
    uint8_t len = u8();
    uint8_t k = 0;
    for (; k < len; k++) { char c = u8(); if (k < 40) out[k] = c; }
    out[min<uint8_t>(len, 40)] = 0;
  }
 private:
  const uint8_t *d; size_t n; size_t i = 0;
};

inline Health health(uint8_t v) { return v <= 3 ? Health(v) : HNONE; }

inline bool decodeMetrics(const uint8_t *d, size_t n, Packet &p) {
  if (n < 60 || d[0] != 'M' || d[1] != PROTOCOL_VERSION) return false;
  Reader r(d + 2, n - 2);
  uint8_t flags = r.u8();
  p.playing = flags & 1; p.liveActive = flags & 2;
  p.bpm = r.u16() / 10.0f;
  p.length = r.u8(); p.step = r.u8();
  for (int i = 0; i < 3; i++) p.pattern[i] = r.u8();
  p.pattern[3] = 0;
  p.tonic = r.u8(); p.minor = r.u8() == 1; p.keyFit = r.u8(); p.keyHealth = health(r.u8());
  for (int i = 0; i < 12; i++) p.hist[i] = r.u8();
  p.clashCount = r.u8(); p.clashHealth = health(r.u8()); p.worstStep = r.u8();
  p.grooveScore = r.u8(); p.pulse = r.u8(); p.synco = r.u8(); p.lock = r.u8(); p.grooveLabel = min<uint8_t>(r.u8(), 4); p.grooveHealth = health(r.u8());
  p.melodyScore = r.u8(); p.melodyNotes = r.u8(); p.range = r.u8(); p.jumps = r.u8(); p.biggest = r.u8(); p.smooth = r.u8(); p.melodyHealth = health(r.u8());
  p.dKey = int8_t(r.u8()); p.dClash = int8_t(r.u8()); p.dGroove = int8_t(r.u8()); p.dMelody = int8_t(r.u8());
  p.note = r.u8(); p.noteHealth = health(r.u8());
  uint16_t t = r.u16();
  p.hasTiming = t != 0x8000; p.timingMs = int16_t(t);
  p.ageDs = r.u8();
  r.text(p.tKey); r.text(p.tClash); r.text(p.tGroove); r.text(p.tMelody); r.text(p.tNoteClash);
  p.stepCount = min<uint8_t>(r.u8(), 64);
  for (int i = 0; i < p.stepCount; i++) p.steps[i] = r.u8();
  for (int i = 0; i < p.stepCount; i++) p.line[i] = r.u8();
  p.valid = true;
  return true;
}

inline bool decodeConfig(const uint8_t *d, size_t n, Config &c) {
  if (n < 6 || d[0] != 'C' || d[1] != PROTOCOL_VERSION) return false;
  c.brightness = d[2];
  c.flip = d[3] & 1; c.dimWhenStopped = d[3] & 2; c.popLive = d[3] & 4; c.paper = d[3] & 8; c.portrait = d[3] & 16;
  c.cycleSeconds = d[4];
  uint8_t count = 0;
  for (int i = 0; i < d[5] && 6 + i < (int)n && count < SCREEN_COUNT; i++) if (d[6 + i] < SCREEN_COUNT) c.screens[count++] = d[6 + i];
  if (count) c.screenCount = count;
  return true;
}

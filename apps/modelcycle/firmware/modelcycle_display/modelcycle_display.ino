// modelcycle desk display: LILYGO T-Display-S3 (ESP32-S3, ST7789 1.9" 320 x 170).
// Shows the four loop metrics the studio sends over Bluetooth LE (or USB serial).
// Set up the board and screens at belhal.com/modelcycle/display.html. See README.md here.
//
// Libraries: TFT_eSPI (User_Setup_Select.h -> Setup206_LilyGo_T_Display_S3.h) and NimBLE-Arduino 2.x.
// Board: "ESP32S3 Dev Module", USB CDC On Boot: Enabled, PSRAM: OPI PSRAM, Flash 16MB.

#include <TFT_eSPI.h>
#include <NimBLEDevice.h>
#include <esp_sleep.h>
#include <driver/rtc_io.h>
#include "protocol.h"
#include "screens.h"

// T-Display-S3 pins.
#define PIN_POWER_ON 15   // must be high for the LCD (and battery power) to work
#define PIN_BACKLIGHT 38
#define PIN_BOOT 0        // next screen
#define PIN_KEY 14        // previous screen; hold to switch off (deep sleep), press to wake

// The board's own behaviour, as DeviceModel in src/display/device.ts.
static const uint32_t POP_MS = 2500;
static const uint32_t DIM_AFTER_MS = 30000;
static const uint32_t HOLD_MS = 1500;  // hold KEY this long to switch off
// Deep sleep on its own, so a board in a case on a battery does not run flat.
// Woken by KEY (not BOOT: IO0 is a strapping pin, and the board must not wake into download mode).
static const uint32_t SLEEP_ALONE_MS = 2UL * 60 * 1000;     // no page connected (closed, or out of range)
static const uint32_t SLEEP_STOPPED_MS = 10UL * 60 * 1000;  // page connected but the loop stopped

TFT_eSPI tft;
TFT_eSprite frame(&tft);

Packet packet;
Config config;
uint8_t screenIndex = 0;
uint32_t popUntil = 0, lastTurn = 0, stoppedSince = 0, lastDraw = 0;
uint8_t lastAge = 255;
bool dirty = true;
volatile bool bleConnected = false;
volatile bool bleDropped = false;  // set on NimBLE's task; loop() clears the screen back to "waiting"
uint32_t lastPacket = 0;  // last packet over BLE or USB serial

// BLE writes arrive on NimBLE's task; loop() picks them up from here.
portMUX_TYPE inboxLock = portMUX_INITIALIZER_UNLOCKED;
uint8_t inbox[512];
size_t inboxLen = 0;
uint8_t controlBox[32];
size_t controlLen = 0;
NimBLECharacteristic *stateChar = nullptr;

// ---------- Screens and buttons ----------

uint8_t currentScreen() {
  bool hasLive = false;
  for (int i = 0; i < config.screenCount; i++) hasLive |= config.screens[i] == S_LIVE;
  if (popUntil > millis() && hasLive) return S_LIVE;
  return config.screens[screenIndex % config.screenCount];
}

void announceScreen() {
  // So the display page's simulator follows the buttons.
  if (stateChar) { stateChar->setValue(&screenIndex, 1); stateChar->notify(); }
  Serial.printf("PAGE %d\n", screenIndex);
}

void turn(int by) {
  popUntil = 0;
  screenIndex = (screenIndex + by + config.screenCount) % config.screenCount;
  lastTurn = millis();
  dirty = true;
  announceScreen();
}

void applyBacklight() {
  uint8_t level = config.brightness;
  if (config.dimWhenStopped && stoppedSince && millis() - stoppedSince > DIM_AFTER_MS) level /= 4;
  analogWrite(PIN_BACKLIGHT, level);
}

// A member function, so the Arduino builder's generated prototypes do not need Button before it is declared.
struct Button {
  uint8_t pin; bool down = false; uint32_t since = 0; bool held = false;
  void poll(void (*press)(), void (*hold)()) {
    bool now = digitalRead(pin) == LOW;
    uint32_t t = millis();
    if (now && !down) { down = true; since = t; held = false; }
    else if (now && down && !held && hold && t - since > HOLD_MS) { held = true; hold(); }
    else if (!now && down) {
      down = false;
      if (!held && t - since > 30) press();  // 30 ms debounce
    }
  }
};
Button bootButton{PIN_BOOT}, keyButton{PIN_KEY};

// ---------- Packets ----------

void onMetrics(const uint8_t *d, size_t n) {
  if (!decodeMetrics(d, n, packet)) return;
  lastPacket = millis();
  // A new note restarts its age at zero.
  uint8_t age = packet.note == NONE ? 255 : packet.ageDs;
  if (config.popLive && packet.note != NONE && age < lastAge && age <= 2) popUntil = millis() + POP_MS;
  lastAge = age;
  if (packet.playing) stoppedSince = 0;
  else if (!stoppedSince) stoppedSince = millis();
  dirty = true;
}

// Landscape: rotation 1 (USB-C right) or 3. Portrait: 0 (USB-C at the bottom) or 2.
// The sprite is rebuilt at the new size when the board turns between the two.
void applyOrientation() {
  tft.setRotation(config.portrait ? (config.flip ? 2 : 0) : (config.flip ? 3 : 1));
  int w = config.portrait ? PW : W, h = config.portrait ? PH : H;
  if (frame.width() != w || frame.height() != h) {
    frame.deleteSprite();
    frame.createSprite(w, h);
    tft.fillScreen(TFT_BLACK);
  }
}

void onControl(const uint8_t *d, size_t n) {
  lastPacket = millis();
  if (n >= 3 && d[0] == 'P' && d[1] == PROTOCOL_VERSION) {
    screenIndex = d[2] % config.screenCount;
    popUntil = 0;
    lastTurn = millis();
  } else if (decodeConfig(d, n, config)) {
    applyOrientation();
    if (screenIndex >= config.screenCount) screenIndex = 0;
  }
  applyBacklight();
  dirty = true;
}

class MetricsWrite : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *c, NimBLEConnInfo &) override {
    NimBLEAttValue v = c->getValue();
    portENTER_CRITICAL(&inboxLock);
    inboxLen = std::min<size_t>(v.length(), sizeof(inbox));
    memcpy(inbox, v.data(), inboxLen);
    portEXIT_CRITICAL(&inboxLock);
  }
};

class ControlWrite : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *c, NimBLEConnInfo &) override {
    NimBLEAttValue v = c->getValue();
    portENTER_CRITICAL(&inboxLock);
    controlLen = std::min<size_t>(v.length(), sizeof(controlBox));
    memcpy(controlBox, v.data(), controlLen);
    portEXIT_CRITICAL(&inboxLock);
  }
};

class ServerEvents : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *, NimBLEConnInfo &) override { bleConnected = true; }
  void onDisconnect(NimBLEServer *, NimBLEConnInfo &, int) override {
    bleConnected = false;
    bleDropped = true;
    NimBLEDevice::startAdvertising();
  }
};

void startBle() {
  NimBLEDevice::init(BLE_NAME);
  NimBLEDevice::setMTU(517);
  NimBLEServer *server = NimBLEDevice::createServer();
  server->setCallbacks(new ServerEvents());
  NimBLEService *service = server->createService(BLE_SERVICE);
  service->createCharacteristic(BLE_METRICS, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR, 512)->setCallbacks(new MetricsWrite());
  service->createCharacteristic(BLE_CONFIG, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR, 32)->setCallbacks(new ControlWrite());
  stateChar = service->createCharacteristic(BLE_STATE, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY, 1);
  stateChar->setValue(&screenIndex, 1);
  service->start();
  NimBLEAdvertising *adv = NimBLEDevice::getAdvertising();
  adv->setName(BLE_NAME);
  adv->addServiceUUID(BLE_SERVICE);
  adv->enableScanResponse(true);
  adv->start();
}

// USB serial: 0xA5, 16-bit little-endian length, packet.
void pollSerial() {
  static uint8_t buf[512];
  static size_t want = 0, have = 0;
  static uint8_t stage = 0;  // 0 sync, 1 len lo, 2 len hi, 3 body
  while (Serial.available()) {
    uint8_t b = Serial.read();
    switch (stage) {
      case 0: if (b == SERIAL_SYNC) stage = 1; break;
      case 1: want = b; stage = 2; break;
      case 2:
        want |= size_t(b) << 8; have = 0;
        stage = want > 0 && want <= sizeof(buf) ? 3 : 0;
        break;
      case 3:
        buf[have++] = b;
        if (have == want) {
          if (buf[0] == 'M') onMetrics(buf, have);
          else onControl(buf, have);
          stage = 0;
        }
        break;
    }
  }
}

// ---------- Sleep ----------

// Screen, backlight, LCD power and Bluetooth off; KEY wakes it, which restarts the sketch from setup().
void goToSleep() {
  frame.fillSprite(TFT_BLACK);
  frame.pushSprite(0, 0);
  analogWrite(PIN_BACKLIGHT, 0);
  tft.writecommand(TFT_DISPOFF);
  tft.writecommand(TFT_SLPIN);
  // A button still down would wake it straight away.
  while (digitalRead(PIN_KEY) == LOW || digitalRead(PIN_BOOT) == LOW) delay(10);
  delay(50);
  NimBLEDevice::deinit(true);
  Serial.println("SLEEP");
  Serial.flush();
  digitalWrite(PIN_POWER_ON, LOW);
  gpio_hold_en((gpio_num_t)PIN_POWER_ON);
  gpio_hold_en((gpio_num_t)PIN_BACKLIGHT);
  gpio_deep_sleep_hold_en();
  rtc_gpio_pullup_en((gpio_num_t)PIN_KEY);
  rtc_gpio_pulldown_dis((gpio_num_t)PIN_KEY);
  esp_sleep_enable_ext0_wakeup((gpio_num_t)PIN_KEY, 0);
  esp_deep_sleep_start();
}

void checkSleep(uint32_t now) {
  bool alone = !bleConnected && now - lastPacket > SLEEP_ALONE_MS;
  bool stoppedLong = stoppedSince && now - stoppedSince > SLEEP_STOPPED_MS;
  if (alone || stoppedLong) goToSleep();
}

// ---------- Setup and loop ----------

void setup() {
  // Undo what goToSleep() latched.
  gpio_hold_dis((gpio_num_t)PIN_POWER_ON);
  gpio_hold_dis((gpio_num_t)PIN_BACKLIGHT);
  gpio_deep_sleep_hold_dis();
  if (esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_EXT0) rtc_gpio_deinit((gpio_num_t)PIN_KEY);
  pinMode(PIN_POWER_ON, OUTPUT);
  digitalWrite(PIN_POWER_ON, HIGH);
  pinMode(PIN_BOOT, INPUT_PULLUP);
  pinMode(PIN_KEY, INPUT_PULLUP);
  Serial.begin(115200);

  tft.init();
  tft.setRotation(1);
  tft.fillScreen(TFT_BLACK);
  frame.setColorDepth(16);
  frame.createSprite(W, H);
  applyBacklight();
  startBle();
  lastPacket = millis();
  // The KEY press that woke it is not also a "previous screen".
  if (digitalRead(PIN_KEY) == LOW) { keyButton.down = true; keyButton.held = true; }
}

void loop() {
  // Take what BLE delivered, outside its task.
  uint8_t local[512];
  size_t n = 0, cn = 0;
  uint8_t control[32];
  portENTER_CRITICAL(&inboxLock);
  if (inboxLen) { n = inboxLen; memcpy(local, inbox, n); inboxLen = 0; }
  if (controlLen) { cn = controlLen; memcpy(control, controlBox, cn); controlLen = 0; }
  portEXIT_CRITICAL(&inboxLock);
  if (cn) onControl(control, cn);
  if (n) onMetrics(local, n);
  pollSerial();

  bootButton.poll([] { turn(1); }, nullptr);
  keyButton.poll([] { turn(-1); }, goToSleep);

  uint32_t now = millis();
  // The page went away (tab closed, out of range): forget its last frame and wait, as after power-on.
  if (bleDropped) {
    bleDropped = false;
    packet = Packet();
    popUntil = 0;
    lastAge = 255;
    stoppedSince = 0;
    dirty = true;
  }
  checkSleep(now);
  if (config.cycleSeconds && now - lastTurn >= config.cycleSeconds * 1000UL) {
    screenIndex = (screenIndex + 1) % config.screenCount;
    lastTurn = now;
    dirty = true;
    announceScreen();
  }
  // Pop-ups end and the backlight dims on their own; redraw at least 5 times a second for that.
  if (dirty || now - lastDraw > 200) {
    applyBacklight();
    const Palette &pal = config.paper ? PAPER : NIGHT;
    Gfx g(frame, pal);
    uint8_t s = currentScreen();
    String page = "";
    if (config.screenCount > 1) {
      int pos = 0;
      for (int i = 0; i < config.screenCount; i++) if (config.screens[i] == s) pos = i;
      page = String(pos + 1) + "/" + String(config.screenCount);
    }
    drawScreen(g, s, packet, page, config.portrait);
    frame.pushSprite(0, 0);
    lastDraw = now;
    dirty = false;
  }
  delay(5);
}

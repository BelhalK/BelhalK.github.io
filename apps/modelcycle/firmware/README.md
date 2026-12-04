# Desk display firmware (LILYGO T-Display-S3)

`modelcycle_display/` shows the four loop metrics on the T-Display-S3 (ESP32-S3, ST7789 1.9", 320 x 170).
The studio works them out; `belhal.com/modelcycle/display.html` sends them to the board over
Bluetooth LE (or USB serial) and shows a simulator drawn by the same layout code.

## Files
- `protocol.h`: the packets. Mirrors `src/lib/displayProtocol.ts`.
- `screens.h`: the eight screens. Mirrors `src/display/render.ts` line for line (same coordinates and fonts).
- `modelcycle_display.ino`: BLE, USB serial, buttons, backlight. Mirrors `src/display/device.ts`.

Change a screen in both `render.ts` and `screens.h`, and the simulator stays true to the board.

## Build (Arduino IDE 2)
1. Boards Manager: **esp32 by Espressif**. Board **ESP32S3 Dev Module**; USB CDC On Boot **Enabled**;
   PSRAM **OPI PSRAM**; Flash Size **16MB**.
2. Libraries:
   - **TFT_eSPI**. In its `User_Setup_Select.h`, comment out the default and enable
     `#include <User_Setups/Setup206_LilyGo_T_Display_S3.h>`. If it fails to compile on esp32 core 3.x,
     use the TFT_eSPI copy in LilyGo's `T-Display-S3` repo (`lib/`), which is patched for it.
   - **NimBLE-Arduino** 2.x.
3. Open `modelcycle_display/modelcycle_display.ino`, Upload. If the upload does not start, hold BOOT,
   tap RST, let go of BOOT, and upload again.

Not compiled on the VPS (no ESP32 toolchain there); the first build on the Mac may need small fixes for library versions.

## Use
- Open the studio and `display.html` in Chrome on the Mac, press **Connect display**, pick `MC Display`.
- BOOT (IO0): next screen. KEY (IO14): previous screen; hold it 1.5 s to switch off (deep sleep).
- Switched off or asleep, press KEY to wake it, then reconnect from the page.
- It goes to sleep on its own after 2 minutes with no page connected (page closed, Mac asleep, out of range),
  or 10 minutes with the loop stopped. It dims after 30 s stopped. Times are at the top of the sketch.
- Screens, order, colours, brightness, auto-cycling and the live-note pop-up are set on the page and
  sent to the board on connect and on every change. The board keeps them until it restarts.

## Battery
The socket is JST 1.25 mm 2-pin. A battery with a JST PH 2.0 plug needs an adapter. Check polarity
(red = + at the BAT marking) before connecting. About 60-100 mA with BLE and backlight; a lower brightness
on the page stretches it.
Deep sleep is not zero: the board's regulator and battery divider still draw a little (well under 1 mA,
so weeks rather than a day). For storage, or for a true off, put a small slide switch in the battery's + lead.

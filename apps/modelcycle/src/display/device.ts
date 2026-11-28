// The board's own behaviour, so the simulator acts like it: which screen is up, what the
// two buttons do, the live-note pop-up, auto cycling and dimming. The firmware's loop()
// does the same; keep them in step.

import type { DisplayConfig, Packet, ScreenId } from '@/lib/displayProtocol';

/** How long an incoming FM-1 note takes over the screen. */
export const POP_MS = 2500;
/** Stopped this long, the backlight drops to a quarter. */
export const DIM_AFTER_MS = 30000;

export class DeviceModel {
  index = 0;
  private popUntil = 0;
  private lastAge = 255;
  private lastTurn = 0;
  private stoppedSince = 0;

  current(config: DisplayConfig, now: number): ScreenId {
    if (this.popUntil > now && config.screens.includes('live')) return 'live';
    return config.screens[this.index % config.screens.length] ?? 'grid';
  }

  /** BOOT (IO0): next screen. */
  next(config: DisplayConfig, now: number) {
    this.popUntil = 0;
    this.index = (this.index + 1) % config.screens.length;
    this.lastTurn = now;
  }

  /** KEY (IO14): previous screen. */
  prev(config: DisplayConfig, now: number) {
    this.popUntil = 0;
    this.index = (this.index - 1 + config.screens.length) % config.screens.length;
    this.lastTurn = now;
  }

  show(config: DisplayConfig, id: ScreenId, now: number) {
    const i = config.screens.indexOf(id);
    if (i >= 0) this.index = i;
    this.popUntil = 0;
    this.lastTurn = now;
  }

  onPacket(config: DisplayConfig, d: Packet, now: number) {
    // A new note restarts its age at zero.
    const age = d.note?.ageDs ?? 255;
    if (config.popLive && d.note && age < this.lastAge && age <= 2) this.popUntil = now + POP_MS;
    this.lastAge = age;
    if (d.playing) this.stoppedSince = 0;
    else if (!this.stoppedSince) this.stoppedSince = now;
  }

  tick(config: DisplayConfig, now: number) {
    if (this.index >= config.screens.length) this.index = 0;
    if (config.cycleSeconds > 0 && now - this.lastTurn >= config.cycleSeconds * 1000) {
      this.index = (this.index + 1) % config.screens.length;
      this.lastTurn = now;
    }
  }

  /** Backlight, 0-255. */
  brightness(config: DisplayConfig, now: number) {
    const dim = config.dimWhenStopped && this.stoppedSince && now - this.stoppedSince > DIM_AFTER_MS;
    return dim ? Math.round(config.brightness / 4) : config.brightness;
  }
}

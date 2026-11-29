import { create } from 'zustand';
import { BLE_CONFIG, BLE_METRICS, BLE_NAME, BLE_SERVICE, BLE_STATE, serialFrame } from '@/lib/displayProtocol';

export type LinkKind = 'ble' | 'serial';
export type LinkStatus = 'idle' | 'connecting' | 'connected' | 'lost' | 'error';

type LinkState = {
  kind: LinkKind | null;
  status: LinkStatus;
  name: string | null;
  error: string | null;
  /** Packets written since connecting, and bytes in the last one. */
  sent: number;
  lastBytes: number;
  /** The screen the board says it is on, when it has said. */
  boardScreen: number | null;
};

export const useLink = create<LinkState>(() => ({ kind: null, status: 'idle', name: null, error: null, sent: 0, lastBytes: 0, boardScreen: null }));

export const bleSupported = () => !!navigator.bluetooth;
export const serialSupported = () => !!navigator.serial;

/**
 * One link to the board at a time. Writes go one after another; while one is in flight only the
 * newest metrics packet waits, so a slow link drops stale frames instead of falling behind.
 */
class DisplayLink {
  private device: BluetoothDevice | null = null;
  private metricsChar: BluetoothRemoteGATTCharacteristic | null = null;
  private configChar: BluetoothRemoteGATTCharacteristic | null = null;
  private port: SerialPort | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private busy = false;
  private nextMetrics: Uint8Array | null = null;
  /** Config and screen changes: few, and every one counts, so they queue. */
  private control: Uint8Array[] = [];
  /** Called once connected, so the page can send the config and a fresh frame. */
  onConnect: () => void = () => {};

  /**
   * Opens Chrome's Bluetooth chooser. By default it lists only boards running the firmware;
   * `everything` lists every device in range, for a board that advertises under another name.
   */
  async connectBle(everything = false) {
    if (!navigator.bluetooth) return;
    await this.disconnect();
    useLink.setState({ kind: 'ble', status: 'connecting', error: null, sent: 0, boardScreen: null });
    try {
      const device = await navigator.bluetooth.requestDevice(
        everything
          ? { acceptAllDevices: true, optionalServices: [BLE_SERVICE] }
          : { filters: [{ namePrefix: BLE_NAME }, { services: [BLE_SERVICE] }], optionalServices: [BLE_SERVICE] },
      );
      this.device = device;
      device.addEventListener('gattserverdisconnected', this.onBleLost);
      const server = await device.gatt!.connect();
      const service = await server.getPrimaryService(BLE_SERVICE).catch(() => {
        server.disconnect();
        throw new Error(`${device.name ?? 'That device'} is not running the modelcycle display firmware.`);
      });
      this.metricsChar = await service.getCharacteristic(BLE_METRICS);
      this.configChar = await service.getCharacteristic(BLE_CONFIG);
      try {
        const state = await service.getCharacteristic(BLE_STATE);
        state.addEventListener('characteristicvaluechanged', () => {
          const v = state.value;
          if (v && v.byteLength) useLink.setState({ boardScreen: v.getUint8(0) });
        });
        await state.startNotifications();
      } catch {
        // Older firmware without the state characteristic still shows everything.
      }
      useLink.setState({ status: 'connected', name: device.name ?? BLE_NAME });
      this.onConnect();
    } catch (err) {
      const e = err as DOMException;
      // Closing Chrome's chooser is not an error.
      if (e.name === 'NotFoundError' && /cancel/i.test(e.message)) useLink.setState({ kind: null, status: 'idle' });
      else useLink.setState({ status: 'error', error: e.message || String(err) });
      this.device = null;
    }
  }

  private onBleLost = () => {
    this.metricsChar = this.configChar = null;
    if (useLink.getState().status === 'connected') useLink.setState({ status: 'lost' });
  };

  /** After a drop, the same board again without the chooser. */
  async reconnectBle() {
    if (!this.device?.gatt) return this.connectBle();
    const device = this.device;
    useLink.setState({ status: 'connecting', error: null });
    try {
      const server = await device.gatt!.connect();
      const service = await server.getPrimaryService(BLE_SERVICE);
      this.metricsChar = await service.getCharacteristic(BLE_METRICS);
      this.configChar = await service.getCharacteristic(BLE_CONFIG);
      useLink.setState({ status: 'connected' });
      this.onConnect();
    } catch (err) {
      useLink.setState({ status: 'error', error: (err as Error).message });
    }
  }

  async connectSerial() {
    if (!navigator.serial) return;
    await this.disconnect();
    useLink.setState({ kind: 'serial', status: 'connecting', error: null, sent: 0, boardScreen: null });
    try {
      // The ESP32-S3's own USB: Espressif's vendor id.
      const port = await navigator.serial.requestPort({ filters: [{ usbVendorId: 0x303a }] });
      await port.open({ baudRate: 115200 });
      this.port = port;
      this.writer = port.writable!.getWriter();
      useLink.setState({ status: 'connected', name: 'T-Display-S3 (USB)' });
      void this.readSerial(port);
      this.onConnect();
    } catch (err) {
      const e = err as DOMException;
      if (e.name === 'NotFoundError') useLink.setState({ kind: null, status: 'idle' });
      else useLink.setState({ status: 'error', error: e.message || String(err) });
    }
  }

  /** The board prints "PAGE n" when its buttons change screen. */
  private async readSerial(port: SerialPort) {
    const reader = port.readable?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const m = /^PAGE (\d+)/.exec(line.trim());
          if (m) useLink.setState({ boardScreen: Number(m[1]) });
        }
      }
    } catch {
      if (this.port === port) useLink.setState({ status: 'lost' });
    } finally {
      reader.releaseLock();
    }
  }

  async disconnect() {
    const { device, port, writer } = this;
    this.device = null;
    this.metricsChar = this.configChar = null;
    this.port = null;
    this.writer = null;
    if (device) {
      device.removeEventListener('gattserverdisconnected', this.onBleLost);
      device.gatt?.disconnect();
    }
    if (port) {
      try {
        writer?.releaseLock();
        await port.close();
      } catch {
        // Already gone with the cable.
      }
    }
    useLink.setState({ kind: null, status: 'idle', name: null, boardScreen: null });
  }

  sendMetrics(packet: Uint8Array) {
    this.nextMetrics = packet;
    void this.pump();
  }

  sendConfig(packet: Uint8Array) {
    // A newer config replaces one still waiting.
    this.control = this.control.filter((p) => p[0] !== packet[0]);
    this.control.push(packet);
    void this.pump();
  }

  private async pump() {
    if (this.busy || useLink.getState().status !== 'connected') return;
    this.busy = true;
    try {
      while (this.control.length || this.nextMetrics) {
        const isConfig = this.control.length > 0;
        const packet = isConfig ? this.control.shift()! : this.nextMetrics!;
        if (!isConfig) this.nextMetrics = null;
        if (this.writer) await this.writer.write(serialFrame(packet));
        else {
          const ch = isConfig ? this.configChar : this.metricsChar;
          if (!ch) break;
          await ch.writeValueWithResponse(packet as Uint8Array<ArrayBuffer>);
        }
        useLink.setState((s) => ({ sent: s.sent + 1, lastBytes: packet.length }));
      }
    } catch (err) {
      useLink.setState({ status: 'error', error: (err as Error).message });
    } finally {
      this.busy = false;
    }
  }
}

export const link = new DisplayLink();

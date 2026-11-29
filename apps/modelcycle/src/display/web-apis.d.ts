// The small part of Web Bluetooth and Web Serial the display page uses. Chrome has both;
// TypeScript's DOM library has neither yet.

interface BluetoothRemoteGATTCharacteristic extends EventTarget {
  readonly value?: DataView;
  writeValueWithResponse(value: BufferSource): Promise<void>;
  startNotifications(): Promise<BluetoothRemoteGATTCharacteristic>;
}
interface BluetoothRemoteGATTService {
  getCharacteristic(uuid: string): Promise<BluetoothRemoteGATTCharacteristic>;
}
interface BluetoothRemoteGATTServer {
  readonly connected: boolean;
  connect(): Promise<BluetoothRemoteGATTServer>;
  disconnect(): void;
  getPrimaryService(uuid: string): Promise<BluetoothRemoteGATTService>;
}
interface BluetoothDevice extends EventTarget {
  readonly name?: string;
  readonly gatt?: BluetoothRemoteGATTServer;
}
interface Bluetooth {
  getAvailability(): Promise<boolean>;
  requestDevice(options: { filters?: { name?: string; namePrefix?: string; services?: string[] }[]; acceptAllDevices?: boolean; optionalServices?: string[] }): Promise<BluetoothDevice>;
}

interface SerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
}
interface Serial {
  requestPort(options?: { filters?: { usbVendorId?: number }[] }): Promise<SerialPort>;
}

interface Navigator {
  readonly bluetooth?: Bluetooth;
  readonly serial?: Serial;
}

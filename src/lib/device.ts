// De geheime apparaatcode staat alleen op dit apparaat (gezinstablet).
const KEY = "nestmundo.device";

export interface DeviceInfo { token: string; familyId: string; name: string }

export function getDevice(): DeviceInfo | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DeviceInfo) : null;
  } catch {
    return null;
  }
}
export function setDevice(d: DeviceInfo) {
  localStorage.setItem(KEY, JSON.stringify(d));
}
export function clearDevice() {
  localStorage.removeItem(KEY);
}

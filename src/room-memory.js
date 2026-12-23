import { newKey } from './net.js';

// The tab remembers its room through a refresh; the browser remembers it if the tab is closed.
const KEEP = 6 * 3600_000;

export const seatKey = () => (sessionStorage.wlKey ||= newKey());

export function remember(code) {
  sessionStorage.wlRoom = code;
  localStorage.wlRoom = JSON.stringify({ code, key: seatKey(), at: Date.now() });
}

export function forget() {
  delete sessionStorage.wlRoom;
  delete localStorage.wlRoom;
}

export function lastRoom() {
  try {
    const room = JSON.parse(localStorage.wlRoom);
    return Date.now() - room.at < KEEP && /^[A-Z2-9]{6}$/.test(room.code) ? room : null;
  } catch {
    return null;
  }
}

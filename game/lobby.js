import { CASH_OPTIONS, PCOLORS, RULES, TOKENS } from './data.js';

// The waiting room: who sits where and which rules are on. Used by the browser for games
// on one screen and by the server for online rooms, so both follow the same limits.
export const MAX_SEATS = 6;
const BOTS = ['Biscuit', 'Tuk-Tuk', 'Captain Fern', 'Marmalade', 'Zephyr', 'Pebble'];

export const newOptions = () => ({
  cash: 1500,
  rules: Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, r.on])),
});

// Drops control characters, markup and invisible direction marks that could disguise a name.
export const cleanName = (s, fallback = 'Player') =>
  (typeof s === 'string' ? s : '')
    .slice(0, 200)
    .replace(/[\p{C}<>]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 14)
    .trim()
    .replace(/[\ud800-\udbff]$/, '') || fallback;

function uniqueName(seats, name, self) {
  const taken = n => seats.some(s => s !== self && s.name.toLowerCase() === n.toLowerCase());
  if (!taken(name)) return name;
  for (let k = 2; ; k++) {
    const next = `${name.slice(0, 12)} ${k}`;
    if (!taken(next)) return next;
  }
}

export function addSeat(room, kind, name) {
  const { seats } = room;
  if (seats.length >= MAX_SEATS) return null;
  const free = (list, key) => list.find(v => !seats.some(s => s[key] === v));
  const seat = {
    kind,
    name: uniqueName(seats, kind === 'bot' ? free(BOTS, 'name') || 'Bot' : cleanName(name)),
    token: free(TOKENS, 'token'),
    color: free(PCOLORS, 'color'),
  };
  seats.push(seat);
  return seat;
}

export function changeLook(room, seat, { token, name }) {
  if (TOKENS.includes(token) && !room.seats.some(s => s !== seat && s.token === token)) seat.token = token;
  if (name !== undefined) seat.name = uniqueName(room.seats, cleanName(name, seat.name), seat);
}

export function changeRule(room, rule, on) {
  if (Object.hasOwn(RULES, rule) && typeof on === 'boolean') room.opts.rules[rule] = on;
}

export function changeCash(room, cash) {
  if (CASH_OPTIONS.includes(cash)) room.opts.cash = cash;
}

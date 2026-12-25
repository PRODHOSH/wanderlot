// Drawn icons shared by every screen. Houses are green and hotels red so they read at a glance.
export const HOUSE =
  '<svg class="pc house" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 11 8 5.500l5.500 5.500v10.500h-11z" fill="#1fa055"/><path d="M13.500 11 21.500 9v9.500l-8 3z" fill="#127038"/><path d="M8 5.500 16.500 3.500l6.500 6-9 2.500z" fill="#37c270"/><path d="M8 5.500.800 12.300l1.500.700L8 7.500l5.700 5.500 1-1z" fill="#0f5f30"/><path d="M6 15.500h4v6H6z" fill="#0f5f30"/></svg>';
export const HOTEL =
  '<svg class="pc hotel" viewBox="0 0 32 24" aria-hidden="true"><path d="M2 10.500 6.500 5 11 10.500v11H2z" fill="#a81a13"/><path d="M11 10.500h19v11H11z" fill="#df3126"/><path d="M6.500 5H26l5.500 6H11z" fill="#f4594c"/><path d="M22 2h3.500v5H22z" fill="#a81a13"/><path d="M13.500 13h3v3h-3zm5.500 0h3v3h-3zm5.500 0h3v3h-3zm-11 5h3v2h-3zm11 0h3v2h-3zM19 17.500h3v4h-3z" fill="#ffe3df"/></svg>';
// Clay pictures that belong to the logo. A space that is no city shows one of these instead of a flag.
export const clay = n => `<img class="clay" src="./icons/${n}.webp" alt="">`;
const OF = {
  airport: 'plane',
  bolt: 'bolt',
  drop: 'drop',
  surprise: 'gift',
  treasure: 'chest',
  tax: 'tax',
  start: 'start',
  prison: 'prison',
  vacation: 'beach',
  goprison: 'whistle',
};
export const iconOf = sp => `./icons/${OF[sp.icon || sp.kind]}.webp`;
export const pieces = l => (l === 5 ? HOTEL : HOUSE.repeat(l || 0));

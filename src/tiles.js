import { DISTRICTS } from '../game/data.js';
// Hand-drawn canvas art for every space. Units are world units (w x d).
const P = (x, pts) => {
    x.beginPath();
    pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
    x.closePath();
  },
  circ = (x, a, b, r) => {
    x.beginPath();
    x.arc(a, b, r, 0, 7);
  };
const urls = {},
  paint = (k, n, fn) =>
    (urls[k] ||= (() => {
      const c = document.createElement('canvas');
      c.width = c.height = n;
      fn(c.getContext('2d'));
      return c.toDataURL();
    })());
export const flagUrl = d => paint('f' + d, 96, x => flag(x, d, 48, 48, 44));
// Colours for the spaces that belong to no country
export const INKS = {
  airport: '#4a5578',
  bolt: '#e0a100',
  drop: '#1590c4',
  surprise: '#ff6b4a',
  treasure: '#1590c4',
  tax: '#8d86ab',
  start: '#2dbe7e',
  prison: '#4a5578',
  vacation: '#ff6b4a',
  goprison: '#e0a100',
};
export const KIND = INKS;
const text = (x, s, y, size, color, w, cx, font = '"Onest Variable"') => {
  x.fillStyle = color;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const words = s.split(' '),
    lines = [''];
  x.font = `600 100px ${font}`;
  const W = (w / size) * 100;
  for (const q of words) {
    const t = (lines.at(-1) + ' ' + q).trim();
    if (x.measureText(t).width > W && lines.at(-1)) lines.push(q);
    else lines[lines.length - 1] = t;
  }
  lines.forEach((l, i) => {
    x.save();
    x.translate(cx, y + (i - (lines.length - 1) / 2) * size * 1.05);
    const m = Math.min(1, W / x.measureText(l).width);
    x.scale((size / 100) * m, (size / 100) * m);
    x.fillText(l, 0, 0);
    x.restore();
  });
};

// Simplified round flags, drawn rather than downloaded
export function flag(x, d, cx, cy, r) {
  x.save();
  circ(x, cx, cy, r);
  x.clip();
  x.translate(cx - r, cy - r);
  x.scale(r * 2, r * 2);
  const F = (c, a, b, w, h) => {
      x.fillStyle = c;
      x.fillRect(a, b, w, h);
    },
    star = (X, Y, R, c) => {
      x.fillStyle = c;
      P(
        x,
        Array.from({ length: 10 }, (_, i) => [
          X + Math.sin((i * Math.PI) / 5) * (i % 2 ? R * 0.4 : R),
          Y - Math.cos((i * Math.PI) / 5) * (i % 2 ? R * 0.4 : R),
        ]),
      );
      x.fill();
    };
  if (d === 'brazil') {
    F('#009739', 0, 0, 1, 1);
    x.fillStyle = '#fedd00';
    P(x, [
      [0.5, 0.14],
      [0.93, 0.5],
      [0.5, 0.86],
      [0.07, 0.5],
    ]);
    x.fill();
    x.fillStyle = '#012169';
    circ(x, 0.5, 0.5, 0.19);
    x.fill();
    x.strokeStyle = '#fff';
    x.lineWidth = 0.035;
    x.beginPath();
    x.arc(0.45, 0.82, 0.33, -1.95, -0.98);
    x.stroke();
  }
  if (d === 'israel') {
    F('#fff', 0, 0, 1, 1);
    F('#0038b8', 0, 0.14, 1, 0.13);
    F('#0038b8', 0, 0.73, 1, 0.13);
    x.strokeStyle = '#0038b8';
    x.lineWidth = 0.032;
    for (const q of [0, Math.PI]) {
      P(
        x,
        [0, 1, 2].map(i => [0.5 + Math.sin(q + i * 2.0944) * 0.17, 0.5 - Math.cos(q + i * 2.0944) * 0.17]),
      );
      x.stroke();
    }
  }
  if (d === 'italy') {
    F('#009246', 0, 0, 0.34, 1);
    F('#fff', 0.33, 0, 0.34, 1);
    F('#ce2b37', 0.67, 0, 0.34, 1);
  }
  if (d === 'germany') {
    F('#111', 0, 0, 1, 0.34);
    F('#dd0000', 0, 0.33, 1, 0.34);
    F('#ffce00', 0, 0.67, 1, 0.34);
  }
  if (d === 'china') {
    F('#de2910', 0, 0, 1, 1);
    star(0.36, 0.44, 0.19, '#ffde00');
    for (const [a, b] of [
      [0.62, 0.24],
      [0.72, 0.37],
      [0.72, 0.53],
      [0.62, 0.66],
    ])
      star(a, b, 0.065, '#ffde00');
  }
  if (d === 'france') {
    F('#0055a4', 0, 0, 0.34, 1);
    F('#fff', 0.33, 0, 0.34, 1);
    F('#ef4135', 0.67, 0, 0.34, 1);
  }
  if (d === 'uk') {
    F('#012169', 0, 0, 1, 1);
    const L = (c, w, l) => {
        x.strokeStyle = c;
        x.lineWidth = w;
        for (const [a, b, e, f] of l) {
          x.beginPath();
          x.moveTo(a, b);
          x.lineTo(e, f);
          x.stroke();
        }
      },
      X = [
        [0, 0, 1, 1],
        [1, 0, 0, 1],
      ],
      T = [
        [0.5, 0, 0.5, 1],
        [0, 0.5, 1, 0.5],
      ];
    L('#fff', 0.19, X);
    L('#c8102e', 0.07, X);
    L('#fff', 0.31, T);
    L('#c8102e', 0.18, T);
  }
  if (d === 'usa') {
    for (let i = 0; i < 9; i++) F(i % 2 ? '#fff' : '#b22234', 0, i / 9, 1, 1 / 9 + 0.005);
    F('#3c3b6e', 0, 0, 0.56, 5 / 9);
    for (let r = 0; r < 4; r++)
      for (let q = 0; q < 4; q++) star(0.12 + q * 0.12, 0.1 + r * 0.125, 0.04, '#fff');
  }
  x.restore();
  x.lineWidth = r * 0.13;
  x.strokeStyle = '#fff';
  circ(x, cx, cy, r);
  x.stroke();
}
// Where the picture of a space lives. The board and the cards share it.
const slug = s =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace('ø', 'o')
    .replace(/ /g, '-');
export const pic = sp => `./places/${slug(sp.name)}.webp`;
// The print on a 3D space: white card, a colour band towards the city, a flag or clay icon, a name and a price.
// `img` is the clay icon; until it has loaded the space is already readable without it.
export function drawTile(x, sp, w, d, img) {
  const D = DISTRICTS[sp.district],
    cx = w / 2,
    corner = w > 3.5,
    name = sp.name.replace(' Airport', '').replace(' Company', '');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, w, d);
  if (corner) {
    if (img) x.drawImage(img, cx - 1.05, 0.42, 2.1, 2.1);
    text(x, name, 3.12, 0.5, '#1d1a2b', w - 0.6, cx, '"Fredoka Variable"');
    return;
  }
  if (D) {
    x.fillStyle = D.color;
    x.fillRect(0, 0, w, 0.92);
    flag(x, sp.district, cx, 1.62, 0.42);
  } else if (img) x.drawImage(img, cx - 0.72, 0.62, 1.44, 1.44);
  text(x, name, 2.5, 0.44, '#1d1a2b', w - 0.24, cx, '"Fredoka Variable"');
  const fee = sp.price || sp.flat;
  if (fee) text(x, '$' + fee, 3.32, 0.38, '#67627a', w, cx, '"Fredoka Variable"');
}

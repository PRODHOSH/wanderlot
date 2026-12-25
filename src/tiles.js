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
export const GLYPH = {
  airport(x) {
    x.save();
    x.rotate(0.78);
    x.beginPath();
    x.ellipse(0, 0, 0.12, 0.8, 0, 0, 7);
    x.fill();
    P(x, [
      [0, -0.25],
      [0.8, 0.2],
      [0.8, 0.38],
      [0, 0.14],
      [-0.8, 0.38],
      [-0.8, 0.2],
    ]);
    x.fill();
    P(x, [
      [0, 0.45],
      [0.3, 0.68],
      [0.3, 0.8],
      [0, 0.7],
      [-0.3, 0.8],
      [-0.3, 0.68],
    ]);
    x.fill();
    x.restore();
  },
  bolt(x) {
    P(x, [
      [0.12, -0.8],
      [-0.45, 0.1],
      [-0.05, 0.1],
      [-0.15, 0.8],
      [0.45, -0.15],
      [0.05, -0.15],
    ]);
    x.fill();
  },
  drop(x) {
    x.beginPath();
    x.moveTo(0, -0.75);
    x.bezierCurveTo(0.15, -0.35, 0.5, 0, 0.5, 0.28);
    x.arc(0, 0.28, 0.5, 0, Math.PI);
    x.bezierCurveTo(-0.5, 0, -0.15, -0.35, 0, -0.75);
    x.fill();
  },
  surprise(x) {
    x.beginPath();
    x.roundRect(-0.62, -0.05, 1.24, 0.8, 0.08);
    x.fill();
    x.beginPath();
    x.roundRect(-0.72, -0.34, 1.44, 0.3, 0.07);
    x.fill();
    x.lineWidth = 0.12;
    for (const s of [-1, 1]) {
      x.beginPath();
      x.ellipse(s * 0.24, -0.52, 0.24, 0.15, s * -0.45, 0, 7);
      x.stroke();
    }
    x.save();
    x.fillStyle = '#1c2e39';
    x.fillRect(-0.1, -0.34, 0.2, 1.09);
    x.restore();
  },
  treasure(x) {
    x.beginPath();
    x.moveTo(-0.72, -0.08);
    x.lineTo(-0.72, -0.2);
    x.bezierCurveTo(-0.72, -0.72, 0.72, -0.72, 0.72, -0.2);
    x.lineTo(0.72, -0.08);
    x.closePath();
    x.fill();
    x.beginPath();
    x.roundRect(-0.72, 0.02, 1.44, 0.62, 0.07);
    x.fill();
    x.save();
    x.fillStyle = '#1c2e39';
    x.beginPath();
    x.roundRect(-0.16, -0.16, 0.32, 0.4, 0.07);
    x.fill();
    x.restore();
    circ(x, 0, 0.02, 0.07);
    x.fill();
  },
  tax(x) {
    x.beginPath();
    x.roundRect(-0.68, -0.3, 1.36, 0.95, 0.12);
    x.fill();
    x.lineWidth = 0.1;
    x.beginPath();
    x.roundRect(-0.26, -0.56, 0.52, 0.3, 0.08);
    x.stroke();
    x.save();
    x.fillStyle = '#1c2e39';
    x.translate(0.05, 0.16);
    x.rotate(-0.2);
    x.beginPath();
    x.roundRect(-0.4, -0.2, 0.8, 0.4, 0.06);
    x.fill();
    x.restore();
  },
  start(x) {
    x.lineWidth = 0.16;
    x.beginPath();
    x.moveTo(-0.24, -0.4);
    x.lineTo(-0.24, -0.68);
    x.arcTo(-0.24, -0.84, 0, -0.84, 0.16);
    x.arcTo(0.24, -0.84, 0.24, -0.6, 0.16);
    x.lineTo(0.24, -0.4);
    x.stroke();
    x.lineJoin = 'round';
    x.lineWidth = 0.12;
    P(x, [
      [0, -0.56],
      [0.74, 0.02],
      [0.74, 0.62],
      [-0.74, 0.62],
      [-0.74, 0.02],
    ]);
    x.fill();
    x.stroke();
    for (const s of [-1, 1]) {
      circ(x, s * 0.42, 0.76, 0.12);
      x.fill();
    }
    x.save();
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.roundRect(-0.16, 0.16, 0.32, 0.54, [0.16, 0.16, 0, 0]);
    x.fill();
    x.restore();
  },
  prison(x) {
    x.lineWidth = 0.11;
    x.strokeRect(-0.7, -0.65, 1.4, 1.3);
    for (const a of [-0.42, -0.14, 0.14, 0.42]) x.fillRect(a - 0.045, -0.65, 0.09, 1.3);
    x.fillRect(-0.7, -0.05, 1.4, 0.1);
  },
  vacation(x) {
    x.save();
    x.rotate(0.16);
    x.beginPath();
    x.arc(0, -0.05, 0.78, Math.PI, 0);
    x.fill();
    x.fillRect(-0.04, -0.1, 0.08, 0.9);
    x.fillStyle = 'rgba(217,91,67,.55)';
    for (const q of [-0.52, 0]) {
      x.beginPath();
      x.moveTo(0, -0.83);
      x.quadraticCurveTo(q, -0.5, q, -0.05);
      x.lineTo(q + 0.26, -0.05);
      x.quadraticCurveTo(q + 0.26, -0.5, 0, -0.83);
      x.fill();
    }
    x.restore();
    x.beginPath();
    x.ellipse(-0.1, 0.8, 0.85, 0.13, 0, 0, 7);
    x.fill();
  },
  goprison(x) {
    x.lineWidth = 0.13;
    for (const s of [-1, 1]) {
      circ(x, s * 0.45, 0.22, 0.3);
      x.stroke();
    }
    x.lineWidth = 0.1;
    x.beginPath();
    x.arc(0, 0.05, 0.42, Math.PI * 1.15, Math.PI * 1.85);
    x.stroke();
  },
};
export function glyph(x, name, cx, cy, k, color) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const q = c.getContext('2d');
  q.translate(128, 128);
  q.scale(120, 120);
  q.fillStyle = q.strokeStyle = color;
  GLYPH[name](q);
  x.drawImage(c, cx - k, cy - k, k * 2, k * 2);
}
const urls = {},
  paint = (k, n, fn) =>
    (urls[k] ||= (() => {
      const c = document.createElement('canvas');
      c.width = c.height = n;
      fn(c.getContext('2d'));
      return c.toDataURL();
    })());
export const flagUrl = d => paint('f' + d, 96, x => flag(x, d, 48, 48, 44));
export const KIND = {
  surprise: '#b3a4f7',
  treasure: '#e9b949',
  airport: '#8cc8ee',
  tax: '#f08fa2',
  start: '#4bd3a2',
  prison: '#a9bcc8',
  vacation: '#5fc9ee',
  goprison: '#f08470',
  bolt: '#f5c651',
  drop: '#64baf2',
};
export const glyphUrl = (sp, color) => {
  const k = sp.icon || sp.kind;
  return paint(k + (color || ''), 128, x => glyph(x, k, 64, 64, 60, color || KIND[k]));
};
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
const shade = (color, k) => {
  const n = parseInt(color.slice(1), 16),
    to = [13, 30, 42],
    mix = (v, i) => Math.round(v * (1 - k) + to[i] * k);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map(mix).join(',')})`;
};
const DUTY = {
  airport: '#2f6f9f',
  bolt: '#a8741a',
  drop: '#2577a8',
  surprise: '#6a55c9',
  treasure: '#b27a14',
  tax: '#a84a5f',
};
// Fills a box with a picture without stretching it
function cover(x, img, X, Y, W, H) {
  const k = Math.max(W / img.width, H / img.height),
    w = W / k,
    h = H / k;
  x.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, X, Y, W, H);
}
// Paper with a row of half-moon bites along every edge, like a postage stamp
function stamp(x, X, Y, W, H, bite, color) {
  x.save();
  x.shadowColor = 'rgba(0,0,0,.35)';
  x.shadowBlur = 14;
  x.shadowOffsetY = 5;
  const nx = Math.round(W / (bite * 3)),
    ny = Math.round(H / (bite * 3)),
    sx = W / nx,
    sy = H / ny;
  x.beginPath();
  x.moveTo(X, Y);
  for (let i = 0; i < nx; i++) x.arc(X + (i + 0.5) * sx, Y, bite, Math.PI, 0, true);
  x.lineTo(X + W, Y);
  for (let i = 0; i < ny; i++) x.arc(X + W, Y + (i + 0.5) * sy, bite, -Math.PI / 2, Math.PI / 2, true);
  x.lineTo(X + W, Y + H);
  for (let i = nx - 1; i >= 0; i--) x.arc(X + (i + 0.5) * sx, Y + H, bite, 0, Math.PI, true);
  x.lineTo(X, Y + H);
  for (let i = ny - 1; i >= 0; i--) x.arc(X, Y + (i + 0.5) * sy, bite, Math.PI / 2, -Math.PI / 2, true);
  x.closePath();
  x.fillStyle = color;
  x.fill();
  x.restore();
}
// Every space is a travel stamp stuck on its country's colour. Without `img` the paper stays blank,
// so the board is readable before the pictures arrive.
export function drawTile(x, sp, w, d, img) {
  const D = DISTRICTS[sp.district],
    cx = w / 2,
    k = sp.icon || sp.kind;
  if (w > 3.5) {
    x.fillStyle = '#17323f';
    x.fillRect(0, 0, w, d);
    stamp(x, 0.2, 0.2, w - 0.4, d - 0.4, 0.075, '#fbf6ea');
    x.fillStyle = '#c9d8dc';
    x.fillRect(0.42, 0.42, w - 0.84, 2.36);
    if (img) cover(x, img, 0.42, 0.42, w - 0.84, 2.36);
    text(x, sp.name, 3.2, 0.52, '#17323f', w - 0.9, cx, '"Bagel Fat One"');
    return;
  }
  const base = D ? D.color : DUTY[k];
  x.fillStyle = shade(base, 0.16);
  x.fillRect(0, 0, w, d);
  x.fillStyle = shade(base, 0.42);
  x.fillRect(0, 0, w, 0.6);
  stamp(x, 0.2, 0.74, w - 0.4, 1.72, 0.06, '#fbf6ea');
  x.fillStyle = '#d5e0e2';
  x.fillRect(0.34, 0.88, w - 0.68, 1.44);
  if (img) cover(x, img, 0.34, 0.88, w - 0.68, 1.44);
  D ? flag(x, sp.district, w - 0.46, 2.4, 0.23) : glyph(x, k, w - 0.48, 0.32, 0.24, '#fff');
  text(x, sp.name, 2.95, 0.38, '#ffffff', w - 0.26, cx);
  const fee = sp.price ? '$' + sp.price : sp.pct ? sp.pct + '%' : sp.flat ? '$' + sp.flat : '';
  if (fee) text(x, fee, 3.68, 0.36, 'rgba(255,255,255,.86)', w, cx);
}

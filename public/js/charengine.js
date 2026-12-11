// Pure (DOM-free) GBA-style pixel character engine.
// Shapes are rasterised into masks, then painted with automatic coloured outlines
// and 3-tone cel shading (light top-left / dark bottom-right), like Summon Night GBA sprites.

export const W = 32;
export const H = 40;
const idx = (x, y) => y * W + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

// ---------- colour helpers ----------
export function hexToRgb(h) {
  const n = parseInt(String(h || '#cccccc').replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function tones(base, o = {}) {
  const darkTo = o.darkTo || '#4b2a63';
  return {
    base,
    light: mix(base, o.lightTo || '#fff3cf', o.lt ?? 0.4),
    dark: mix(base, darkTo, o.dt ?? 0.34),
    outline: mix(base, o.outTo || '#2a130d', o.ot ?? 0.76),
  };
}
function skinTones(a) {
  const s = a.skin || '#f6d2b5';
  return {
    base: s,
    light: mix(s, '#ffffff', 0.4),
    dark: mix(s, '#d4605a', 0.3),
    outline: mix(s, '#3a1810', 0.7),
  };
}

// ---------- masks & layers ----------
export const newMask = () => new Uint8Array(W * H);
export const newLayer = () => new Array(W * H).fill(null);

export function rect(m, x0, y0, x1, y1, v = 1) {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) if (inb(x, y)) m[idx(x, y)] = v;
  }
}
export function ellipse(m, cx, cy, rx, ry, v = 1, n = 2) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = Math.abs((x + 0.5 - cx) / rx);
      const dy = Math.abs((y + 0.5 - cy) / ry);
      if (Math.pow(dx, n) + Math.pow(dy, n) <= 1) m[idx(x, y)] = v;
    }
  }
}
export function poly(m, pts, v = 1) {
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
        xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let x = Math.ceil(xs[i] - 0.5); x <= Math.floor(xs[i + 1] - 0.5); x++) if (inb(x, y)) m[idx(x, y)] = v;
    }
  }
}
export function line(m, x0, y0, x1, y1, r, v = 1) {
  const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        if (inb(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) m[idx(x, y)] = v;
      }
    }
  }
}
export function disc(m, cx, cy, r, v = 1) { ellipse(m, cx, cy, r, r, v, 2); }

// paint a mask into a layer with outline + bevel shading
export function paint(L, m, o) {
  const { base, light, dark, outline } = o;
  const bevel = o.bevel !== false;
  const depth = o.depth || 1;
  const get = (x, y) => (inb(x, y) ? m[idx(x, y)] : 0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!m[idx(x, y)]) continue;
      let c = base;
      if (bevel) {
        const topEdge = !get(x, y - 1) || (depth > 1 && !get(x, y - 2) && !get(x - 1, y - 1));
        const leftEdge = !get(x - 1, y);
        const botEdge = !get(x, y + 1) || (depth > 1 && !get(x, y + 2));
        const rightEdge = !get(x + 1, y) || (depth > 1 && !get(x + 2, y) && o.wideDark);
        if (topEdge || leftEdge) c = light;
        else if (botEdge || rightEdge) c = dark;
      }
      L[idx(x, y)] = c;
    }
  }
  if (o.noOutline) return;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (m[idx(x, y)] || L[idx(x, y)]) continue;
      if (get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1)) L[idx(x, y)] = outline;
    }
  }
}
export function plot(L, x, y, c) {
  x = Math.round(x); y = Math.round(y);
  if (inb(x, y)) L[idx(x, y)] = c;
}
// draw a 1px line only over already painted (non-outline) pixels - used for strands/gloss
export function scratch(L, x0, y0, x1, y1, color, keepOutline) {
  const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    if (!inb(x, y)) continue;
    const cur = L[idx(x, y)];
    if (cur && cur !== keepOutline) L[idx(x, y)] = color;
  }
}
function stamp(L, rows, x0, y0, pal) {
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const col = pal[rows[r][c]];
      if (col) plot(L, x0 + c, y0 + r, col);
    }
  }
}
function mirrorX(m) {
  const o = newMask();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[idx(W - 1 - x, y)] = m[idx(x, y)];
  return o;
}

export function defaultPose(p = {}) {
  return {
    bodyY: 0, headY: 0, legL: 0, legR: 0, armL: 0, armR: 0,
    sitting: false, expression: 'normal', blinking: false, time: 0,
    ...p,
  };
}

function arm(side, p) {
  const u = side < 0 ? p.armL : p.armR;
  return {
    sx: side < 0 ? 9.6 : 22.4,
    sy: 23.4 + p.bodyY,
    hx: side < 0 ? 8.4 + u * 0.32 : 23.6 - u * 0.32,
    hy: 29.2 + p.bodyY + u * 1.25,
  };
}
function lerpPt(a, t) {
  return [a.sx + (a.hx - a.sx) * t, a.sy + (a.hy - a.sy) * t];
}

// =====================================================================
//  BODY (mannequin base: legs, feet, torso w/ undergarment, neck, arms)
// =====================================================================
export function buildBody(a, p) {
  const L = newLayer();
  const sk = skinTones(a);
  const by = p.bodyY;
  const under = tones('#f1ebe0', { darkTo: '#8d7fa6', dt: 0.3 });

  // neck
  const neck = newMask();
  rect(neck, 14, 20 + by, 17, 22 + by);
  paint(L, neck, { ...sk, bevel: false });

  // legs
  const legs = newMask();
  if (p.sitting) {
    rect(legs, 11, 30 + by, 14, 34);
    rect(legs, 17, 30 + by, 20, 34);
  } else {
    rect(legs, 11, 29 + by, 14, 35 + p.legL);
    rect(legs, 17, 29 + by, 20, 35 + p.legR);
  }
  paint(L, legs, sk);

  // bare feet
  const fy = (lift) => (p.sitting ? 34 : 34 + lift);
  const feetL = newMask(), feetR = newMask();
  rect(feetL, 10, fy(p.legL), 14, fy(p.legL) + 2);
  rect(feetR, 17, fy(p.legR), 21, fy(p.legR) + 2);
  paint(L, feetL, sk);
  paint(L, feetR, sk);

  // torso
  const t = newMask();
  rect(t, 11, 22 + by, 20, 29 + by);
  rect(t, 11, 22 + by, 11, 22 + by, 0);
  rect(t, 20, 22 + by, 20, 22 + by, 0);
  paint(L, t, { ...sk, depth: 2 });
  const u = newMask();
  rect(u, 11, 26 + by, 20, 29 + by);
  paint(L, u, { ...under, noOutline: true, depth: 2 });

  // arms
  for (const side of [-1, 1]) {
    const g = arm(side, p);
    const am = newMask();
    line(am, g.sx, g.sy, g.hx, g.hy, 1.45);
    paint(L, am, sk);
  }
  return L;
}

// =====================================================================
//  HEAD (face skin) + FACE (eyes / mouth / blush)
// =====================================================================
export function buildHead(a, p) {
  const L = newLayer();
  const sk = skinTones(a);
  const hy = p.headY;
  const m = newMask();
  ellipse(m, 16, 14.6 + hy, 8.2, 6.9, 1, 2.5);
  paint(L, m, { ...sk, depth: 2, wideDark: true });
  return L;
}

const EYE_L = ['oooo', 'owee', 'oeee', 'oled', '.edd'];
const EYE_R = ['oooo', 'weeo', 'eeeo', 'delo', 'dde.'];

export function buildFace(a, p) {
  const L = newLayer();
  const sk = skinTones(a);
  const hy = p.headY;
  const eye = a.eyeColor || '#2d4b73';
  const pal = {
    o: '#2a140e',
    w: '#ffffff',
    e: eye,
    l: mix(eye, '#ffffff', 0.5),
    d: mix(eye, '#170d26', 0.55),
    m: '#a2423c',
    r: '#e8606d',
    b: mix(a.skin || '#f6d2b5', '#ff6f7a', 0.5),
    h: '#ff4f81',
    p: '#ffc2d4',
  };
  let ex = p.expression || 'normal';
  if (['sleep', 'zzz'].includes(ex)) ex = 'sleep';
  else if (['laugh', 'cheer', 'happy', 'music'].includes(ex)) ex = 'happy';
  else if (ex === 'sweat' || ex === 'think') ex = 'normal';
  if (p.blinking && ex === 'normal') ex = 'sleep';

  // blush
  stamp(L, ['bbb'], 9, 18 + hy, pal);
  stamp(L, ['bbb'], 20, 18 + hy, pal);

  const ey = 13 + hy;
  if (ex === 'sleep') {
    stamp(L, ['oooo'], 10, ey + 3, pal);
    stamp(L, ['oooo'], 18, ey + 3, pal);
    stamp(L, ['mm'], 15, 19 + hy, pal);
  } else if (ex === 'happy') {
    stamp(L, ['.oo.', 'o..o'], 10, ey + 2, pal);
    stamp(L, ['.oo.', 'o..o'], 18, ey + 2, pal);
    stamp(L, ['mmmm', '.rr.'], 14, 18 + hy, pal);
  } else if (ex === 'shock') {
    const sh = ['oooo', 'owwo', 'odwo', 'owwo', '.oo.'];
    stamp(L, sh, 10, ey, pal);
    stamp(L, sh, 18, ey, pal);
    stamp(L, ['oo', 'oo'], 15, 18 + hy, pal);
  } else if (ex === 'heart') {
    const ht = ['.h.h.', 'hhhhh', '.hhh.', '..h..'];
    stamp(L, ht, 9, ey + 1, pal);
    stamp(L, ht, 18, ey + 1, pal);
    plot(L, 10, ey + 1, pal.p);
    plot(L, 19, ey + 1, pal.p);
    stamp(L, ['mm'], 15, 19 + hy, pal);
  } else if (ex === 'angry') {
    stamp(L, ['.ooo', 'oeee', '.edd'], 10, ey + 1, pal);
    stamp(L, ['ooo.', 'eeeo', 'dde.'], 18, ey + 1, pal);
    stamp(L, ['mmmm'], 14, 19 + hy, pal);
  } else {
    stamp(L, EYE_L, 10, ey, pal);
    stamp(L, EYE_R, 18, ey, pal);
    stamp(L, ['mm'], 15, 19 + hy, pal);
  }
  return L;
}

// =====================================================================
//  OUTFITS  (torso, sleeves, pants, shoes)
// =====================================================================
function shoes(L, p, tn, soleColor) {
  const lift = (v) => (p.sitting ? 0 : v);
  const y0 = (v) => (p.sitting ? 34 : 34 + lift(v));
  const l = newMask(), r = newMask();
  rect(l, 10, y0(p.legL), 14, y0(p.legL) + 2);
  rect(r, 17, y0(p.legR), 21, y0(p.legR) + 2);
  paint(L, l, tn);
  paint(L, r, tn);
  if (soleColor) {
    for (const [m, v] of [[l, p.legL], [r, p.legR]]) {
      const sm = newMask();
      const x0 = m === l ? 10 : 17;
      rect(sm, x0, y0(v) + 2, x0 + 4, y0(v) + 2);
      paint(L, sm, { base: soleColor, light: soleColor, dark: mix(soleColor, '#8d7fa6', 0.4), outline: tn.outline, noOutline: true, bevel: false });
    }
  }
}

function sleeve(L, side, p, tn, reach, cuff) {
  const g = arm(side, p);
  const end = lerpPt(g, reach);
  const m = newMask();
  line(m, g.sx, g.sy, end[0], end[1], 1.55);
  paint(L, m, tn);
  if (cuff) {
    const cm = newMask();
    const c = lerpPt(g, reach - 0.02);
    disc(cm, c[0], c[1], 1.25);
    paint(L, cm, { ...cuff, noOutline: true, bevel: false });
  }
}

export function buildOutfit(a, p) {
  const L = newLayer();
  const by = p.bodyY;
  const style = [0, 1, 2, 3].includes(a.outfitStyle) ? a.outfitStyle : 0;
  const main = tones(a.outfitColor || '#d96b43');
  const acc = tones(a.outfitAccent || '#f5d76e');
  const lg = (v) => (p.sitting ? 34 : 34 + v);

  if (style === 0) {
    // Adventurer jacket + cream shorts + sneakers
    const cream = tones('#f6f0e4', { darkTo: '#8d7fa6' });
    const pants = newMask();
    if (p.sitting) { rect(pants, 11, 30 + by, 14, 33); rect(pants, 17, 30 + by, 20, 33); }
    else { rect(pants, 11, 29 + by, 14, 32 + p.legL); rect(pants, 17, 29 + by, 20, 32 + p.legR); }
    paint(L, pants, cream);
    shoes(L, p, tones(a.outfitColor || '#d96b43', { darkTo: '#5a1f3a' }), '#fbf6ea');
    const t = newMask();
    rect(t, 11, 22 + by, 20, 29 + by);
    rect(t, 11, 22 + by, 11, 22 + by, 0);
    rect(t, 20, 22 + by, 20, 22 + by, 0);
    paint(L, t, { ...main, depth: 2 });
    const zip = newMask(); rect(zip, 15, 23 + by, 16, 28 + by);
    paint(L, zip, { ...cream, noOutline: true });
    const col = newMask(); rect(col, 12, 22 + by, 19, 23 + by);
    paint(L, col, { ...acc, noOutline: true });
    const belt = newMask(); rect(belt, 11, 28 + by, 20, 29 + by);
    paint(L, belt, { ...tones('#5b3a2a'), noOutline: true });
    const bk = newMask(); rect(bk, 15, 28 + by, 16, 29 + by);
    paint(L, bk, { base: '#ffd86b', light: '#fff0a8', dark: '#c9902c', outline: '#000', noOutline: true });
    sleeve(L, -1, p, main, 0.68, acc);
    sleeve(L, 1, p, main, 0.68, acc);
  } else if (style === 1) {
    // Cozy hoodie + dark pants + white sneakers
    const pants = tones('#3a4466', { darkTo: '#1b1633' });
    const pm = newMask();
    if (p.sitting) { rect(pm, 11, 30 + by, 14, 34); rect(pm, 17, 30 + by, 20, 34); }
    else { rect(pm, 11, 29 + by, 14, 34 + p.legL); rect(pm, 17, 29 + by, 20, 34 + p.legR); }
    paint(L, pm, pants);
    shoes(L, p, tones('#f4efe6', { darkTo: '#8d7fa6' }), '#c9bfae');
    const t = newMask();
    rect(t, 10, 22 + by, 21, 30 + by);
    rect(t, 10, 22 + by, 10, 22 + by, 0);
    rect(t, 21, 22 + by, 21, 22 + by, 0);
    paint(L, t, { ...main, depth: 2 });
    const hood = newMask();
    ellipse(hood, 16, 21.4 + by, 6.5, 2.4);
    paint(L, hood, { ...tones(a.outfitColor, { lt: 0.2, dt: 0.4 }) });
    const pocket = newMask(); rect(pocket, 12, 26 + by, 19, 29 + by);
    paint(L, pocket, { base: main.dark, light: main.base, dark: main.dark, outline: main.outline, bevel: false });
    const dr1 = newMask(); rect(dr1, 14, 23 + by, 14, 25 + by);
    const dr2 = newMask(); rect(dr2, 17, 23 + by, 17, 25 + by);
    paint(L, dr1, { ...acc, noOutline: true, bevel: false });
    paint(L, dr2, { ...acc, noOutline: true, bevel: false });
    sleeve(L, -1, p, main, 0.92, main);
    sleeve(L, 1, p, main, 0.92, main);
  } else if (style === 2) {
    // Apprentice mage cloak with gold trim
    shoes(L, p, tones('#6a4a3a', { darkTo: '#2b1a24' }), null);
    const cloak = newMask();
    const flare = p.sitting ? 33 : 34 + Math.min(p.legL, p.legR, 0);
    poly(cloak, [[11, 22 + by], [21, 22 + by], [23, flare + by * 0], [9, flare + by * 0]]);
    paint(L, cloak, { ...main, depth: 2 });
    const hem = newMask(); rect(hem, 9, flare - 1, 22, flare);
    paint(L, hem, { ...acc, noOutline: true, bevel: false });
    const yoke = newMask(); rect(yoke, 12, 22 + by, 19, 23 + by);
    paint(L, yoke, { ...acc, noOutline: true });
    const gem = newMask(); rect(gem, 15, 24 + by, 16, 25 + by);
    paint(L, gem, { base: '#66e0ff', light: '#d6faff', dark: '#2f8fc2', outline: '#000', noOutline: true });
    sleeve(L, -1, p, main, 0.9, acc);
    sleeve(L, 1, p, main, 0.9, acc);
  } else {
    // Café apron
    const slack = tones('#3b3350', { darkTo: '#150f26' });
    const pm = newMask();
    if (p.sitting) { rect(pm, 11, 30 + by, 14, 34); rect(pm, 17, 30 + by, 20, 34); }
    else { rect(pm, 11, 29 + by, 14, 34 + p.legL); rect(pm, 17, 29 + by, 20, 34 + p.legR); }
    paint(L, pm, slack);
    shoes(L, p, tones('#6a4a3a', { darkTo: '#2b1a24' }), '#e9dcc4');
    const shirt = tones('#fbf4e8', { darkTo: '#9a8cb4' });
    const t = newMask();
    rect(t, 11, 22 + by, 20, 29 + by);
    rect(t, 11, 22 + by, 11, 22 + by, 0);
    rect(t, 20, 22 + by, 20, 22 + by, 0);
    paint(L, t, { ...shirt, depth: 2 });
    const apron = newMask();
    rect(apron, 12, 25 + by, 19, 31 + by);
    paint(L, apron, { ...main, depth: 2 });
    const pocket = newMask(); rect(pocket, 14, 28 + by, 17, 30 + by);
    paint(L, pocket, { ...acc, noOutline: true });
    const strapL = newMask(); line(strapL, 13, 23 + by, 13, 25 + by, 0.7);
    const strapR = newMask(); line(strapR, 18, 23 + by, 18, 25 + by, 0.7);
    paint(L, strapL, { ...main, noOutline: true, bevel: false });
    paint(L, strapR, { ...main, noOutline: true, bevel: false });
    const bow = newMask(); rect(bow, 14, 22 + by, 17, 22 + by);
    paint(L, bow, { base: '#d94a58', light: '#ff8f98', dark: '#8f2438', outline: '#000', noOutline: true });
    sleeve(L, -1, p, shirt, 0.5, null);
    sleeve(L, 1, p, shirt, 0.5, null);
  }
  return L;
}

// =====================================================================
//  HAIR
// =====================================================================
function hairTones(a) {
  return tones(a.hairColor || '#5b3a29', { lt: 0.42, dt: 0.4, ot: 0.78 });
}

export function buildHairBack(a, p) {
  const L = newLayer();
  const style = a.hairStyle ?? 0;
  const hy = p.headY;
  const ht = hairTones(a);
  if (style === 2) {
    // twin tails
    for (const sx of [1, -1]) {
      const m = newMask();
      const cx = sx > 0 ? 4.2 : 27.8;
      ellipse(m, cx, 19 + hy, 3.1, 7.2);
      poly(m, [[cx - 1.6, 12 + hy], [cx + 1.6, 12 + hy], [cx + 0.5, 26.5 + hy], [cx - 0.5, 26.5 + hy]]);
      paint(L, m, ht);
      scratch(L, cx, 14 + hy, cx + (sx > 0 ? -0.5 : 0.5), 25 + hy, ht.dark, ht.outline);
    }
  } else if (style === 3) {
    const m = newMask();
    ellipse(m, 16, 15 + hy, 10.2, 8.5);
    poly(m, [[5.8, 14 + hy], [26.2, 14 + hy], [25.5, 28 + hy], [22, 31 + hy], [10, 31 + hy], [6.5, 28 + hy]]);
    paint(L, m, { ...ht, depth: 2 });
    scratch(L, 11, 20 + hy, 10, 29 + hy, ht.dark, ht.outline);
    scratch(L, 16, 20 + hy, 16, 30 + hy, ht.dark, ht.outline);
    scratch(L, 21, 20 + hy, 22, 29 + hy, ht.dark, ht.outline);
  } else if (style === 1) {
    const m = newMask();
    ellipse(m, 16, 15.5 + hy, 10, 8.4);
    paint(L, m, ht);
  } else if (style === 4) {
    const m = newMask();
    ellipse(m, 16, 14.5 + hy, 11.6, 9.4);
    disc(m, 5.5, 18 + hy, 3.2);
    disc(m, 26.5, 18 + hy, 3.2);
    paint(L, m, ht);
  }
  return L;
}

export function buildHairFront(a, p) {
  const L = newLayer();
  const style = a.hairStyle ?? 0;
  const hy = p.headY;
  const ht = hairTones(a);
  const Y = (y) => y + hy;
  const P = (pts) => pts.map(([x, y]) => [x, Y(y)]);
  const m = newMask();

  const cap = (cx, cy, rx, ry, cutY) => {
    ellipse(m, cx, Y(cy), rx, ry);
    rect(m, 0, Y(cutY), W - 1, H - 1, 0);
  };

  if (style === 1) {
    // cozy bob
    cap(16, 12.4, 9.6, 7.6, 11.9);
    poly(m, P([[7, 11], [10.6, 11], [10, 21], [7.2, 21.5]]));
    poly(m, P([[25, 11], [21.4, 11], [22, 21], [24.8, 21.5]]));
    poly(m, P([[8.5, 11.5], [23.5, 11.5], [23.5, 12.9], [8.5, 12.9]]));
    rect(m, 14, Y(13), 17, Y(13));
    paint(L, m, { ...ht, depth: 2 });
    scratch(L, 10, Y(8), 16, Y(7), ht.light, ht.outline);
    scratch(L, 13, Y(9), 18, Y(8.5), ht.light, ht.outline);
    scratch(L, 16, Y(11), 16, Y(13), ht.dark, ht.outline);
    scratch(L, 12, Y(11), 12, Y(12.5), ht.dark, ht.outline);
    scratch(L, 20, Y(11), 20, Y(12.5), ht.dark, ht.outline);
  } else if (style === 2) {
    // twin-tail front
    cap(16, 12.4, 9.6, 7.6, 11.9);
    poly(m, P([[7, 11], [10.2, 11], [9.6, 17.5], [7.4, 18]]));
    poly(m, P([[25, 11], [21.8, 11], [22.4, 17.5], [24.6, 18]]));
    poly(m, P([[8, 11.5], [13, 11.5], [10, 12.9]]));
    poly(m, P([[12.5, 11.5], [19.5, 11.5], [16, 14.4]]));
    poly(m, P([[19, 11.5], [24, 11.5], [22, 12.9]]));
    paint(L, m, { ...ht, depth: 2 });
    scratch(L, 10, Y(8), 16, Y(7), ht.light, ht.outline);
    scratch(L, 12.5, Y(11), 13.5, Y(12.4), ht.dark, ht.outline);
    scratch(L, 19.5, Y(11), 18.5, Y(12.4), ht.dark, ht.outline);
    // hair ties
    for (const cx of [4.4, 27.6]) {
      const r = newMask(); rect(r, cx - 1.5, Y(12.6), cx + 1.5, Y(14));
      paint(L, r, tones(a.hatColor || '#c04851', { lt: 0.4 }));
    }
  } else if (style === 3) {
    // long flow with side parting
    cap(16, 12.4, 9.7, 7.7, 11.9);
    poly(m, P([[6.6, 11], [10.4, 11], [9.8, 23], [6.8, 25]]));
    poly(m, P([[25.4, 11], [21.6, 11], [22.2, 23], [25.2, 25]]));
    poly(m, P([[7.5, 11.5], [18, 11.5], [12, 13.2]]));
    poly(m, P([[14, 11.5], [24.5, 11.5], [20, 12.9]]));
    paint(L, m, { ...ht, depth: 2 });
    scratch(L, 10, Y(8), 17, Y(7), ht.light, ht.outline);
    scratch(L, 17, Y(7), 14, Y(11.5), ht.dark, ht.outline);
    scratch(L, 8.5, Y(14), 8.5, Y(22), ht.dark, ht.outline);
    scratch(L, 23.5, Y(14), 23.5, Y(22), ht.dark, ht.outline);
  } else if (style === 4) {
    // fluffy waves: scalloped cap
    cap(16, 12.2, 10.4, 7.9, 11.9);
    for (const [cx, cy, r] of [[8.5, 8, 3.2], [13, 5.4, 3.4], [19, 5.4, 3.4], [23.5, 8, 3.2], [6.5, 13, 2.6], [25.5, 13, 2.6]]) disc(m, cx, Y(cy), r);
    poly(m, P([[7, 11], [10.2, 11], [9.8, 18], [7.6, 18.5]]));
    poly(m, P([[25, 11], [21.8, 11], [22.2, 18], [24.4, 18.5]]));
    poly(m, P([[9, 11.5], [14, 11.5], [11, 12.9]]));
    poly(m, P([[13, 11.5], [19, 11.5], [16, 13.8]]));
    poly(m, P([[18, 11.5], [23, 11.5], [21.4, 12.9]]));
    paint(L, m, { ...ht, depth: 2 });
    for (const [x, y] of [[10, 7], [14, 5], [20, 5], [23, 8]]) { plot(L, x, Y(y), ht.light); plot(L, x + 1, Y(y), ht.light); }
    scratch(L, 11, Y(9.5), 10, Y(11.5), ht.dark, ht.outline);
    scratch(L, 16, Y(8), 16, Y(11.5), ht.dark, ht.outline);
    scratch(L, 21, Y(9.5), 22, Y(11.5), ht.dark, ht.outline);
  } else {
    // spiky hero
    cap(16, 12.6, 9.4, 7.0, 11.9);
    poly(m, P([[6.8, 11], [10.4, 11], [9.8, 17.6], [7.6, 19.4]]));
    poly(m, P([[25.2, 11], [21.6, 11], [22.2, 17.6], [24.4, 19.4]]));
    poly(m, P([[8, 11.5], [13, 11.5], [9.8, 12.9]]));
    poly(m, P([[12.5, 11.5], [19.5, 11.5], [16.2, 14.6]]));
    poly(m, P([[18.5, 11.5], [24, 11.5], [22, 12.9]]));
    // spikes
    poly(m, P([[7.2, 9.2], [4.6, 3.4], [12, 7.2]]));
    poly(m, P([[10, 7.6], [11.4, 1.4], [16.4, 6.4]]));
    poly(m, P([[14.2, 6.6], [19.4, 1.0], [21.6, 7.2]]));
    poly(m, P([[19.4, 7.8], [26.2, 4.2], [25.4, 10.6]]));
    paint(L, m, { ...ht, depth: 2 });
    scratch(L, 10.5, Y(7.8), 9.4, Y(11), ht.dark, ht.outline);
    scratch(L, 15, Y(7.2), 13.8, Y(11), ht.dark, ht.outline);
    scratch(L, 19.5, Y(8), 20.2, Y(11), ht.dark, ht.outline);
    scratch(L, 16.4, Y(12), 16.2, Y(14), ht.dark, ht.outline);
    scratch(L, 9.5, Y(9.2), 14.5, Y(8.4), ht.light, ht.outline);
    scratch(L, 16.5, Y(8.6), 20, Y(8), ht.light, ht.outline);
  }
  return L;
}

// =====================================================================
//  HATS / ACCESSORIES
// =====================================================================
export function buildHat(a, p) {
  const L = newLayer();
  const style = a.hatStyle || 0;
  if (!style) return L;
  const hy = p.headY;
  const ht = tones(a.hatColor || '#c04851', { lt: 0.4 });
  const m = newMask();
  if (style === 1) {
    // beret
    ellipse(m, 15.4, 7.4 + hy, 9.6, 3.6);
    rect(m, 0, 11 + hy, W - 1, H - 1, 0);
    rect(m, 15, 3 + hy, 16, 4 + hy);
    paint(L, m, ht);
    scratch(L, 9, 6 + hy, 15, 5 + hy, ht.light, ht.outline);
  } else if (style === 2) {
    // side ribbon bow
    poly(m, [[19.2, 9 + hy], [23.2, 7 + hy], [23.2, 12 + hy]]);
    poly(m, [[23.4, 9.5 + hy], [27.2, 7 + hy], [27.2, 12 + hy]]);
    paint(L, m, ht);
    const k = newMask(); rect(k, 22, 8 + hy, 24, 11 + hy);
    paint(L, k, tones(mix(a.hatColor || '#c04851', '#000000', 0.2), { lt: 0.3 }));
  } else if (style === 3) {
    // cat ears
    poly(m, [[8.2, 9 + hy], [8.8, 2.4 + hy], [14, 7 + hy]]);
    poly(m, [[23.8, 9 + hy], [23.2, 2.4 + hy], [18, 7 + hy]]);
    paint(L, m, ht);
    plot(L, 10, 6 + hy, '#ffb8c4'); plot(L, 10, 5 + hy, '#ffb8c4'); plot(L, 11, 6 + hy, '#ffb8c4');
    plot(L, 22, 6 + hy, '#ffb8c4'); plot(L, 22, 5 + hy, '#ffb8c4'); plot(L, 21, 6 + hy, '#ffb8c4');
  } else if (style === 4) {
    // headphones
    const band = newMask();
    ellipse(band, 16, 13.6 + hy, 9.4, 8.2);
    ellipse(band, 16, 13.6 + hy, 7.8, 6.7, 0);
    rect(band, 0, 14 + hy, W - 1, H - 1, 0);
    paint(L, band, { ...tones(mix(a.hatColor || '#c04851', '#2b2236', 0.5)) });
    const cl = newMask(); rect(cl, 5, 12 + hy, 7, 17 + hy);
    const cr = newMask(); rect(cr, 24, 12 + hy, 26, 17 + hy);
    paint(L, cl, ht);
    paint(L, cr, ht);
  } else if (style === 5) {
    // wizard hat
    ellipse(m, 16, 8.4 + hy, 12.6, 2.8);
    poly(m, [[9.4, 8.2 + hy], [22.6, 8.2 + hy], [19.2, 2.2 + hy], [21.8, 0.2 + hy], [15, 1.2 + hy], [11.4, 4 + hy]]);
    paint(L, m, { ...ht, depth: 2 });
    const band = newMask(); rect(band, 10, 6 + hy, 22, 7 + hy);
    paint(L, band, { base: '#ffd86b', light: '#fff0a8', dark: '#c9902c', outline: '#000', noOutline: true, bevel: false });
  }
  return L;
}

// =====================================================================
//  HELD PROPS
// =====================================================================
export function buildProp(prop, p) {
  const L = newLayer();
  if (!prop) return L;
  const g = arm(1, p);
  const t = p.time || 0;
  const hx = Math.round(g.hx), hy = Math.round(g.hy);
  if (prop === 'coffee') {
    const m = newMask(); rect(m, hx, hy - 4, hx + 3, hy);
    paint(L, m, tones('#f6efe6', { darkTo: '#a99bb8' }));
    plot(L, hx + 1, hy - 3, '#c97b50'); plot(L, hx + 2, hy - 3, '#c97b50');
    const h = newMask(); rect(h, hx + 4, hy - 3, hx + 4, hy - 2);
    paint(L, h, { ...tones('#f6efe6'), noOutline: true, bevel: false });
    const s = (p.propPhase ?? Math.floor(t * 4)) % 3;
    plot(L, hx + 1, hy - 6 - s, '#ffffff');
    plot(L, hx + 2, hy - 7 - ((s + 1) % 3), '#dfe9f2');
  } else if (prop === 'glowstick') {
    const cols = ['#ff5d8f', '#00f5d4', '#fee440', '#9b5de5'];
    const c = cols[(p.propPhase ?? Math.floor(t * 3)) % cols.length];
    const m = newMask(); line(m, hx + 0.5, hy - 8, hx + 0.5, hy, 1.0);
    paint(L, m, { base: c, light: mix(c, '#ffffff', 0.6), dark: mix(c, '#000000', 0.2), outline: mix(c, '#ffffff', 0.35) });
  } else if (prop === 'umbrella') {
    const hdl = newMask(); line(hdl, hx + 0.5, 8, hx + 0.5, hy, 0.6);
    paint(L, hdl, { ...tones('#5b3a2a'), noOutline: true, bevel: false });
    const c = newMask();
    ellipse(c, 17, 7, 13.4, 7);
    rect(c, 0, 8, W - 1, H - 1, 0);
    paint(L, c, tones('#e07a5f'));
    for (const x0 of [9, 17, 25]) scratch(L, x0, 1, x0, 7, '#fff3df');
  }
  return L;
}

// =====================================================================
//  COMPOSITION HELPERS
// =====================================================================
export function compose(layers) {
  const out = newLayer();
  for (const L of layers) {
    if (!L) continue;
    for (let i = 0; i < out.length; i++) if (L[i]) out[i] = L[i];
  }
  return out;
}

export function buildAll(a, p) {
  const blank = !!a.useBlankMannequin;
  const parts = [];
  if (!blank) parts.push(buildHairBack(a, p));
  parts.push(buildBody(a, p));
  if (!blank) parts.push(buildOutfit(a, p));
  parts.push(buildHead(a, p));
  parts.push(buildFace(a, p));
  if (!blank) parts.push(buildHairFront(a, p));
  if (!blank) parts.push(buildHat(a, p));
  if (p.prop) parts.push(buildProp(p.prop, p));
  return compose(parts);
}

// ===== ROOM CAT =====
export function buildCat(name, state, phase) {
  const L = newLayer();
  const mochi = name === 'Mochi';
  const fur = tones(mochi ? '#f7ede2' : '#f4a261', { darkTo: '#6a4a8a', dt: 0.3 });
  const mark = tones(mochi ? '#8d5b4c' : '#d96b43', { lt: 0.25 });
  const pink = '#ff9eb0';
  const eyeC = '#2a140e';

  const ears = (hx, hy) => {
    const m = newMask();
    poly(m, [[hx - 5.2, hy - 1.5], [hx - 4.6, hy - 7.4], [hx - 0.4, hy - 4.2]]);
    poly(m, [[hx + 4.6, hy - 1.5], [hx + 4.2, hy - 7.4], [hx + 0.4, hy - 4.2]]);
    paint(L, m, fur);
    plot(L, hx - 3.6, hy - 4.6, pink); plot(L, hx - 3.6, hy - 3.6, pink);
    plot(L, hx + 3.2, hy - 4.6, pink); plot(L, hx + 3.2, hy - 3.6, pink);
  };

  if (state === 'nap') {
    const tail = newMask();
    line(tail, 6, 35.5, 14, 36.6, 1.3);
    line(tail, 6, 35.5, 5, 32, 1.2);
    paint(L, tail, mochi ? fur : mark);
    const body = newMask();
    ellipse(body, 16, 32.4, 11, 5.3);
    paint(L, body, { ...fur, depth: 2 });
    const patch = newMask(); ellipse(patch, 12, 29.6, 4.2, 2.2);
    paint(L, patch, { ...mark, noOutline: true, bevel: false });
    const head = newMask(); ellipse(head, 25.2, 33, 4.8, 4);
    paint(L, head, fur);
    poly(head, [[22.5, 30.2], [22.8, 27.4], [25.2, 29.4]]);
    poly(head, [[27.8, 30.2], [28.2, 27.6], [26, 29.4]]);
    paint(L, head, fur);
    scratch(L, 23.5, 33, 25.5, 33, eyeC);
    plot(L, 28, 34, pink);
  } else if (state === 'walk') {
    const tail = newMask();
    line(tail, 6.5, 29, 4, 25, 1.2);
    line(tail, 4, 25, 4.6, 21.4, 1.1);
    paint(L, tail, mochi ? fur : mark);
    const lift = phase ? 1.5 : 0;
    const legs = newMask();
    line(legs, 20.5, 31, 20.5 + (phase ? 1.4 : 0), 36.6 - (phase ? 1.2 : 0), 1.3);
    line(legs, 18, 31, 17.2 - (phase ? 0 : 1.2), 36.6 - (phase ? 0 : 1.2), 1.3);
    line(legs, 11.5, 31, 11.5 + (phase ? 0 : 1.4), 36.6 - (phase ? 0 : 1.2), 1.3);
    line(legs, 9, 31, 8.2 - (phase ? 1.2 : 0), 36.6 - lift * 0.8, 1.3);
    paint(L, legs, fur);
    const body = newMask(); ellipse(body, 14.8, 29.2, 9.2, 4.8);
    paint(L, body, { ...fur, depth: 2 });
    const patch = newMask(); ellipse(patch, 12, 27, 4, 2);
    paint(L, patch, { ...mark, noOutline: true, bevel: false });
    const head = newMask(); ellipse(head, 24.4, 25.8, 5.2, 4.6);
    paint(L, head, fur);
    ears(24.4, 25.8);
    plot(L, 25, 25, eyeC); plot(L, 25, 26, eyeC);
    plot(L, 28, 27, pink);
  } else {
    // sit / happy
    const tail = newMask();
    line(tail, 7.5, 36, 4.5, 33, 1.3);
    line(tail, 4.5, 33, phase ? 3.2 : 5, 27.6, 1.2);
    paint(L, tail, mochi ? fur : mark);
    const body = newMask();
    ellipse(body, 14, 30.6, 6.8, 7.2);
    disc(body, 10.6, 33.2, 4.6);
    rect(body, 15.4, 32, 18.4, 37);
    paint(L, body, { ...fur, depth: 2 });
    const patch = newMask(); ellipse(patch, 11.4, 29, 3.6, 3);
    paint(L, patch, { ...mark, noOutline: true, bevel: false });
    const head = newMask(); ellipse(head, 19.6, 20.6, 6.3, 5.4);
    paint(L, head, fur);
    ears(19.6, 20.6);
    if (!mochi) {
      scratch(L, 18.5, 16.2, 18.5, 17.6, mark.dark);
      scratch(L, 20.5, 16.2, 20.5, 17.6, mark.dark);
      scratch(L, 11, 25.5, 14, 25.5, mark.dark, fur.outline);
      scratch(L, 10.5, 28, 14.5, 28, mark.dark, fur.outline);
    } else {
      plot(L, 22, 16.6, mark.base); plot(L, 23, 17.6, mark.base);
    }
    if (state === 'happy') {
      scratch(L, 17, 20, 18, 19, eyeC); scratch(L, 18, 19, 19, 20, eyeC);
      scratch(L, 21, 20, 22, 19, eyeC); scratch(L, 22, 19, 23, 20, eyeC);
    } else {
      plot(L, 18.4, 20, eyeC); plot(L, 18.4, 21, eyeC);
      plot(L, 22.4, 20, eyeC); plot(L, 22.4, 21, eyeC);
      plot(L, 18, 20, '#ffffff');
    }
    plot(L, 20.4, 22.6, pink);
  }
  return L;
}



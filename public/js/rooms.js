// 3 Cozy Summon Night GBA-inspired Themed Sidescroller Rooms
// Includes jumpable platforms, benches/stools, doors, jukebox, arcade cabinets, time-of-day lighting & rain!

export const GROUND_Y = 368;
export const VIEW_W = 960;
export const VIEW_H = 440;

export const ROOMS = {
  lake: {
    id: 'lake',
    name: 'Whispering Lake',
    width: 1320,
    platforms: [
      { x: 505, y: 326, w: 395, label: 'Wooden Fishing Pier' },
    ],
    seats: [
      { id: 'lk-pier', x: 760, y: 326, facing: -1, label: 'Sit on Fishing Pier' },
      { id: 'lk-porch', x: 1045, y: GROUND_Y, facing: -1, label: 'Sit on Cabin Steps' },
      { id: 'lk-shore', x: 310, y: GROUND_Y, facing: -1, label: 'Sit by Lakeshore' },
    ],
    doors: [
      { x: 1245, y: GROUND_Y, targetTheme: 'square', label: 'Walk to Sunlit Square' },
    ],
    jukebox: null,
    fishingSpots: [
      { id: 'pier-pole', x: 610, y: 326, label: 'Use Fishing Pole' },
      { id: 'shore-pole', x: 420, y: GROUND_Y, label: 'Fish from Shore' },
    ],
    fishStorage: { x: 682, y: 326, label: 'Open Fish Storage' },
    cabinets: [],
  },
  square: {
    id: 'square',
    name: 'Sunlit Square',
    width: 1160,
    platforms: [],
    seats: [
      { id: 'sq-b1', x: 755, y: GROUND_Y, facing: 1, label: 'Sit on Bench' },
      { id: 'sq-b2', x: 895, y: GROUND_Y, facing: -1, label: 'Sit by Arcade' },
      { id: 'sq-b3', x: 1050, y: GROUND_Y, facing: -1, label: 'Sit by Fountain' },
    ],
    doors: [
      { x: 56, y: GROUND_Y, targetTheme: 'lake', label: 'Walk to Whispering Lake' },
      { x: 156, y: GROUND_Y, targetTheme: 'cafe', label: 'Enter Amber Café' },
      { x: 835, y: GROUND_Y, targetTheme: 'arcade', label: 'Enter Starlight Arcade' },
      { x: 1110, y: GROUND_Y, targetTheme: 'village2', label: 'Walk to Village Hall' },
    ],
    jukebox: { x: 505, y: GROUND_Y, label: 'The Jukebox' },
    cabinets: [],
  },
  village2: {
    id: 'village2',
    name: 'Village Hall',
    width: 1320,
    platforms: [],
    seats: [
      { id: 'v2-b1', x: 675, y: GROUND_Y, facing: 1, label: 'Sit by Town Bulletin' },
      { id: 'v2-b2', x: 805, y: GROUND_Y, facing: -1, label: 'Sit by Town Bulletin' },
    ],
    doors: [
      { x: 56, y: GROUND_Y, targetTheme: 'square', label: 'Walk to Sunlit Square' },
    ],
    bulletin: { x: 740, y: GROUND_Y, label: 'Read Town Bulletin' },
    jukebox: null,
    cabinets: [],
  },
  cafe: {
    id: 'cafe',
    name: 'Amber Café',
    width: 1160,
    platforms: [],
    seats: [
      { id: 'cf-s1', x: 186, y: GROUND_Y, facing: -1, label: 'Sit at Barstool' },
      { id: 'cf-s2', x: 250, y: GROUND_Y, facing: -1, label: 'Sit at Barstool' },
      { id: 'cf-s3', x: 315, y: GROUND_Y, facing: -1, label: 'Sit at Barstool' },
      { id: 'cf-a1', x: 493, y: GROUND_Y, facing: 1, label: 'Sit in Armchair' },
      { id: 'cf-a2', x: 667, y: GROUND_Y, facing: -1, label: 'Sit in Armchair' },
      { id: 'cf-d1', x: 841, y: GROUND_Y, facing: 1, label: 'Sit at Table' },
      { id: 'cf-d2', x: 1035, y: GROUND_Y, facing: -1, label: 'Sit at Table' },
    ],
    doors: [
      { x: 90, y: GROUND_Y, targetTheme: 'square', label: 'Exit to Sunlit Square' },
    ],
    jukebox: { x: 248, y: GROUND_Y, label: 'Café Jukebox' },
    cabinets: [],
  },
  arcade: {
    id: 'arcade',
    name: 'Starlight Arcade',
    width: 1260,
    platforms: [
      { x: 350, y: 248, w: 540, label: 'Neon Catwalk' },
      { x: 245, y: 306, w: 95, label: 'Catwalk Step' },
    ],
    seats: [
      { id: 'ar-s1', x: 560, y: 248, facing: 1, label: 'Chill on Catwalk' },
      { id: 'ar-s2', x: 620, y: 248, facing: -1, label: 'Chill on Catwalk' },
      { id: 'ar-s3', x: 960, y: GROUND_Y, facing: -1, label: 'Sit on Arcade Couch' },
    ],
    doors: [
      { x: 105, y: GROUND_Y, targetTheme: 'square', label: 'Exit to Sunlit Square' },
      { x: 1155, y: GROUND_Y, targetTheme: 'cafe', label: 'Back Door to Café' },
    ],
    jukebox: { x: 240, y: GROUND_Y, label: 'Arcade Sound System' },
    cabinets: [
      { id: 'chess', x: 470, y: GROUND_Y, title: 'PIXEL CHESS', color: '#f5d76e', accent: '#c04851', label: 'Play / Spectate Chess' },
      { id: 'racer', x: 740, y: GROUND_Y, title: 'CRASH TURBO', color: '#00f5d4', accent: '#e76f51', label: 'Play Crash Turbo Race' },
    ],
  },
};

// Pre-seeded ambient particles (petals / fireflies / rain)
const ambientParticles = Array.from({ length: 45 }, (_, i) => ({
  x: (i * 97) % 1400,
  y: (i * 53) % 360,
  speed: 14 + (i % 5) * 6,
  phase: i * 0.7,
  size: i % 3 === 0 ? 4 : 3,
}));

const rainDrops = Array.from({ length: 85 }, (_, i) => ({
  x: (i * 61) % 1000,
  y: (i * 37) % 440,
  speed: 320 + (i % 4) * 55,
}));

function getSkyPalette(mood) {
  if (mood === 'morning') {
    return {
      bands: ['#2e6eb5', '#4287d6', '#5ea7e8', '#86c6f4', '#b8e3fa', '#e4f5ff'],
      cloudLight: '#ffffff',
      cloudMid: '#e8f4fc',
      cloudDark: '#b6d5ec',
      sunCore: '#fff9c4',
      sunRim: '#ffd54f',
      mtnFar: '#6b94c2',
      mtnFarHi: '#8ab2dc',
      mtnNear: '#47769c',
      mtnNearHi: '#6298b8',
      tint: null,
      glow: 0.25,
      stars: 0,
    };
  }
  if (mood === 'night') {
    return {
      bands: ['#12152b', '#191e3c', '#232950', '#2e3666', '#3d457c', '#52528c'],
      cloudLight: '#5a6396',
      cloudMid: '#434b78',
      cloudDark: '#2c3256',
      sunCore: '#fff9e6',
      sunRim: '#e0d8c0',
      mtnFar: '#1f2447',
      mtnFarHi: '#2f3663',
      mtnNear: '#171b36',
      mtnNearHi: '#242a4f',
      tint: 'rgba(14, 18, 44, 0.28)',
      glow: 1.0,
      stars: 1,
    };
  }
  // Golden Sunset (Summon Night signature warm glow)
  return {
    bands: ['#3b2d59', '#5e3c68', '#8f4c68', '#c4635c', '#e68c54', '#f7be64'],
    cloudLight: '#fff0c4',
    cloudMid: '#ffd099',
    cloudDark: '#c98478',
    sunCore: '#fff6b3',
    sunRim: '#ffbe44',
    mtnFar: '#69436b',
    mtnFarHi: '#8a577d',
    mtnNear: '#4c3254',
    mtnNearHi: '#6b456d',
    tint: 'rgba(255, 145, 70, 0.08)',
    glow: 0.75,
    stars: 0.25,
  };
}

// Crisp 2px pixel-stepped circle (no anti-aliasing)
function pixelDisc(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  const step = 2;
  for (let dy = -r; dy <= r; dy += step) {
    const span = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) / step) * step;
    if (span > 0) ctx.fillRect(Math.round(cx - span), Math.round(cy + dy), span * 2, step);
  }
}

// Crisp stepped pixel glow (no radialGradient blur)
function pixelGlow(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.14;
  pixelDisc(ctx, cx, cy, r, color);
  ctx.globalAlpha = 0.2;
  pixelDisc(ctx, cx, cy, Math.round(r * 0.62), color);
  ctx.restore();
}

// 16-bit Bayer-dithered horizontal band sky (no smooth gradients!)
function drawDitheredSky(ctx, bands, topY, height, width) {
  const n = bands.length;
  const bandH = height / n;
  const px = 2;
  for (let i = 0; i < n; i++) {
    const y0 = Math.round(topY + i * bandH);
    const y1 = Math.round(topY + (i + 1) * bandH);
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, y0, width, y1 - y0);
    // 2x2 checkerboard dither strip at transition to next band
    if (i < n - 1) {
      ctx.fillStyle = bands[i + 1];
      const dy = y1 - 6;
      for (let x = 0; x < width; x += px * 2) {
        ctx.fillRect(x, dy, px, px);
        ctx.fillRect(x + px, dy + px, px, px);
        ctx.fillRect(x, dy + px * 2, px, px);
      }
    }
  }
}

function drawPixelCloud(ctx, x, y, scale, pal) {
  const s = scale * 2;
  const r = (ox, oy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x + ox * s), Math.round(y + oy * s), w * s, h * s);
  };
  // Bottom shadow cluster
  r(2, 6, 32, 4, pal.cloudDark);
  r(0, 4, 36, 4, pal.cloudDark);
  // Mid body
  r(2, 2, 32, 5, pal.cloudMid);
  r(6, 0, 12, 4, pal.cloudMid);
  r(19, 1, 10, 4, pal.cloudMid);
  // Bright sunlit top pixel clusters
  r(7, -1, 9, 3, pal.cloudLight);
  r(20, 0, 8, 2, pal.cloudLight);
  r(3, 2, 6, 2, pal.cloudLight);
}

function drawPixelMountain(ctx, baseX, baseY, halfW, height, colBody, colHi) {
  const step = 4;
  for (let dy = 0; dy < height; dy += step) {
    const t = dy / height;
    const hw = Math.max(2, Math.round((halfW * t) / 2) * 2);
    const py = Math.round(baseY - height + dy);
    ctx.fillStyle = colBody;
    ctx.fillRect(Math.round(baseX - hw), py, hw * 2, step);
    // Left sunlit ridge facet
    const hiW = Math.max(2, Math.round((hw * 0.45) / 2) * 2);
    ctx.fillStyle = colHi;
    ctx.fillRect(Math.round(baseX - hw), py, hiW, step);
  }
}

function drawSky(ctx, camX, mood, time) {
  const pal = getSkyPalette(mood);
  drawDitheredSky(ctx, pal.bands, 0, GROUND_Y, VIEW_W);
  ctx.fillStyle = pal.bands[pal.bands.length - 1];
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);

  // Twinkling pixel stars
  if (pal.stars > 0) {
    ctx.fillStyle = `rgba(255, 248, 220, ${pal.stars})`;
    for (let i = 0; i < 40; i++) {
      const sx = ((i * 83 - camX * 0.06) % VIEW_W + VIEW_W) % VIEW_W;
      const sy = 16 + (i * 29) % 150;
      const tw = Math.sin(time * 3 + i) > 0.3 ? 4 : 2;
      ctx.fillRect(Math.round(sx / 2) * 2, Math.round(sy / 2) * 2, tw, tw);
    }
  }

  // Crisp pixel Sun / Crescent Moon
  const orbX = Math.round((740 - camX * 0.05) / 2) * 2;
  const orbY = mood === 'morning' ? 74 : mood === 'night' ? 72 : 124;
  pixelDisc(ctx, orbX, orbY, mood === 'night' ? 22 : 30, pal.sunRim);
  pixelDisc(ctx, orbX - 2, orbY - 2, mood === 'night' ? 18 : 24, pal.sunCore);
  if (mood === 'night') {
    pixelDisc(ctx, orbX + 10, orbY - 6, 18, pal.bands[1]);
  }

  // Drifting pixelated clouds (parallax 0.12)
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 220 + time * 7 - camX * 0.12) % (VIEW_W + 180) + (VIEW_W + 180)) % (VIEW_W + 180) - 90;
    const cy = 38 + (i % 3) * 32;
    drawPixelCloud(ctx, cx, cy, i % 2 === 0 ? 1 : 1, pal);
  }

  // Distant parallax mountain range (parallax 0.16)
  const mtnShift1 = -(camX * 0.16) % 480;
  for (let x = mtnShift1 - 480; x < VIEW_W + 480; x += 240) {
    drawPixelMountain(ctx, x + 60, GROUND_Y - 120, 140, 128, pal.mtnFar, pal.mtnFarHi);
    drawPixelMountain(ctx, x + 190, GROUND_Y - 120, 120, 102, pal.mtnFar, pal.mtnFarHi);
  }

  // Closer layered mountain ridge & distant village silhouettes (parallax 0.28)
  const mtnShift2 = -(camX * 0.28) % 360;
  for (let x = mtnShift2 - 360; x < VIEW_W + 360; x += 180) {
    drawPixelMountain(ctx, x + 90, GROUND_Y - 40, 130, 105, pal.mtnNear, pal.mtnNearHi);
  }
  // Distant rolling treeline band
  ctx.fillStyle = mood === 'night' ? '#182438' : mood === 'morning' ? '#367549' : '#3a4a44';
  const treeLineShift = -(camX * 0.35) % 120;
  for (let x = treeLineShift - 120; x < VIEW_W + 120; x += 40) {
    pixelDisc(ctx, x + 20, GROUND_Y - 48, 26, ctx.fillStyle);
  }
  ctx.fillRect(0, GROUND_Y - 48, VIEW_W, 50);
}

function drawJukebox(ctx, jb, beatPulse, time, glowStrength) {
  const x = Math.round(jb.x);
  const y = Math.round(jb.y);
  const bounce = beatPulse > 0.45 ? -2 : 0;

  // Warm stepped pixel glow (no radial gradient)
  pixelGlow(ctx, x, y - 34, 52 + Math.round(beatPulse * 12), '#ffc864');

  // Classic retro wood/gold pixel jukebox
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(x - 24, y - 62 + bounce, 48, 62);
  ctx.fillStyle = '#8c3b2b';
  ctx.fillRect(x - 21, y - 59 + bounce, 42, 57);
  // Arch neon trim
  const neon = beatPulse > 0.5 ? '#ffe66d' : '#ff9f1c';
  ctx.fillStyle = neon;
  ctx.fillRect(x - 19, y - 57 + bounce, 38, 4);
  ctx.fillRect(x - 19, y - 57 + bounce, 4, 48);
  ctx.fillRect(x + 15, y - 57 + bounce, 4, 48);
  // Equalizer window
  ctx.fillStyle = '#1b1d36';
  ctx.fillRect(x - 13, y - 49 + bounce, 26, 20);
  const eqColors = ['#ff5d8f', '#fee440', '#00f5d4', '#9b5de5', '#ff9f1c'];
  for (let i = 0; i < 5; i++) {
    const h = 4 + Math.round((Math.sin(time * 8 + i * 1.4) * 0.5 + 0.5) * 12 + beatPulse * 4);
    ctx.fillStyle = eqColors[i];
    ctx.fillRect(x - 11 + i * 5, y - 30 - Math.min(16, h) + bounce, 3, Math.min(16, h));
  }
  // Speaker grille
  ctx.fillStyle = '#d4a373';
  ctx.fillRect(x - 13, y - 24 + bounce, 26, 18);
  ctx.fillStyle = '#5c3d2e';
  for (let sy = 0; sy < 16; sy += 4) {
    ctx.fillRect(x - 11, y - 22 + sy + bounce, 22, 2);
  }
  // Floating music note when playing
  if (beatPulse > 0.15) {
    const ny = y - 74 - ((time * 24) % 18);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('♪', x + Math.sin(time * 4) * 10, ny);
  }
}

function drawWoodenBench(ctx, x, y) {
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(x - 42, y - 28, 84, 14);
  ctx.fillRect(x - 44, y - 16, 88, 7);
  ctx.fillRect(x - 38, y - 9, 8, 9);
  ctx.fillRect(x + 30, y - 9, 8, 9);
  ctx.fillStyle = '#a4643f';
  ctx.fillRect(x - 40, y - 26, 80, 10);
  ctx.fillStyle = '#c48352';
  ctx.fillRect(x - 42, y - 15, 84, 4);
}

function drawDoor(ctx, door, glowStrength) {
  const x = Math.round(door.x);
  const y = Math.round(door.y);
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(x - 24, y - 72, 48, 72);
  ctx.fillStyle = '#6f422b';
  ctx.fillRect(x - 20, y - 68, 40, 68);
  // Warm glowing door window
  ctx.fillStyle = glowStrength > 0.5 ? '#ffd166' : '#a8dadc';
  ctx.fillRect(x - 12, y - 58, 24, 24);
  ctx.fillStyle = '#6f422b';
  ctx.fillRect(x - 1, y - 58, 2, 24);
  ctx.fillRect(x - 12, y - 47, 24, 2);
  // Brass doorknob
  ctx.fillStyle = '#f5d76e';
  ctx.fillRect(x + 11, y - 26, 4, 4);

  // Cozy sign above door
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(x - 52, y - 96, 104, 18);
  ctx.fillStyle = '#f6e7cb';
  ctx.fillRect(x - 50, y - 94, 100, 14);
  ctx.fillStyle = '#3b241a';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  const shortName = door.targetTheme === 'cafe' ? 'AMBER CAFÉ' : door.targetTheme === 'arcade' ? 'ARCADE' : 'TOWN SQUARE';
  ctx.fillText(shortName, x, y - 84);
}

function drawHangingLantern(ctx, x, y, time, glowStrength) {
  const sway = Math.round(Math.sin(time * 2.2 + x * 0.02) * 3);
  ctx.strokeStyle = '#2c1d18';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 24);
  ctx.lineTo(x + sway, y);
  ctx.stroke();

  if (glowStrength > 0.2) {
    pixelGlow(ctx, x + sway, y + 6, 34, '#ffc65c');
  }

  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(x + sway - 7, y, 14, 16);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(x + sway - 5, y + 2, 10, 12);
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(x + sway - 3, y + 4, 6, 8);
}

// ---- procedural GBA-style scenery sprites (pre-rendered once) ----
const sceneryCache = new Map();

function seededRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function paintClump(g, x, y, r, pal) {
  pixelDisc(g, x, y, r + 2, pal.outline);
  pixelDisc(g, x, y, r, pal.dark);
  pixelDisc(g, x - r * 0.12, y - r * 0.16, r * 0.86, pal.base);
  pixelDisc(g, x - r * 0.28, y - r * 0.36, r * 0.5, pal.light);
  pixelDisc(g, x - r * 0.4, y - r * 0.48, r * 0.24, pal.shine);
}

// Old mossy stone ruins (pillars + broken arch) for authentic JRPG village edge
function drawStoneRuins(ctx, x, y) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  // Left broken pillar
  ctx.fillStyle = '#3a2a24';
  ctx.fillRect(rx - 46, ry - 92, 26, 92);
  ctx.fillStyle = '#8b8a82';
  ctx.fillRect(rx - 44, ry - 90, 22, 90);
  ctx.fillStyle = '#b4b2a6';
  ctx.fillRect(rx - 44, ry - 90, 8, 86);
  ctx.fillStyle = '#686760';
  ctx.fillRect(rx - 30, ry - 86, 8, 86);
  // Cracked stone lines + base plinth
  ctx.fillStyle = '#3a2a24';
  ctx.fillRect(rx - 50, ry - 14, 34, 14);
  ctx.fillStyle = '#9c9b92';
  ctx.fillRect(rx - 48, ry - 12, 30, 12);
  ctx.fillRect(rx - 46, ry - 94, 26, 8);
  // Right shorter pillar
  ctx.fillStyle = '#3a2a24';
  ctx.fillRect(rx + 20, ry - 64, 26, 64);
  ctx.fillStyle = '#8b8a82';
  ctx.fillRect(rx + 22, ry - 62, 22, 62);
  ctx.fillStyle = '#b4b2a6';
  ctx.fillRect(rx + 22, ry - 62, 8, 58);
  ctx.fillStyle = '#3a2a24';
  ctx.fillRect(rx + 16, ry - 14, 34, 14);
  ctx.fillStyle = '#9c9b92';
  ctx.fillRect(rx + 18, ry - 12, 30, 12);
  // Broken lintel / arch stone across top
  ctx.fillStyle = '#3a2a24';
  ctx.fillRect(rx - 48, ry - 106, 62, 16);
  ctx.fillStyle = '#a4a399';
  ctx.fillRect(rx - 46, ry - 104, 58, 12);
  ctx.fillStyle = '#c8c6ba';
  ctx.fillRect(rx - 46, ry - 104, 58, 4);
  // Lush pixel moss patches
  ctx.fillStyle = '#2b8038';
  ctx.fillRect(rx - 44, ry - 106, 22, 6);
  ctx.fillRect(rx - 38, ry - 60, 12, 8);
  ctx.fillRect(rx + 24, ry - 64, 18, 6);
  ctx.fillStyle = '#5ec35a';
  ctx.fillRect(rx - 42, ry - 106, 16, 3);
  ctx.fillRect(rx + 26, ry - 64, 12, 3);
}

function getTreeSprite(seed, w = 200, h = 260, variant = 'green') {
  const key = `tree|${seed}|${w}|${h}|${variant}`;
  let c = sceneryCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = seededRng(seed * 977 + 13);
  const pal = variant === 'autumn'
    ? { outline: '#5a2410', dark: '#b24a1c', base: '#e2792d', light: '#f6b247', shine: '#ffe38a' }
    : { outline: '#17502a', dark: '#2b8038', base: '#47ad47', light: '#86d85a', shine: '#d5f59a' };
  // trunk
  const tx = w / 2;
  g.fillStyle = '#3a2412';
  g.beginPath();
  g.moveTo(tx - 17, h); g.lineTo(tx - 10, h * 0.5); g.lineTo(tx + 10, h * 0.5); g.lineTo(tx + 17, h); g.closePath(); g.fill();
  g.fillStyle = '#7a4f2a';
  g.beginPath();
  g.moveTo(tx - 13, h); g.lineTo(tx - 7, h * 0.5); g.lineTo(tx + 7, h * 0.5); g.lineTo(tx + 13, h); g.closePath(); g.fill();
  g.fillStyle = '#a56f3e';
  g.fillRect(tx - 10, h * 0.55, 5, h * 0.4);
  g.fillStyle = '#573418';
  g.fillRect(tx + 5, h * 0.55, 6, h * 0.42);
  // canopy clumps back to front
  const clumps = [];
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd());
    clumps.push({ x: w / 2 + Math.cos(a) * d * w * 0.3, y: h * 0.34 + Math.sin(a) * d * h * 0.2, r: 26 + rnd() * 16 });
  }
  clumps.sort((p, q) => p.y - q.y);
  for (const cl of clumps) paintClump(g, cl.x, cl.y, cl.r, pal);
  // leaf specks
  for (let i = 0; i < 46; i++) {
    const cl = clumps[Math.floor(rnd() * clumps.length)];
    const px = cl.x + (rnd() - 0.5) * cl.r * 1.4;
    const py = cl.y + (rnd() - 0.5) * cl.r * 1.4;
    g.fillStyle = rnd() > 0.5 ? pal.shine : pal.dark;
    g.fillRect(Math.round(px), Math.round(py), 4, 2);
  }
  sceneryCache.set(key, c);
  return c;
}

function getBushSprite(seed, w = 110, h = 56, flowers = true) {
  const key = `bush|${seed}|${w}|${h}|${flowers}`;
  let c = sceneryCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = seededRng(seed * 331 + 7);
  const pal = { outline: '#17502a', dark: '#2b8038', base: '#4cb44c', light: '#8fe05f', shine: '#d5f59a' };
  const clumps = [];
  for (let i = 0; i < 6; i++) {
    clumps.push({ x: 18 + (i / 5) * (w - 36) + (rnd() - 0.5) * 8, y: h - 20 - rnd() * 12, r: 15 + rnd() * 6 });
  }
  clumps.sort((p, q) => p.y - q.y);
  for (const cl of clumps) paintClump(g, cl.x, cl.y, cl.r, pal);
  if (flowers) {
    const cols = ['#ff7aa8', '#fff3b0', '#ffffff', '#ffb347'];
    for (let i = 0; i < 9; i++) {
      const cl = clumps[Math.floor(rnd() * clumps.length)];
      const px = Math.round(cl.x + (rnd() - 0.5) * cl.r * 1.2);
      const py = Math.round(cl.y + (rnd() - 0.3) * cl.r * 0.9);
      g.fillStyle = '#5a2a1a';
      g.fillRect(px - 1, py - 1, 6, 6);
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.fillRect(px, py, 4, 4);
    }
  }
  sceneryCache.set(key, c);
  return c;
}

function drawCobbleGround(ctx, width) {
  ctx.fillStyle = '#4a3624';
  ctx.fillRect(0, GROUND_Y, width, 76);
  const tints = ['#b9a880', '#a99a74', '#c4b48a', '#9f9068'];
  for (let row = 0; row < 4; row++) {
    const y = GROUND_Y + 6 + row * 17;
    const off = (row % 2) * 22;
    for (let x = -off, i = 0; x < width; x += 44, i++) {
      const t = tints[(i * 3 + row * 5) % tints.length];
      ctx.fillStyle = '#5b4630';
      ctx.fillRect(x + 1, y - 1, 42, 17);
      ctx.fillStyle = t;
      ctx.fillRect(x + 3, y + 1, 38, 13);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x + 3, y + 1, 38, 3);
      ctx.fillStyle = 'rgba(80,50,30,0.25)';
      ctx.fillRect(x + 3, y + 11, 38, 3);
    }
  }
  // grassy front edge with blades
  ctx.fillStyle = '#3f8f3f';
  ctx.fillRect(0, GROUND_Y - 4, width, 8);
  ctx.fillStyle = '#5ec35a';
  ctx.fillRect(0, GROUND_Y - 4, width, 3);
  for (let x = 0; x < width; x += 8) {
    const h = 4 + Math.abs(Math.sin(x * 0.37)) * 7;
    ctx.fillStyle = x % 16 === 0 ? '#7fdc6b' : '#3f8f3f';
    ctx.fillRect(x, GROUND_Y - 4 - h, 3, h);
  }
}

// Load VILLAGE time-of-day assets + sliced ENVIRONMENT.png props
function loadPixelAsset(src) {
  const img = new Image();
  const entry = { img, loaded: false };
  img.onload = () => { entry.loaded = true; };
  img.src = src;
  return entry;
}

const villageAssets = {
  morning: loadPixelAsset('/assets/scenes/village_morning.png'),
  sunset: loadPixelAsset('/assets/scenes/village_sunset.png'),
  night: loadPixelAsset('/assets/scenes/village_night.png'),
};
const envLampAsset = { loaded: false };
const envBushAsset = { loaded: false };
const house1MorningAsset = loadPixelAsset('/assets/scenes/house1_morning.png');
const house1SunsetAsset = loadPixelAsset('/assets/scenes/house1_sunset.png');
const house1NightAsset = loadPixelAsset('/assets/scenes/house1_night.png');
const lakeMorningAsset = loadPixelAsset('/assets/scenes/lake_morning.png');
const lakeSunsetAsset = loadPixelAsset('/assets/scenes/lake_sunset.png');
const lakeNightAsset = loadPixelAsset('/assets/scenes/lake_night.png');

const village2BgAsset = loadPixelAsset('/assets/scenes/village2_bg.png');
const village2MidAsset = loadPixelAsset('/assets/scenes/village2_mid.png');
const village2FgAsset = loadPixelAsset('/assets/scenes/village2_fg.png');
let village2MidMeta = null;
let village2FgMeta = null;
fetch('/assets/scenes/village2_mid.json').then((r) => r.json()).then((d) => { village2MidMeta = d; }).catch(() => {});
fetch('/assets/scenes/village2_fg.json').then((r) => r.json()).then((d) => { village2FgMeta = d; }).catch(() => {});

function drawFgProp(ctx, row, col, worldX, groundY, scale = 2) {
  if (!village2FgAsset.loaded || !village2FgMeta) return;
  const p = village2FgMeta.find((it) => it.row === row && it.col === col);
  if (!p) return;
  const dw = Math.round(p.w * scale);
  const dh = Math.round(p.h * scale);
  ctx.drawImage(village2FgAsset.img, p.x, p.y, p.w, p.h, Math.round(worldX - dw / 2), Math.round(groundY - dh), dw, dh);
}

function drawMidBuilding(ctx, name, worldX, groundY, scale = 2) {
  if (!village2MidAsset.loaded || !village2MidMeta || !village2MidMeta[name]) return;
  const m = village2MidMeta[name];
  const dw = Math.round(m.w * scale);
  const dh = Math.round(m.h * scale);
  ctx.drawImage(village2MidAsset.img, m.x, m.y, m.w, m.h, Math.round(worldX - dw / 2), Math.round(groundY - dh), dw, dh);
}

const VILLAGE2_LIGHTS = [
  { x: 185, y: 262, r: 22, color: '#ffcf66' }, // Library lanterns
  { x: 245, y: 262, r: 22, color: '#ffcf66' },
  { x: 356, y: 212, r: 24, color: '#ffb74d' }, // Library streetlamp
  { x: 545, y: 262, r: 22, color: '#ffcf66' }, // Seeds porch lantern
  { x: 642, y: 212, r: 20, color: '#ffcf66' }, // Bulletin left lantern
  { x: 838, y: 212, r: 20, color: '#ffcf66' }, // Bulletin right lantern
  { x: 922, y: 212, r: 24, color: '#ffb74d' }, // Market streetlamp
  { x: 1035, y: 260, r: 22, color: '#ffcf66' }, // Grocery lantern
];

function drawVillage2Scene(ctx, roomDef, mood, time) {
  const isNight = mood === 'night';
  const isSunset = mood === 'sunset';

  if (village2BgAsset.loaded) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(village2BgAsset.img, -110, -48, 1540, 514);
  }

  // Midground buildings aligned along upper edge of cobblestone street (y = 342)
  const midGroundY = 342;
  drawMidBuilding(ctx, 'library', 200, midGroundY, 2.45);
  drawMidBuilding(ctx, 'seeds', 495, midGroundY, 2.45);
  drawMidBuilding(ctx, 'bulletin', 750, midGroundY, 2.45);
  drawMidBuilding(ctx, 'grocery', 1050, midGroundY, 2.45);

  // Selected matching roadside props behind player (signpost, lamps, bench, market stall & cart)
  drawFgProp(ctx, 0, 3, 58, 346, 1.65);  // Directional signpost at left entrance
  drawFgProp(ctx, 0, 4, 354, 348, 1.75); // Streetlamp by Library
  drawFgProp(ctx, 2, 13, 675, 368, 1.85); // Wooden bench left of Bulletin
  drawFgProp(ctx, 2, 13, 825, 368, 1.85); // Wooden bench right of Bulletin
  drawFgProp(ctx, 0, 4, 924, 348, 1.75); // Streetlamp by Grocery
  drawFgProp(ctx, 0, 6, 1185, 350, 1.9); // Red-striped market stall
  drawFgProp(ctx, 0, 9, 1272, 356, 1.75); // Grain sack cart

  // Chimney smoke from Library, Seeds, and Grocery
  for (const [cx, cy, phase] of [[248, 22, 0], [505, 38, 1.7], [1002, 26, 3.1]]) {
    for (let p = 0; p < 4; p++) {
      const age = ((time * 0.4 + phase + p * 0.25) % 1);
      const sx = Math.round((cx + Math.sin(age * 6 + phase) * 6 + age * 12) / 2) * 2;
      const sy = Math.round((cy - age * 28) / 2) * 2;
      ctx.save();
      ctx.globalAlpha = (1 - age) * (isNight ? 0.28 : 0.45);
      ctx.fillStyle = isNight ? '#7f8cb8' : '#f4f7fb';
      ctx.fillRect(sx - 3, sy - 3, 6, 4);
      ctx.restore();
    }
  }

  // Night / Sunset atmosphere & subtle warm lantern glow
  if (isNight) {
    ctx.fillStyle = 'rgba(14, 20, 52, 0.36)';
    ctx.fillRect(0, 0, roomDef.width, 440);
  } else if (isSunset) {
    ctx.fillStyle = 'rgba(255, 130, 75, 0.14)';
    ctx.fillRect(0, 0, roomDef.width, 440);
  }
  if (isNight || isSunset) {
    const baseAlpha = isNight ? 0.34 : 0.16;
    for (let i = 0; i < VILLAGE2_LIGHTS.length; i++) {
      const L = VILLAGE2_LIGHTS[i];
      const flicker = 0.92 + 0.08 * Math.sin(time * 4.5 + i * 1.9);
      ctx.save();
      ctx.globalAlpha = baseAlpha * flicker;
      pixelGlow(ctx, L.x, L.y, Math.round(L.r * flicker), L.color);
      ctx.restore();
    }
  }
}

// Natural 2.5D sidescroller foreground layer drawn ON TOP of the character!
function drawVillage2Foreground(ctx, camX, mood) {
  if (!village2FgAsset.loaded || !village2FgMeta) return;
  ctx.save();
  // Subtle foreground parallax (1.06x) along bottom grass curb so props naturally overlap character boots/legs
  const fgShift = Math.round(camX * 1.06);
  ctx.translate(-fgShift, 0);
  ctx.imageSmoothingEnabled = false;

  const fgY = 442;
  drawFgProp(ctx, 1, 2, 120, fgY, 1.8);  // Mossy low stone wall
  drawFgProp(ctx, 2, 1, 240, fgY, 1.8);  // Leafy foreground bush
  drawFgProp(ctx, 1, 1, 385, fgY, 1.8);  // Bannered wooden fence
  drawFgProp(ctx, 2, 5, 535, fgY, 1.8);  // Flowering bush cluster
  drawFgProp(ctx, 1, 5, 695, fgY, 1.75); // Long flower planter box
  drawFgProp(ctx, 2, 14, 855, fgY, 1.8); // Wooden fence
  drawFgProp(ctx, 1, 2, 1020, fgY, 1.8); // Mossy stone wall
  drawFgProp(ctx, 2, 1, 1185, fgY, 1.8); // Leafy bush
  drawFgProp(ctx, 1, 1, 1320, fgY, 1.8); // Bannered fence

  if (mood === 'night') {
    ctx.fillStyle = 'rgba(14, 20, 52, 0.36)';
    ctx.fillRect(fgShift, 355, VIEW_W, 90);
  }
  ctx.restore();
}

const LAKE_LIGHTS = [
  { x: 82, y: 240, r: 20, color: '#ffcf66' },   // Left tree lantern
  { x: 918, y: 204, r: 20, color: '#ffcf66' },  // Cabin post lantern
  { x: 1055, y: 192, r: 14, color: '#ffd56b' }, // Cabin attic window
  { x: 1092, y: 224, r: 16, color: '#ffd56b' }, // Cabin porch window
  { x: 1132, y: 224, r: 16, color: '#ffd56b' }, // Cabin mid window
  { x: 1192, y: 224, r: 16, color: '#ffd56b' }, // Cabin right window
];

function drawLakeScene(ctx, roomDef, mood, time) {
  const isNight = mood === 'night';
  const isSunset = mood === 'sunset';
  const activeLake =
    isNight && lakeNightAsset.loaded ? lakeNightAsset :
    isSunset && lakeSunsetAsset.loaded ? lakeSunsetAsset :
    lakeMorningAsset;

  if (activeLake.loaded) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(activeLake.img, 0, 0, 1320, 440);
  }

  // Gentle lake surface ripples
  for (let r = 0; r < 14; r++) {
    const rx = Math.round((46 + ((time * 6 + r * 62) % 810)) / 2) * 2;
    const ry = 266 + (r % 5) * 14;
    ctx.save();
    ctx.globalAlpha = isNight ? 0.32 : isSunset ? 0.38 : 0.52;
    ctx.fillStyle = isNight ? '#72efdd' : isSunset ? '#ffd8be' : '#d8f6ff';
    ctx.fillRect(rx, ry, 10, 2);
    ctx.restore();
  }

  // Bobber ripple around pier fishing line (x = 534, y = 294)
  const rip = Math.round(((time * 7) % 10) / 2) * 2;
  ctx.save();
  ctx.globalAlpha = 0.55 * (1 - rip / 12);
  ctx.fillStyle = isNight ? '#9bf6ff' : '#ffffff';
  ctx.fillRect(534 - 4 - rip, 294, 8 + rip * 2, 2);
  ctx.restore();

  // Cabin chimney smoke (x = 1172, y = 52)
  for (let p = 0; p < 5; p++) {
    const age = ((time * 0.42 + p * 0.2) % 1);
    const sx = Math.round((1172 + Math.sin(age * 6) * 7 + age * 14) / 2) * 2;
    const sy = Math.round((52 - age * 38) / 2) * 2;
    ctx.save();
    ctx.globalAlpha = (1 - age) * (isNight ? 0.28 : 0.52);
    ctx.fillStyle = isNight ? '#7f8cb8' : isSunset ? '#e8d5e7' : '#f4f7fb';
    ctx.fillRect(sx - 3, sy - 3, 6, 4);
    ctx.restore();
  }

  // Subtle warm lantern & cabin window glow (on Sunset & Night when lanterns are lit, off on bright Morning)
  if (isNight || isSunset) {
    const baseAlpha = isNight ? 0.34 : 0.18;
    for (let i = 0; i < LAKE_LIGHTS.length; i++) {
      const L = LAKE_LIGHTS[i];
      const flicker = 0.92 + 0.08 * Math.sin(time * 4.5 + i * 1.7);
      ctx.save();
      ctx.globalAlpha = baseAlpha * flicker;
      pixelGlow(ctx, L.x, L.y, Math.round(L.r * flicker), L.color);
      ctx.restore();
    }
  }
}

const HOUSE1_LAMPS = [
  { x: 32, y: 168, r: 22, color: '#ffcf66' },
  { x: 164, y: 152, r: 22, color: '#ffcf66' },
  { x: 334, y: 152, r: 22, color: '#ffcf66' },
  { x: 580, y: 108, r: 28, color: '#ffd56b' },
  { x: 856, y: 152, r: 22, color: '#ffcf66' },
  { x: 1132, y: 168, r: 22, color: '#ffcf66' },
];

function drawHouse1Simulations(ctx, mood, time, beatPulse) {
  const isNight = mood === 'night';

  // 1. Subtle flickering warm pixel glow on the 6 hanging iron lanterns
  const lampAlpha = isNight ? 0.42 : 0.24;
  for (let i = 0; i < HOUSE1_LAMPS.length; i++) {
    const L = HOUSE1_LAMPS[i];
    const flicker = 0.9 + 0.1 * Math.sin(time * 5.2 + i * 2.1);
    ctx.save();
    ctx.globalAlpha = lampAlpha * flicker;
    pixelGlow(ctx, L.x, L.y, Math.round((L.r + beatPulse * 2) * flicker), L.color);
    ctx.restore();
  }

  // 2. Stone Fireplace (x = 921, y = 252): warm hearth glow + animated pixel flames & rising embers
  const fx = 921;
  const fy = 256;
  const fireFlicker = 0.88 + 0.12 * Math.sin(time * 9.5);
  ctx.save();
  ctx.globalAlpha = (isNight ? 0.5 : 0.34) * fireFlicker;
  pixelGlow(ctx, fx, fy - 4, Math.round(38 * fireFlicker), '#ff8c38');
  ctx.restore();

  // Animated pixel flame tongues inside hearth
  const flameCols = ['#ff5924', '#ff9f1c', '#ffe66d'];
  for (let f = 0; f < 5; f++) {
    const ox = (f - 2) * 8;
    const h = 6 + Math.round((Math.sin(time * 10 + f * 1.7) * 0.5 + 0.5) * 8);
    ctx.fillStyle = flameCols[f % flameCols.length];
    ctx.fillRect(fx + ox - 2, fy - h, 4, h);
    if (h > 9) {
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(fx + ox, fy - h + 2, 2, 4);
    }
  }

  // Rising glowing fire embers inside the fireplace
  for (let e = 0; e < 7; e++) {
    const age = ((time * 0.7 + e * 0.14) % 1);
    const ex = Math.round((fx + Math.sin(age * 7 + e * 2.1) * 12 + (e - 3) * 4) / 2) * 2;
    const ey = Math.round((fy - 6 - age * 22) / 2) * 2;
    ctx.save();
    ctx.globalAlpha = (1 - age) * 0.9;
    ctx.fillStyle = e % 2 === 0 ? '#ffe66d' : '#ff6b35';
    ctx.fillRect(ex, ey, 2, 2);
    ctx.restore();
  }

  // 3. Gentle sunlit dust motes near the center window (morning / sunset)
  if (!isNight) {
    for (let m = 0; m < 6; m++) {
      const mx = Math.round((515 + ((time * 10 + m * 22) % 130)) / 2) * 2;
      const my = Math.round((165 + Math.sin(time * 1.8 + m) * 18 + m * 14) / 2) * 2;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(mx, my, 2, 2);
      ctx.restore();
    }
  }

  // 4. Floating music note above the counter when Jukebox is playing
  if (beatPulse > 0.2) {
    const ny = Math.round((206 - ((time * 22) % 16)) / 2) * 2;
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('♪', 248 + Math.sin(time * 4) * 8, ny);
  }
}

const VILLAGE_LIGHTS = [
  // Amber Café cottage
  { x: 162, y: 164, r: 16, color: '#ffcf66' },
  { x: 194, y: 238, r: 14, color: '#ffcf66' },
  { x: 112, y: 230, r: 14, color: '#ffb74d' },
  { x: 274, y: 230, r: 14, color: '#ffb74d' },
  // The Jukebox pavilion
  { x: 505, y: 132, r: 16, color: '#ffd56b' },
  { x: 505, y: 248, r: 22, color: '#ffbe55' },
  { x: 408, y: 224, r: 15, color: '#ffb74d' },
  { x: 588, y: 224, r: 15, color: '#ffb74d' },
  // Arcade Room
  { x: 842, y: 156, r: 18, color: '#ffd56b' },
  { x: 720, y: 162, r: 14, color: '#ffd56b' },
  { x: 790, y: 226, r: 18, color: '#ffcf66' },
  { x: 832, y: 226, r: 18, color: '#ffcf66' },
  { x: 684, y: 242, r: 14, color: '#ffb74d' },
  { x: 894, y: 242, r: 14, color: '#ffb74d' },
  { x: 942, y: 234, r: 15, color: '#ffb74d' },
];

function drawVillageSimulations(ctx, mood, time, beatPulse) {
  const isNight = mood === 'night';
  const isSunset = mood === 'sunset';

  // 1. Subtle house & lantern warm pixel glows — on Night (0.32) & Sunset (0.18), off on bright Morning
  if (isNight || isSunset) {
    const baseAlpha = isNight ? 0.32 : 0.18;
    for (let i = 0; i < VILLAGE_LIGHTS.length; i++) {
      const L = VILLAGE_LIGHTS[i];
      const flicker = 0.92 + 0.08 * Math.sin(time * 4.5 + i * 1.9);
      const radius = Math.round((L.r + beatPulse * 2) * flicker);
      ctx.save();
      ctx.globalAlpha = baseAlpha * flicker;
      pixelGlow(ctx, L.x, L.y, radius, L.color);
      ctx.restore();
    }
  }

  // 2. Chimney Smoke (Amber Café & Arcade Room)
  for (const [cx, cy, phase] of [[242, 34, 0], [886, 34, 2.3]]) {
    for (let p = 0; p < 5; p++) {
      const age = ((time * 0.45 + phase + p * 0.2) % 1);
      const sx = Math.round((cx + Math.sin(age * 6 + phase) * 8 + age * 14) / 2) * 2;
      const sy = Math.round((cy - age * 40) / 2) * 2;
      const sz = age < 0.4 ? 6 : 8;
      ctx.save();
      ctx.globalAlpha = (1 - age) * (isNight ? 0.28 : 0.55);
      ctx.fillStyle = isNight ? '#7f8cb8' : '#f4f7fb';
      ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz - 2);
      ctx.restore();
    }
  }

  // 3. Fountain Water Simulation (slow, wider spread within tiers/basin, not over fountain)
  const fx = 1044;
  if (isNight) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    pixelGlow(ctx, fx, 282, 30, '#4ea8de');
    ctx.restore();
  }
  // Gentle arching water droplets from upper tier (y ~ 256) spreading wide into basin (y ~ 298)
  for (let d = 0; d < 12; d++) {
    const t = ((time * 0.65 + d / 12) % 1);
    const side = d % 2 === 0 ? 1 : -1;
    const spread = 12 + (d % 4) * 7; // wide spread ±12..33px
    const dx = Math.round((fx + side * (4 + t * spread)) / 2) * 2;
    const dy = Math.round((256 - Math.sin(t * Math.PI) * 5 + t * t * 40) / 2) * 2;
    ctx.save();
    ctx.globalAlpha = 0.75 * (1 - t * 0.35);
    ctx.fillStyle = d % 3 === 0 ? '#ffffff' : '#9bf6ff';
    ctx.fillRect(dx, dy, 2, 2);
    ctx.restore();
  }
  // Slow basin water surface ripples
  for (let r = 0; r < 6; r++) {
    const rx = Math.round((fx - 32 + ((time * 8 + r * 11) % 64)) / 2) * 2;
    const ry = 294 + (r % 3) * 4;
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = isNight ? '#72efdd' : '#e0fbfc';
    ctx.fillRect(rx, ry, 6, 2);
    ctx.restore();
  }

  // 4. Floating music note over "THE JUKEBOX" pavilion when playing
  if (beatPulse > 0.2) {
    const ny = Math.round((130 - ((time * 24) % 18)) / 2) * 2;
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('♪', 505 + Math.sin(time * 4) * 10, ny);
  }
}

// ---- ROOM 1: SUNLIT SQUARE ----
function drawSquareScene(ctx, roomDef, mood, time, beatPulse) {
  const asset = villageAssets[mood] || villageAssets.sunset;
  const fallback = villageAssets.sunset;
  const activeImg = asset.loaded ? asset.img : (fallback.loaded ? fallback.img : null);

  if (activeImg) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(activeImg, 0, -22, 1160, 496);
    drawVillageSimulations(ctx, mood, time, beatPulse);
    return;
  }

  const pal = getSkyPalette(mood);

  // Backdrop trees & ancient stone ruins
  for (const [tx, seed, variant] of [[452, 3, 'green'], [930, 5, 'green'], [1372, 8, 'autumn'], [30, 11, 'green']]) {
    ctx.drawImage(getTreeSprite(seed, 200, 260, variant), tx - 100, GROUND_Y - 244);
  }
  drawStoneRuins(ctx, 445, GROUND_Y);
  drawStoneRuins(ctx, 975, GROUND_Y);

  // Cobblestone ground + grassy edge
  drawCobbleGround(ctx, roomDef.width);

  // Cozy wooden picket fence behind the grassy edge (Summon Night town detail)
  for (let fx = 16; fx < roomDef.width; fx += 34) {
    if ((fx > 190 && fx < 260) || (fx > 1160 && fx < 1240) || (fx > 610 && fx < 730)) continue;
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(fx - 2, GROUND_Y - 38, 12, 36);
    ctx.fillStyle = '#8b6240';
    ctx.fillRect(fx, GROUND_Y - 36, 8, 34);
    ctx.fillStyle = '#b3865c';
    ctx.fillRect(fx, GROUND_Y - 36, 3, 32);
  }
  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(0, GROUND_Y - 24, roomDef.width, 4);

  // Building 1: Amber Café Exterior (Summon Night storybook timber cottage)
  // Stone foundation + warm plaster walls
  ctx.fillStyle = '#3a2412';
  ctx.fillRect(88, 126, 274, GROUND_Y - 126);
  ctx.fillStyle = '#f2e0c9';
  ctx.fillRect(94, 132, 262, GROUND_Y - 132);
  // Subtle plaster shading under eaves
  ctx.fillStyle = '#dfcab0';
  ctx.fillRect(94, 132, 262, 16);
  ctx.fillRect(94, 240, 262, 10);
  // Stone base foundation
  ctx.fillStyle = '#8d8378';
  ctx.fillRect(94, GROUND_Y - 30, 262, 30);
  ctx.fillStyle = '#a89f93';
  for (let sx = 98; sx < 350; sx += 26) {
    ctx.fillRect(sx, GROUND_Y - 26, 22, 10);
    ctx.fillRect(sx + 10, GROUND_Y - 12, 20, 10);
  }
  // Timber beams & half-timbering
  ctx.fillStyle = '#5a361b';
  ctx.fillRect(94, 132, 12, GROUND_Y - 132);
  ctx.fillRect(344, 132, 12, GROUND_Y - 132);
  ctx.fillRect(218, 132, 10, 104);
  ctx.fillRect(94, 230, 262, 12);
  ctx.fillStyle = '#875732';
  ctx.fillRect(96, 134, 4, GROUND_Y - 136);
  ctx.fillRect(346, 134, 4, GROUND_Y - 136);
  ctx.fillRect(96, 232, 258, 4);
  // Layered Terracotta pitched roof with curved cream gable trim
  ctx.fillStyle = '#3a2412';
  ctx.beginPath();
  ctx.moveTo(64, 138); ctx.lineTo(106, 72); ctx.lineTo(344, 72); ctx.lineTo(386, 138); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b94832';
  ctx.beginPath();
  ctx.moveTo(72, 134); ctx.lineTo(110, 78); ctx.lineTo(340, 78); ctx.lineTo(378, 134); ctx.closePath();
  ctx.fill();
  // Shingle rows
  for (let row = 0; row < 4; row++) {
    const ry = 84 + row * 12;
    const inset = (3 - row) * 8;
    ctx.fillStyle = row % 2 === 0 ? '#d9664a' : '#c8553d';
    for (let rx = 86 + inset; rx < 364 - inset; rx += 18) {
      ctx.fillRect(rx, ry, 14, 9);
      ctx.fillStyle = '#f09172';
      ctx.fillRect(rx, ry, 14, 2);
      ctx.fillStyle = row % 2 === 0 ? '#d9664a' : '#c8553d';
    }
  }
  // Cream wood eave trim
  ctx.fillStyle = '#e7d4b3';
  ctx.fillRect(68, 130, 314, 8);
  ctx.fillStyle = '#a88c66';
  ctx.fillRect(68, 136, 314, 3);
  // Glowing café upstairs windows + flower boxes
  for (const wx of [136, 276]) {
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(wx - 4, 156, 46, 48);
    ctx.fillStyle = '#8b5a34';
    ctx.fillRect(wx - 2, 158, 42, 44);
    ctx.fillStyle = pal.glow > 0.4 ? '#ffda79' : '#a8dadc';
    ctx.fillRect(wx + 2, 162, 34, 36);
    ctx.fillStyle = pal.glow > 0.4 ? '#fff6c2' : '#d8f3f7';
    ctx.fillRect(wx + 4, 164, 12, 14);
    ctx.fillStyle = '#5a361b';
    ctx.fillRect(wx + 18, 162, 3, 36);
    ctx.fillRect(wx + 2, 179, 34, 3);
    // Flower box under window
    ctx.fillStyle = '#6f422b';
    ctx.fillRect(wx - 4, 200, 46, 8);
    ctx.fillStyle = '#47ad47';
    ctx.fillRect(wx - 2, 196, 42, 6);
    ctx.fillStyle = '#ff7aa8';
    ctx.fillRect(wx + 4, 195, 5, 4);
    ctx.fillRect(wx + 24, 195, 5, 4);
    ctx.fillStyle = '#ffe599';
    ctx.fillRect(wx + 14, 194, 5, 4);
  }

  // Building 2: Guild Hall with jumpable Balcony (center)
  ctx.fillStyle = '#3a2412';
  ctx.fillRect(540, 108, 260, GROUND_Y - 108);
  ctx.fillStyle = '#ebdac1';
  ctx.fillRect(546, 114, 248, GROUND_Y - 114);
  ctx.fillStyle = '#d6c1a3';
  ctx.fillRect(546, 114, 248, 16);
  // Timber pilasters
  ctx.fillStyle = '#6b4528';
  ctx.fillRect(546, 114, 12, GROUND_Y - 114);
  ctx.fillRect(782, 114, 12, GROUND_Y - 114);
  ctx.fillRect(664, 114, 12, 134);
  // Slate-blue pitched GBA roof with shingles
  ctx.fillStyle = '#253147';
  ctx.beginPath();
  ctx.moveTo(520, 118); ctx.lineTo(558, 60); ctx.lineTo(782, 60); ctx.lineTo(820, 118); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#48738d';
  ctx.beginPath();
  ctx.moveTo(528, 114); ctx.lineTo(562, 66); ctx.lineTo(778, 66); ctx.lineTo(812, 114); ctx.closePath();
  ctx.fill();
  for (let row = 0; row < 3; row++) {
    const ry = 72 + row * 13;
    ctx.fillStyle = '#6da7c2';
    for (let rx = 556; rx < 782; rx += 20) ctx.fillRect(rx, ry, 14, 6);
  }
  ctx.fillStyle = '#e7d4b3';
  ctx.fillRect(524, 112, 292, 7);
  // Warm arched ground windows
  for (const wx of [580, 720]) {
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(wx, 286, 40, 48);
    ctx.fillStyle = pal.glow > 0.4 ? '#ffd166' : '#8ecae6';
    ctx.fillRect(wx + 4, 290, 32, 40);
    ctx.fillStyle = '#6b4528';
    ctx.fillRect(wx + 19, 290, 3, 40);
    ctx.fillRect(wx + 4, 308, 32, 3);
  }

  // Building 3: Starlight Arcade Exterior (right)
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(1040, 134, 270, GROUND_Y - 134);
  ctx.fillStyle = '#332e54';
  ctx.fillRect(1046, 140, 258, GROUND_Y - 140);
  // Neon pixel marquee
  ctx.fillStyle = '#1b1734';
  ctx.fillRect(1080, 162, 190, 44);
  const pulseCol = Math.sin(time * 4) > 0 ? '#00f5d4' : '#ff5d8f';
  ctx.strokeStyle = pulseCol;
  ctx.lineWidth = 3;
  ctx.strokeRect(1082, 164, 186, 40);
  ctx.fillStyle = '#fee440';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STARLIGHT ARCADE', 1175, 190);

  // Animated sparkling town fountain (x=670)
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(622, GROUND_Y - 26, 96, 26);
  ctx.fillStyle = '#b8b8c8';
  ctx.fillRect(626, GROUND_Y - 22, 88, 22);
  ctx.fillStyle = '#4ea8de';
  ctx.fillRect(632, GROUND_Y - 22, 76, 8);
  ctx.fillStyle = '#9ea3b0';
  ctx.fillRect(660, GROUND_Y - 52, 20, 32);
  // Water jets
  const jet = Math.sin(time * 8) * 3;
  ctx.fillStyle = '#ade8f4';
  ctx.fillRect(666, GROUND_Y - 64 + jet, 8, 14);
  ctx.fillRect(652, GROUND_Y - 52 - jet, 6, 18);
  ctx.fillRect(682, GROUND_Y - 52 - jet, 6, 18);

  // Jumpable platforms (awning, wooden balcony, porch)
  for (const p of roomDef.platforms) {
    ctx.fillStyle = '#2c1d18';
    ctx.fillRect(p.x - 2, p.y - 2, p.w + 4, 16);
    if (p.x < 400) {
      // Striped red/cream bakery awning
      for (let ax = 0; ax < p.w; ax += 20) {
        ctx.fillStyle = (ax / 20) % 2 === 0 ? '#d95d39' : '#fff3e2';
        ctx.fillRect(p.x + ax, p.y, Math.min(20, p.w - ax), 12);
      }
    } else {
      ctx.fillStyle = '#8d5524';
      ctx.fillRect(p.x, p.y, p.w, 12);
      ctx.fillStyle = '#b5743c';
      ctx.fillRect(p.x, p.y, p.w, 4);
      // Little wooden balcony railing
      ctx.fillStyle = '#5c3d2e';
      ctx.fillRect(p.x, p.y - 16, p.w, 3);
      for (let rx = p.x + 8; rx < p.x + p.w; rx += 22) {
        ctx.fillRect(rx, p.y - 16, 3, 16);
      }
    }
  }

  // Flowering bushes along the street
  for (const [bx, seed] of [[60, 1], [520, 2], [1000, 4], [1130, 6], [1290, 9]]) {
    ctx.drawImage(getBushSprite(seed), bx - 55, GROUND_Y - 44);
  }

  // Benches
  drawWoodenBench(ctx, 375, GROUND_Y);
  drawWoodenBench(ctx, 860, GROUND_Y);

  // Hanging lanterns along street
  for (const lx of [160, 440, 770, 1010]) {
    drawHangingLantern(ctx, lx, 224, time, pal.glow);
  }

  // Doors & Jukebox
  for (const d of roomDef.doors) drawDoor(ctx, d, pal.glow);
  drawJukebox(ctx, roomDef.jukebox, beatPulse, time, pal.glow);
}

// ---- ROOM 2: AMBER CAFÉ ----
function drawCafeScene(ctx, roomDef, mood, time, beatPulse) {
  const activeHouse =
    mood === 'night' && house1NightAsset.loaded ? house1NightAsset :
    mood === 'sunset' && house1SunsetAsset.loaded ? house1SunsetAsset :
    house1MorningAsset;
  if (activeHouse.loaded) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(activeHouse.img, 0, -48, 1160, 496);
    drawHouse1Simulations(ctx, mood, time, beatPulse);
    return;
  }

  const pal = getSkyPalette(mood);

  // Warm indoor oak wall
  ctx.fillStyle = '#3d281f';
  ctx.fillRect(0, 0, roomDef.width, GROUND_Y);
  ctx.fillStyle = '#52362a';
  for (let x = 0; x < roomDef.width; x += 48) {
    ctx.fillRect(x, 0, 44, GROUND_Y);
  }
  // Wainscoting wood trim
  ctx.fillStyle = '#2f1d16';
  ctx.fillRect(0, 270, roomDef.width, GROUND_Y - 270);
  ctx.fillStyle = '#734b35';
  ctx.fillRect(0, 266, roomDef.width, 6);

  // Panoramic café windows showing live sky & outside rain!
  for (const wx of [180, 560, 820]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, 76, 170, 134);
    ctx.clip();
    drawDitheredSky(ctx, pal.bands, 76, 134, wx + 170);
    if (pal.stars > 0) {
      ctx.fillStyle = '#fff3b0';
      for (let s = 0; s < 10; s++) {
        ctx.fillRect(wx + ((s * 37) % 156) + 6, 86 + ((s * 23) % 70), 2, 2);
      }
    }
    ctx.restore();
    // Window frame
    ctx.strokeStyle = '#2c1d18';
    ctx.lineWidth = 6;
    ctx.strokeRect(wx, 76, 170, 134);
    ctx.fillStyle = '#5c3a28';
    ctx.fillRect(wx + 83, 76, 4, 134);
    ctx.fillRect(wx, 142, 170, 4);
  }

  // Checkered cozy floor
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(0, GROUND_Y, roomDef.width, 76);
  for (let x = 0; x < roomDef.width; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#a87c56' : '#7f5838';
    ctx.fillRect(x, GROUND_Y + 3, 32, 34);
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#7f5838' : '#a87c56';
    ctx.fillRect(x, GROUND_Y + 37, 32, 34);
  }

  // Espresso bar counter (left-center)
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(210, GROUND_Y - 46, 220, 46);
  ctx.fillStyle = '#6f422b';
  ctx.fillRect(214, GROUND_Y - 42, 212, 42);
  ctx.fillStyle = '#c48352';
  ctx.fillRect(206, GROUND_Y - 48, 228, 8);
  // Steaming espresso machine
  ctx.fillStyle = '#3a3f4b';
  ctx.fillRect(240, GROUND_Y - 76, 36, 28);
  ctx.fillStyle = '#d4a373';
  ctx.fillRect(246, GROUND_Y - 70, 24, 8);
  // Animated coffee steam
  const st = (time * 18) % 16;
  ctx.fillStyle = 'rgba(255, 248, 235, 0.55)';
  ctx.fillRect(256, GROUND_Y - 84 - st, 4, 6);
  ctx.fillRect(262, GROUND_Y - 90 - ((st + 7) % 16), 3, 5);
  // Barstools
  for (const sx of [330, 390]) {
    ctx.fillStyle = '#2c1d18';
    ctx.fillRect(sx - 12, GROUND_Y - 22, 24, 6);
    ctx.fillRect(sx - 3, GROUND_Y - 16, 6, 16);
    ctx.fillStyle = '#c8553d';
    ctx.fillRect(sx - 10, GROUND_Y - 21, 20, 4);
  }

  // Cozy Café Booth (right-center)
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(710, GROUND_Y - 38, 140, 38);
  ctx.fillStyle = '#9e3a42';
  ctx.fillRect(714, GROUND_Y - 34, 34, 34);
  ctx.fillRect(812, GROUND_Y - 34, 34, 34);
  // Wooden table + warm candle
  ctx.fillStyle = '#b5743c';
  ctx.fillRect(752, GROUND_Y - 32, 56, 8);
  ctx.fillStyle = '#6f422b';
  ctx.fillRect(776, GROUND_Y - 24, 8, 24);
  ctx.fillStyle = '#ffe599';
  ctx.fillRect(778, GROUND_Y - 40, 4, 8);
  ctx.fillStyle = '#ff9f1c';
  ctx.fillRect(778, GROUND_Y - 44 - (Math.sin(time * 10) > 0 ? 1 : 0), 4, 4);

  // Jumpable Loft Mezzanine + Step
  for (const p of roomDef.platforms) {
    ctx.fillStyle = '#2c1d18';
    ctx.fillRect(p.x - 2, p.y - 2, p.w + 4, 16);
    ctx.fillStyle = '#7f4f24';
    ctx.fillRect(p.x, p.y, p.w, 12);
    ctx.fillStyle = '#b07d4f';
    ctx.fillRect(p.x, p.y, p.w, 4);
  }
  // Bookshelf & plush sofa on Loft
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(620, 174, 88, 70);
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(624, 178, 80, 66);
  const bookCols = ['#e76f51', '#2a9d8f', '#e9c46a', '#4e8098', '#c85a68'];
  for (let row = 0; row < 3; row++) {
    for (let b = 0; b < 8; b++) {
      ctx.fillStyle = bookCols[(row * 3 + b) % bookCols.length];
      ctx.fillRect(628 + b * 9, 184 + row * 20, 7, 14);
    }
  }
  // Loft sofa
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(444, 214, 108, 30);
  ctx.fillStyle = '#c8553d';
  ctx.fillRect(448, 218, 100, 26);
  ctx.fillStyle = '#e07a5f';
  ctx.fillRect(454, 224, 88, 14);

  // Warm glowing pendant lights
  for (const lx of [260, 480, 760, 940]) {
    drawHangingLantern(ctx, lx, 64, time, 0.95);
  }

  for (const d of roomDef.doors) drawDoor(ctx, d, 0.9);
  drawJukebox(ctx, roomDef.jukebox, beatPulse, time, 0.9);
}

// ---- ROOM 3: STARLIGHT ARCADE ----
function drawArcadeCabinet(ctx, cab, summary, time, beatPulse) {
  const x = Math.round(cab.x);
  const y = Math.round(cab.y);

  // Stepped pixel neon glow under cabinet (no radial gradient)
  pixelGlow(ctx, x, y - 40, 62 + Math.round(beatPulse * 8), cab.id === 'chess' ? '#f5d76e' : '#00f5d4');

  // Cabinet silhouette
  ctx.fillStyle = '#181425';
  ctx.fillRect(x - 32, y - 92, 64, 92);
  ctx.fillStyle = cab.accent;
  ctx.fillRect(x - 28, y - 88, 56, 86);
  // Marquee header
  ctx.fillStyle = '#1b1734';
  ctx.fillRect(x - 26, y - 84, 52, 16);
  ctx.fillStyle = cab.color;
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(cab.title, x, y - 73);

  // Glowing animated CRT screen
  ctx.fillStyle = '#101424';
  ctx.fillRect(x - 22, y - 64, 44, 30);
  if (cab.id === 'chess') {
    // Tiny animated checkerboard on CRT
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f4e3c1' : '#7f5539';
        ctx.fillRect(x - 18 + c * 6, y - 60 + r * 6, 6, 6);
      }
    }
  } else {
    // Tiny animated racing track + cars on CRT
    ctx.fillStyle = '#2d3142';
    ctx.fillRect(x - 18, y - 60, 36, 22);
    ctx.fillStyle = '#00f5d4';
    const cx = x - 14 + Math.round(((time * 24) % 28));
    ctx.fillRect(cx, y - 54, 6, 4);
    ctx.fillStyle = '#ff5d8f';
    ctx.fillRect(x - 14 + Math.round(((time * 19 + 12) % 28)), y - 46, 6, 4);
  }

  // Control deck & joystick
  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(x - 28, y - 32, 56, 8);
  ctx.fillStyle = '#ff5d8f';
  ctx.fillRect(x - 14, y - 36, 4, 5);
  ctx.fillStyle = '#fee440';
  ctx.fillRect(x + 6, y - 31, 4, 3);
  ctx.fillRect(x + 13, y - 31, 4, 3);

  // Live player badge floating above cabinet
  const active = summary?.[cab.id]?.activePlayers || [];
  if (active.length > 0) {
    const label = active.length === 1 ? `Playing: ${active[0]}` : `${active.length} Playing`;
    ctx.fillStyle = 'rgba(20, 16, 36, 0.85)';
    ctx.fillRect(x - 52, y - 116, 104, 16);
    ctx.strokeStyle = cab.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 52, y - 116, 104, 16);
    ctx.fillStyle = cab.color;
    ctx.font = 'bold 9px monospace';
    ctx.fillText(label.slice(0, 18), x, y - 105);
  }
}

function drawArcadeScene(ctx, roomDef, mood, time, beatPulse, arcadeSummary) {
  // Deep cozy retro arcade interior (dithered pixel bands)
  drawDitheredSky(ctx, ['#141026', '#1b1634', '#231c42', '#2b224f'], 0, GROUND_Y, roomDef.width);

  // Decorative background neon grid lines
  ctx.strokeStyle = 'rgba(155, 93, 229, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x < roomDef.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, GROUND_Y); ctx.stroke();
  }
  for (let y = 0; y < GROUND_Y; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(roomDef.width, y); ctx.stroke();
  }

  // Big glowing pixel banner
  ctx.fillStyle = '#120f24';
  ctx.fillRect(420, 42, 410, 56);
  ctx.strokeStyle = beatPulse > 0.5 ? '#00f5d4' : '#ff5d8f';
  ctx.lineWidth = 3;
  ctx.strokeRect(420, 42, 410, 56);
  ctx.fillStyle = '#fee440';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('★ STARLIGHT ARCADE ★', 625, 78);

  // Starlight carpet floor
  ctx.fillStyle = '#141026';
  ctx.fillRect(0, GROUND_Y, roomDef.width, 76);
  ctx.fillStyle = '#2d2354';
  ctx.fillRect(0, GROUND_Y + 4, roomDef.width, 68);
  for (let x = 16; x < roomDef.width; x += 52) {
    ctx.fillStyle = (x / 52) % 2 === 0 ? '#ff5d8f' : '#00f5d4';
    ctx.fillRect(x, GROUND_Y + 18, 4, 4);
    ctx.fillStyle = '#fee440';
    ctx.fillRect(x + 24, GROUND_Y + 42, 3, 3);
  }

  // Decorative background cabinets (non-interactive scenery)
  for (const bx of [350, 610, 860]) {
    ctx.fillStyle = 'rgba(20, 16, 36, 0.65)';
    ctx.fillRect(bx - 20, GROUND_Y - 76, 40, 76);
    ctx.fillStyle = 'rgba(155, 93, 229, 0.45)';
    ctx.fillRect(bx - 14, GROUND_Y - 58, 28, 20);
  }

  // Catwalk platforms
  for (const p of roomDef.platforms) {
    ctx.fillStyle = '#141026';
    ctx.fillRect(p.x - 2, p.y - 2, p.w + 4, 14);
    ctx.fillStyle = '#483b75';
    ctx.fillRect(p.x, p.y, p.w, 10);
    ctx.fillStyle = '#00f5d4';
    ctx.fillRect(p.x, p.y, p.w, 2);
  }

  // Arcade lounge couch
  ctx.fillStyle = '#141026';
  ctx.fillRect(920, GROUND_Y - 30, 80, 30);
  ctx.fillStyle = '#9b5de5';
  ctx.fillRect(924, GROUND_Y - 26, 72, 26);

  // Interactive Playable Arcade Cabinets!
  for (const cab of roomDef.cabinets) {
    drawArcadeCabinet(ctx, cab, arcadeSummary, time, beatPulse);
  }

  for (const d of roomDef.doors) drawDoor(ctx, d, 1);
  drawJukebox(ctx, roomDef.jukebox, beatPulse, time, 1);
}

// Main world renderer (background + room + ambient particles/rain/mood tint)
export function renderRoomBackground(ctx, roomDef, camX, mood, rain, time, beatPulse, arcadeSummary) {
  ctx.save();
  if (roomDef.id === 'square' && !villageAssets.sunset.loaded && !villageAssets.morning.loaded) {
    drawSky(ctx, camX, mood, time);
  }

  ctx.translate(-Math.round(camX), 0);

  if (roomDef.id === 'lake') {
    drawLakeScene(ctx, roomDef, mood, time);
  } else if (roomDef.id === 'village2') {
    drawVillage2Scene(ctx, roomDef, mood, time);
  } else if (roomDef.id === 'square') {
    drawSquareScene(ctx, roomDef, mood, time, beatPulse);
  } else if (roomDef.id === 'cafe') {
    drawCafeScene(ctx, roomDef, mood, time, beatPulse);
  } else {
    drawArcadeScene(ctx, roomDef, mood, time, beatPulse, arcadeSummary);
  }

  ctx.restore();
}

export function renderRoomForeground(ctx, roomDef, camX, mood, rain, time) {
  const pal = getSkyPalette(mood);

  // Ambient particles: leaves drifting in morning/sunset, glowing fireflies at night, sparkles in arcade
  ctx.save();
  ctx.translate(-Math.round(camX), 0);
  for (let i = 0; i < ambientParticles.length; i++) {
    const p = ambientParticles[i];
    const isLeaf = mood !== 'night' && roomDef.id === 'square';
    const px = Math.round(((p.x + time * (isLeaf ? p.speed * 1.15 : p.speed) + Math.sin(time * 2.2 + p.phase) * 20) % roomDef.width + roomDef.width) % roomDef.width / 2) * 2;
    const py = Math.round(((p.y + Math.sin(time * 1.6 + p.phase) * 14 + (mood === 'night' ? 0 : time * 14)) % (GROUND_Y - 12)) / 2) * 2;
    if (roomDef.id === 'arcade') {
      ctx.fillStyle = p.size === 4 ? 'rgba(0, 245, 212, 0.4)' : 'rgba(255, 93, 143, 0.4)';
      ctx.fillRect(px, py, 2, 2);
    } else if (mood === 'night') {
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 3.2 + p.phase));
      ctx.fillStyle = `rgba(255, 236, 120, ${pulse * 0.85})`;
      ctx.fillRect(px, py, 4, 4);
      ctx.fillStyle = `rgba(217, 237, 146, ${pulse * 0.45})`;
      ctx.fillRect(px - 2, py, 8, 4);
    } else {
      // Drifting pixel leaves & sunlit motes
      const leafCols = ['#5ec35a', '#8fe05f', '#f4d35e', '#f79d65'];
      ctx.fillStyle = leafCols[i % leafCols.length];
      ctx.fillRect(px, py, 4, 2);
    }
  }
  ctx.restore();

  // Gentle cozy rain streaks (visible outdoors in Square, and softer through windows in Café)
  if (rain && roomDef.id !== 'arcade') {
    ctx.save();
    ctx.strokeStyle = roomDef.id === 'cafe' ? 'rgba(180, 215, 255, 0.16)' : 'rgba(185, 220, 255, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const r of rainDrops) {
      const rx = ((r.x - time * 90) % VIEW_W + VIEW_W) % VIEW_W;
      const ry = (r.y + time * r.speed) % VIEW_H;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 12);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Natural foreground occlusion layer drawn ON TOP of characters
  if (roomDef.id === 'village2') {
    drawVillage2Foreground(ctx, camX, mood);
  }

  // Only apply color tint when falling back to procedural sky (custom morning/sunset/night PNGs already have their own lighting!)
  if (roomDef.id === 'square' && !villageAssets.sunset.loaded && !villageAssets.morning.loaded && pal.tint) {
    ctx.fillStyle = pal.tint;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

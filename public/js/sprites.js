// Modular Summon Night GBA-inspired character renderer (built on charengine.js)
// Characters are rasterised with auto-outlines + cel shading, cached per pose/appearance.
import * as E from './charengine.js';

export const SPRITE_W = E.W;
export const SPRITE_H = E.H;
const OUTLINE = '#2c1d18';

// Load sliced 6-frame hero sheet (6 cols x 8 rows of 64x64 frames)
export const charImg = new Image();
export let charLoaded = false;
charImg.onload = () => { charLoaded = true; };
charImg.src = '/assets/sprites/hero_webp_sheet.png?v=129';

// Row order in hero_webp_sheet.png: 0:idle_l, 1:idle_r, 2:walk_l, 3:walk_r, 4:run_l, 5:run_r, 6:jump_l, 7:jump_r
function getHeroWebpCell(anim, sitting, facing, time, musicPulse) {
  const isLeft = facing === -1;
  let row = isLeft ? 0 : 1;
  let col = Math.floor(time * 7) % 6;
  let bobY = 0;

  if (anim === 'run') {
    row = isLeft ? 4 : 5;
    col = Math.floor(time * 13) % 6;
  } else if (anim === 'walk') {
    row = isLeft ? 2 : 3;
    col = Math.floor(time * 10) % 6;
  } else if (anim === 'jump') {
    row = isLeft ? 6 : 7;
    col = Math.floor(time * 9) % 6;
  } else if (sitting || anim === 'sit' || anim === 'sleep') {
    row = isLeft ? 6 : 7;
    col = 0; // crouched rest pose
    bobY = 2;
  } else if (anim === 'dance') {
    row = Math.floor(time * 4) % 2 === 0 ? 6 : 7;
    col = 1 + (Math.floor(time * 8) % 4);
  } else if (anim === 'cheer') {
    row = isLeft ? 6 : 7;
    col = 1 + (Math.floor(time * 8) % 3);
  } else if (anim === 'wave') {
    row = isLeft ? 6 : 7;
    col = Math.floor(time * 6) % 2 === 0 ? 1 : 2;
  } else if (musicPulse > 0.72) {
    bobY = 2;
  }
  return { row, col, bobY };
}

export const baseCharImg = new Image();
export let baseCharLoaded = false;
baseCharImg.onload = () => { baseCharLoaded = true; };
baseCharImg.src = '/assets/sprites/basechar_sheet.png';

function getSheetFrame(anim, sitting, facing, time, musicPulse, idleFront = false) {
  const isLeft = facing === -1;
  let frame = isLeft ? 3 : 2;
  let bobY = 0;

  if (anim === 'run') {
    const step = Math.floor(time * 12) % 2;
    frame = step === 0 ? (isLeft ? 7 : 6) : (isLeft ? 5 : 4);
  } else if (anim === 'walk') {
    const step = Math.floor(time * 7.5) % 2;
    frame = step === 0 ? (isLeft ? 5 : 4) : (isLeft ? 3 : 2);
  } else if (anim === 'jump') {
    frame = isLeft ? 7 : 6;
  } else if (sitting || anim === 'sit' || anim === 'sleep') {
    frame = isLeft ? 8 : 9;
  } else if (anim === 'dance') {
    const danceFrames = [0, 4, 1, 5];
    frame = danceFrames[Math.floor(time * 6) % danceFrames.length];
  } else if (anim === 'cheer') {
    frame = Math.floor(time * 6) % 2 === 0 ? 0 : (isLeft ? 7 : 6);
  } else if (anim === 'wave') {
    frame = Math.floor(time * 4) % 2 === 0 ? 0 : (isLeft ? 3 : 2);
  } else if (idleFront) {
    frame = 0;
  } else if (musicPulse > 0.72) {
    bobY = 2;
  }
  return { frame, bobY };
}

// ---------- custom PNG layer cache (user drawn pixel art) ----------
const imageCache = new Map();
const imageIds = new Map();

export function getCachedImage(dataUrl) {
  if (!dataUrl) return null;
  let entry = imageCache.get(dataUrl);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false };
    img.onload = () => {
      entry.loaded = true;
    };
    img.src = dataUrl;
    imageCache.set(dataUrl, entry);
  }
  return entry.loaded ? entry.img : null;
}

function imageKey(dataUrl) {
  if (!dataUrl) return '';
  const img = getCachedImage(dataUrl);
  if (!img) return 'p';
  if (!imageIds.has(dataUrl)) imageIds.set(dataUrl, imageIds.size + 1);
  return 'i' + imageIds.get(dataUrl);
}

// kept for compatibility
export function shadeHex(hex, amount) {
  const [r, g, b] = E.hexToRgb(hex);
  return E.rgbToHex(r + amount, g + amount, b + amount);
}

// ---------- layer -> canvas blit ----------
const tmpCanvas = document.createElement('canvas');
tmpCanvas.width = E.W;
tmpCanvas.height = E.H;
const tmpCtx = tmpCanvas.getContext('2d');
const rgbCache = new Map();
function rgbOf(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    v = E.hexToRgb(hex);
    rgbCache.set(hex, v);
  }
  return v;
}

export function blitLayer(ctx, layer, dx = 0, dy = 0) {
  if (!layer) return;
  const img = tmpCtx.createImageData(E.W, E.H);
  const d = img.data;
  for (let i = 0; i < layer.length; i++) {
    const c = layer[i];
    if (!c) continue;
    const [r, g, b] = rgbOf(c);
    d[i * 4] = r;
    d[i * 4 + 1] = g;
    d[i * 4 + 2] = b;
    d[i * 4 + 3] = 255;
  }
  tmpCtx.putImageData(img, 0, 0);
  ctx.drawImage(tmpCanvas, dx, dy);
}

function poseOf(opts = {}) {
  return E.defaultPose({
    bodyY: opts.bodyY || 0,
    headY: opts.headY || 0,
    legL: opts.legL || 0,
    legR: opts.legR || 0,
    armL: opts.armL || 0,
    armR: opts.armR || 0,
    sitting: !!opts.sitting,
    expression: opts.expression || 'normal',
    blinking: !!opts.blinking,
    time: opts.time || 0,
  });
}

// ---------- part renderers used by the Pixel Studio ----------
export function drawMannequinBase(ctx, skin = '#f6d2b5', opts = {}) {
  const a = { skin };
  const p = poseOf(opts);
  blitLayer(ctx, E.buildBody(a, p));
  blitLayer(ctx, E.buildHead(a, p));
}
export function drawFace(ctx, appearance, opts = {}) {
  blitLayer(ctx, E.buildFace(appearance, poseOf(opts)));
}
export function drawOutfitPreset(ctx, appearance, opts = {}) {
  blitLayer(ctx, E.buildOutfit(appearance, poseOf(opts)));
}
export function drawHairPreset(ctx, appearance, opts = {}) {
  const p = poseOf(opts);
  blitLayer(ctx, E.buildHairBack(appearance, p));
  blitLayer(ctx, E.buildHairFront(appearance, p));
}
export function drawHatPreset(ctx, appearance, opts = {}) {
  blitLayer(ctx, E.buildHat(appearance, poseOf(opts)));
}

// ---------- full character composite (cached) ----------
const compositeCache = new Map();

function composeCharacter(a, pose, ci) {
  const c = document.createElement('canvas');
  c.width = E.W;
  c.height = E.H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const blank = !!a.useBlankMannequin;

  if (!blank && !ci.hair) blitLayer(g, E.buildHairBack(a, pose));
  blitLayer(g, E.buildBody(a, pose));
  if (ci.outfit) g.drawImage(ci.outfit, 0, pose.bodyY);
  else if (!blank) blitLayer(g, E.buildOutfit(a, pose));
  blitLayer(g, E.buildHead(a, pose));
  blitLayer(g, E.buildFace(a, pose));
  if (ci.hair) g.drawImage(ci.hair, 0, pose.headY);
  else if (!blank) blitLayer(g, E.buildHairFront(a, pose));
  if (ci.hat) g.drawImage(ci.hat, 0, pose.headY);
  else if (!blank) blitLayer(g, E.buildHat(a, pose));
  if (ci.overlay) g.drawImage(ci.overlay, 0, pose.bodyY);
  if (pose.prop) blitLayer(g, E.buildProp(pose.prop, pose));
  return c;
}

function getCharacterCanvas(a, pose) {
  const custom = a.customLayers || {};
  const ci = {
    hair: getCachedImage(custom.hair),
    outfit: getCachedImage(custom.outfit),
    hat: getCachedImage(custom.hat),
    overlay: getCachedImage(custom.overlay),
  };
  const key = [
    a.skin, a.hairStyle, a.hairColor, a.eyeColor, a.outfitStyle, a.outfitColor, a.outfitAccent, a.hatStyle, a.hatColor, a.useBlankMannequin ? 1 : 0,
    imageKey(custom.hair), imageKey(custom.outfit), imageKey(custom.hat), imageKey(custom.overlay),
    pose.bodyY, pose.headY, pose.legL, pose.legR, pose.armL, pose.armR, pose.sitting ? 1 : 0, pose.expression, pose.blinking ? 1 : 0,
    pose.prop || '', pose.propPhase ?? '',
  ].join('|');
  let c = compositeCache.get(key);
  if (!c) {
    if (compositeCache.size > 700) compositeCache.clear();
    c = composeCharacter(a, pose, ci);
    compositeCache.set(key, c);
  }
  return c;
}

export function drawCharacter(targetCtx, appearance, worldX, worldY, opts = {}) {
  const scale = opts.scale || 2;
  const facing = opts.facing === -1 ? -1 : 1;
  const anim = opts.anim || 'idle';
  const time = opts.time || 0;
  const sitting = !!opts.sitting || anim === 'sit';
  const musicPulse = opts.musicPulse || 0;
  const expression = opts.expression || (anim === 'sleep' ? 'sleep' : anim === 'cheer' ? 'cheer' : 'normal');

  const seed = opts.seed || 0;
  const blinkCycle = (time + seed * 1.37) % 4.4;
  const blinking = blinkCycle > 4.25;

  let bodyY = 0, headY = 0, legL = 0, legR = 0, armL = 0, armR = 0;

  if (anim === 'walk') {
    const step = Math.sin(time * 12);
    legL = step > 0 ? -2 : 1;
    legR = step > 0 ? 1 : -2;
    armL = step > 0 ? 2 : -2;
    armR = -armL;
    bodyY = Math.abs(step) > 0.6 ? -1 : 0;
    headY = bodyY;
  } else if (anim === 'jump') {
    legL = -2; legR = -1; armL = -4; armR = -4; bodyY = -1; headY = -1;
  } else if (anim === 'dance') {
    const beat = Math.sin(time * 9);
    bodyY = beat > 0 ? -2 : 0;
    headY = bodyY;
    armL = beat > 0 ? -5 : 0;
    armR = beat > 0 ? 0 : -5;
    legL = beat > 0 ? -1 : 0;
    legR = beat > 0 ? 0 : -1;
  } else if (anim === 'wave') {
    armR = Math.sin(time * 14) > 0 ? -6 : -4;
    headY = Math.sin(time * 7) > 0 ? -1 : 0;
  } else if (anim === 'cheer') {
    const hop = Math.abs(Math.sin(time * 8));
    bodyY = hop > 0.5 ? -3 : 0;
    headY = bodyY;
    armL = -6; armR = -6;
  } else if (anim === 'sleep') {
    bodyY = 2;
    headY = Math.sin(time * 2) > 0 ? 3 : 2;
  } else if (sitting) {
    bodyY = 1;
    headY = 1 + (musicPulse > 0.65 ? 1 : 0);
  } else {
    const breathe = Math.sin(time * 2.6 + seed) > 0.55 ? 1 : 0;
    headY = breathe + (musicPulse > 0.7 ? 1 : 0);
  }

  const pose = E.defaultPose({
    bodyY, headY, legL, legR, armL, armR, sitting,
    expression: anim === 'walk' && expression === 'normal' ? 'normal' : expression,
    blinking,
    prop: opts.prop || null,
    propPhase: opts.prop === 'coffee' ? Math.floor(time * 4) % 3 : opts.prop === 'glowstick' ? Math.floor(time * 3) % 4 : 0,
  });

  const sprite = getCharacterCanvas(appearance, pose);

  // snap to the pixel grid so sprite pixels line up with the 2x2 world pixels
  const q = Math.max(1, Math.round(scale));
  const sx = Math.round(worldX / q) * q;
  const sy = Math.round(worldY / q) * q;

  targetCtx.save();
  targetCtx.fillStyle = 'rgba(28, 18, 24, 0.3)';
  const sw = 14 * q;
  targetCtx.fillRect(sx - sw, sy - 4, sw * 2, 4);
  targetCtx.fillRect(sx - sw + 4, sy - 6, (sw - 4) * 2, 2);
  targetCtx.fillRect(sx - sw + 4, sy, (sw - 4) * 2, 2);

  targetCtx.imageSmoothingEnabled = false;

  // Render hero_webp_sheet.png (6x8) with per-slice custom spriteEdits support
  if (charLoaded) {
    const { row, col, bobY } = getHeroWebpCell(anim, sitting, facing, time, musicPulse);
    const drawSize = Math.round(64 * scale);
    const editUrl = appearance?.spriteEdits?.[`${row}_${col}`];
    const editImg = editUrl ? getCachedImage(editUrl) : null;

    targetCtx.translate(sx, sy + bobY);
    if (editImg) {
      targetCtx.drawImage(editImg, -Math.round(drawSize / 2), -drawSize + Math.round(4 * scale), drawSize, drawSize);
    } else {
      targetCtx.drawImage(
        charImg,
        col * 128,
        row * 128,
        128,
        128,
        -Math.round(drawSize / 2),
        -drawSize + Math.round(4 * scale),
        drawSize,
        drawSize
      );
    }
    targetCtx.restore();
    return;
  }

  targetCtx.translate(sx, Math.round(sy - 38 * scale));
  if (facing === -1) targetCtx.scale(-1, 1);
  targetCtx.drawImage(sprite, -Math.round((E.W * scale) / 2), 0, E.W * scale, E.H * scale);
  targetCtx.restore();
}

// ---------- classic MMO overhead pixel emote bubble ----------
export function drawEmoteBubble(ctx, x, y, emote, ageSec) {
  const pop = ageSec < 0.15 ? 0.5 + (ageSec / 0.15) * 0.65 : ageSec < 0.25 ? 1.15 - ((ageSec - 0.15) / 0.1) * 0.15 : 1;
  const alpha = ageSec > 2.6 ? Math.max(0, 1 - (ageSec - 2.6) / 0.6) : 1;
  const bob = Math.sin(ageSec * 6) * 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), Math.round(y + bob));
  ctx.scale(pop, pop);

  const w = 30;
  const h = 26;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-w / 2 - 2, -h - 2, w + 4, h + 4);
  ctx.fillStyle = '#fff9ec';
  ctx.fillRect(-w / 2, -h, w, h);
  ctx.fillStyle = '#e8d5b5';
  ctx.fillRect(-w / 2, -3, w, 3);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-4, 2, 8, 4);
  ctx.fillStyle = '#fff9ec';
  ctx.fillRect(-2, 0, 4, 4);

  const cx = 0;
  const cy = -h / 2;
  if (emote === 'heart') {
    ctx.fillStyle = '#e63946';
    ctx.fillRect(cx - 6, cy - 4, 5, 5);
    ctx.fillRect(cx + 1, cy - 4, 5, 5);
    ctx.fillRect(cx - 4, cy + 1, 8, 3);
    ctx.fillRect(cx - 2, cy + 4, 4, 2);
    ctx.fillStyle = '#ffb3c1';
    ctx.fillRect(cx - 5, cy - 3, 2, 2);
  } else if (emote === 'sweat') {
    ctx.fillStyle = '#48cae4';
    ctx.fillRect(cx - 2, cy - 6, 4, 4);
    ctx.fillRect(cx - 4, cy - 2, 8, 6);
    ctx.fillRect(cx - 2, cy + 4, 4, 2);
    ctx.fillStyle = '#caf0f8';
    ctx.fillRect(cx - 2, cy - 1, 2, 3);
  } else if (emote === 'music') {
    ctx.fillStyle = '#f77f00';
    ctx.fillRect(cx - 4, cy - 6, 10, 3);
    ctx.fillRect(cx - 4, cy - 4, 2, 8);
    ctx.fillRect(cx + 4, cy - 4, 2, 7);
    ctx.fillRect(cx - 7, cy + 2, 5, 4);
    ctx.fillRect(cx + 1, cy + 1, 5, 4);
  } else if (emote === 'laugh') {
    ctx.fillStyle = '#e76f51';
    ctx.fillRect(cx - 6, cy - 4, 4, 2);
    ctx.fillRect(cx + 2, cy - 4, 4, 2);
    ctx.fillRect(cx - 5, cy + 1, 10, 5);
    ctx.fillStyle = '#fff9ec';
    ctx.fillRect(cx - 3, cy + 2, 6, 2);
  } else if (emote === 'zzz') {
    ctx.fillStyle = '#5e60ce';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Zzz', cx, cy + 4);
  } else if (emote === 'shock') {
    ctx.fillStyle = '#d62828';
    ctx.fillRect(cx - 2, cy - 7, 4, 9);
    ctx.fillRect(cx - 2, cy + 4, 4, 3);
  } else if (emote === 'think') {
    ctx.fillStyle = '#457b9d';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('?', cx, cy + 5);
  } else if (emote === 'angry') {
    ctx.fillStyle = '#d62828';
    ctx.fillRect(cx - 6, cy - 5, 4, 2);
    ctx.fillRect(cx - 4, cy - 5, 2, 4);
    ctx.fillRect(cx + 2, cy - 5, 4, 2);
    ctx.fillRect(cx + 2, cy - 5, 2, 4);
    ctx.fillRect(cx - 6, cy + 3, 4, 2);
    ctx.fillRect(cx - 4, cy + 1, 2, 4);
    ctx.fillRect(cx + 2, cy + 3, 4, 2);
    ctx.fillRect(cx + 2, cy + 1, 2, 4);
  }

  ctx.restore();
}

// =====================================================================
//  ROOM CAT (Mikan / Mochi) - same outline + cel shading engine
// =====================================================================
const catCache = new Map();

function getCatCanvas(name, state, phase) {
  const key = `${name}|${state}|${phase}`;
  let c = catCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = E.W;
    c.height = E.H;
    const g = c.getContext('2d');
    blitLayer(g, E.buildCat(name, state, phase));
    catCache.set(key, c);
  }
  return c;
}

export function drawPixelCat(ctx, cat, time, catScale = 1) {
  if (!cat) return;
  const x = Math.round(cat.x / 2) * 2;
  const y = Math.round(cat.y / 2) * 2;
  const facing = cat.facing === -1 ? -1 : 1;
  const phase = cat.state === 'walk' ? (Math.sin(time * 12) > 0 ? 1 : 0) : Math.sin(time * 5) > 0 ? 1 : 0;

  ctx.save();
  ctx.translate(x, y);

  const sw = Math.round(14 * catScale);
  ctx.fillStyle = 'rgba(28, 18, 24, 0.28)';
  ctx.fillRect(-sw, -4, sw * 2, 4);
  ctx.fillRect(-sw + 4, -6, Math.max(4, (sw - 4) * 2), 2);
  ctx.fillRect(-sw + 4, 0, Math.max(4, (sw - 4) * 2), 2);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(facing * catScale, catScale);
  ctx.drawImage(getCatCanvas(cat.name, cat.state, phase), -32, -76, E.W * 2, E.H * 2);
  ctx.restore();

  if (cat.state === 'nap') {
    ctx.fillStyle = '#dbe4ff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('z', 18 * facing, -34 - ((time * 12) % 10));
  } else if (cat.state === 'happy') {
    const hy = -66 - Math.sin(time * 8) * 3;
    ctx.fillStyle = '#ff5d8f';
    ctx.fillRect(-4, hy, 3, 3);
    ctx.fillRect(1, hy, 3, 3);
    ctx.fillRect(-3, hy + 2, 6, 2);
    ctx.fillRect(-1, hy + 4, 2, 2);
  }

  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(28,18,24,0.65)';
  ctx.fillRect(-20, 4, 40, 13);
  ctx.fillStyle = '#ffe5b4';
  ctx.fillText(cat.name, 0, 14);
  ctx.restore();
}

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');

const PALETTE_PRESETS = [
  { skin: '#f6d2b5', hairStyle: 0, hairColor: '#5b3a29', eyeColor: '#2d4b73', outfitStyle: 0, outfitColor: '#d96b43', outfitAccent: '#f5d76e', hatStyle: 0, hatColor: '#c04851' },
  { skin: '#f9dfca', hairStyle: 2, hairColor: '#c85a68', eyeColor: '#486c52', outfitStyle: 1, outfitColor: '#4e8098', outfitAccent: '#f2e8cf', hatStyle: 2, hatColor: '#e9c46a' },
  { skin: '#e8b896', hairStyle: 1, hairColor: '#2e3440', eyeColor: '#7a4b8c', outfitStyle: 2, outfitColor: '#6d597a', outfitAccent: '#eaac8b', hatStyle: 1, hatColor: '#b56576' },
  { skin: '#c68c63', hairStyle: 4, hairColor: '#3b2820', eyeColor: '#386641', outfitStyle: 3, outfitColor: '#6a994e', outfitAccent: '#f2e8cf', hatStyle: 4, hatColor: '#e76f51' },
];

export function defaultAppearance(seed = 0) {
  const base = PALETTE_PRESETS[Math.abs(seed) % PALETTE_PRESETS.length];
  return {
    ...base,
    useBlankMannequin: false,
    spriteEdits: {},
  };
}

let profiles = {};

function ensureLoaded() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(PROFILES_FILE)) {
    try {
      const raw = fs.readFileSync(PROFILES_FILE, 'utf8');
      profiles = JSON.parse(raw) || {};
    } catch (err) {
      console.error('[profiles] Failed to load profiles.json, starting fresh:', err.message);
      profiles = {};
    }
  }
}

function saveToDisk() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = PROFILES_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(profiles, null, 2), 'utf8');
    fs.renameSync(tmp, PROFILES_FILE);
  } catch (err) {
    console.error('[profiles] Failed to save profiles.json:', err.message);
  }
}

ensureLoaded();

function normalizeKey(username) {
  return String(username || '').trim().toLowerCase().slice(0, 20);
}

function sanitizeColor(val, fallback) {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  return fallback;
}

function sanitizeLayer(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val !== 'string') return null;
  if (!val.startsWith('data:image/png;base64,')) return null;
  if (val.length > 40000) return null;
  return val;
}

export function sanitizeAppearance(input, existing) {
  const base = existing || defaultAppearance(0);
  if (!input || typeof input !== 'object') return base;

  const hasEditsPatch = 'spriteEdits' in input && input.spriteEdits && typeof input.spriteEdits === 'object';
  const editsIn = hasEditsPatch ? input.spriteEdits : {};
  const existingEdits = base.spriteEdits && typeof base.spriteEdits === 'object' ? base.spriteEdits : {};
  const cleanEdits = hasEditsPatch ? {} : { ...existingEdits };
  for (const [k, v] of Object.entries(editsIn)) {
    if (!/^[0-7]_[0-5]$/.test(k)) continue;
    const clean = sanitizeLayer(v);
    if (clean) cleanEdits[k] = clean;
  }

  return {
    skin: sanitizeColor(input.skin, base.skin),
    hairStyle: Number.isInteger(input.hairStyle) ? Math.max(0, Math.min(5, input.hairStyle)) : base.hairStyle,
    hairColor: sanitizeColor(input.hairColor, base.hairColor),
    eyeColor: sanitizeColor(input.eyeColor, base.eyeColor),
    outfitStyle: Number.isInteger(input.outfitStyle) ? Math.max(0, Math.min(4, input.outfitStyle)) : base.outfitStyle,
    outfitColor: sanitizeColor(input.outfitColor, base.outfitColor),
    outfitAccent: sanitizeColor(input.outfitAccent, base.outfitAccent),
    hatStyle: Number.isInteger(input.hatStyle) ? Math.max(0, Math.min(5, input.hatStyle)) : base.hatStyle,
    hatColor: sanitizeColor(input.hatColor, base.hatColor),
    useBlankMannequin: false,
    spriteEdits: cleanEdits,
  };
}

export function getOrCreateProfile(username) {
  const cleanName = String(username || '').trim().slice(0, 20) || 'Traveler';
  const key = normalizeKey(cleanName);
  if (!profiles[key]) {
    let hash = 0;
    for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
    profiles[key] = {
      username: cleanName,
      createdAt: Date.now(),
      lastSeen: Date.now(),
      appearance: defaultAppearance(hash),
      petsGiven: 0,
      chessWins: 0,
      raceWins: 0,
      fishBag: {},
    };
    saveToDisk();
  } else {
    profiles[key].username = cleanName;
    profiles[key].lastSeen = Date.now();
    profiles[key].appearance = sanitizeAppearance(profiles[key].appearance, defaultAppearance(0));
    if (!profiles[key].fishBag || typeof profiles[key].fishBag !== 'object') {
      profiles[key].fishBag = {};
    }
  }
  return profiles[key];
}

export function recordFishCatch(username, catchEntry) {
  const profile = getOrCreateProfile(username);
  const id = String(catchEntry?.id || '').slice(0, 32);
  if (!id) return profile.fishBag;
  const prev = profile.fishBag[id] || {
    id,
    name: String(catchEntry.name || id).slice(0, 40),
    rarity: String(catchEntry.rarity || 'Common').slice(0, 20),
    icon: String(catchEntry.icon || '🐟').slice(0, 8),
    count: 0,
    bestWeight: 0,
    lastCaughtAt: 0,
  };
  const weight = Math.round((Number(catchEntry.weight) || 0.5) * 100) / 100;
  prev.count += 1;
  prev.bestWeight = Math.max(prev.bestWeight, weight);
  prev.lastCaughtAt = Date.now();
  profile.fishBag[id] = prev;
  saveToDisk();
  return profile.fishBag;
}

export function updateProfileAppearance(username, appearancePatch) {
  const profile = getOrCreateProfile(username);
  profile.appearance = sanitizeAppearance(appearancePatch, profile.appearance);
  profile.lastSeen = Date.now();
  saveToDisk();
  return profile;
}

export function incrementProfileStat(username, field) {
  const key = normalizeKey(username);
  if (!profiles[key]) return;
  if (['petsGiven', 'chessWins', 'raceWins'].includes(field)) {
    profiles[key][field] = (profiles[key][field] || 0) + 1;
    saveToDisk();
  }
}

export function peekProfile(username) {
  const key = normalizeKey(username);
  return profiles[key] || null;
}

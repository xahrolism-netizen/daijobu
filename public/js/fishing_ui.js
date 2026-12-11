// Live Non-Blocking Fish Storage Side Panel & 22-Species Lake Creature Registry

const creaturesImg = new Image();
let creaturesLoaded = false;
creaturesImg.onload = () => { creaturesLoaded = true; };
creaturesImg.src = '/assets/sprites/seacreatures_sheet.png';

export const LAKE_CREATURES = [
  // Common (classic river/pond shapes)
  { id: 'butterfly', idx: 1, name: 'Meadow Butterfly', rarity: 'Common', minKg: 0.01, maxKg: 0.03, speed: 60, erratic: 0.3, chance: 0 },
  { id: 'cricket', idx: 6, name: 'Grass Cricket', rarity: 'Uncommon', minKg: 0.02, maxKg: 0.05, speed: 70, erratic: 0.4, chance: 0 },
  { id: 'frog', idx: 7, name: 'Lake Frog', rarity: 'Rare', minKg: 0.15, maxKg: 0.45, speed: 80, erratic: 0.5, chance: 0 },
  { id: 'golden_beetle', idx: 15, name: 'Golden Beetle', rarity: 'Legendary', minKg: 0.05, maxKg: 0.12, speed: 90, erratic: 0.6, chance: 0 },
  { id: 'koi', idx: 0, name: 'Sunlit Koi', rarity: 'Common', minKg: 0.8, maxKg: 2.6, speed: 62, erratic: 0.28, chance: 14 },
  { id: 'goldfish', idx: 1, name: 'Fan-Tail Goldfish', rarity: 'Common', minKg: 0.2, maxKg: 0.7, speed: 58, erratic: 0.25, chance: 14 },
  { id: 'angelfish', idx: 2, name: 'Striped Angelfish', rarity: 'Common', minKg: 0.4, maxKg: 1.3, speed: 70, erratic: 0.35, chance: 11 },
  { id: 'crab', idx: 6, name: 'Crimson Crab', rarity: 'Common', minKg: 0.3, maxKg: 1.1, speed: 66, erratic: 0.32, chance: 11 },
  { id: 'tuna', idx: 8, name: 'Azure Tuna', rarity: 'Common', minKg: 2.2, maxKg: 6.5, speed: 82, erratic: 0.38, chance: 10 },
  { id: 'puffer', idx: 9, name: 'Spiky Pufferfish', rarity: 'Common', minKg: 0.5, maxKg: 1.5, speed: 64, erratic: 0.36, chance: 10 },
  { id: 'clownfish', idx: 10, name: 'Coral Clownfish', rarity: 'Common', minKg: 0.15, maxKg: 0.5, speed: 60, erratic: 0.28, chance: 12 },
  { id: 'blue_tang', idx: 13, name: 'Cerulean Perch', rarity: 'Common', minKg: 0.4, maxKg: 1.4, speed: 74, erratic: 0.35, chance: 10 },

  // Uncommon (distinctive shells, tentacles, long bodies, tall fins)
  { id: 'jellyfish', idx: 4, name: 'Moon Jellyfish', rarity: 'Uncommon', minKg: 0.3, maxKg: 1.2, speed: 92, erratic: 0.48, chance: 5.5 },
  { id: 'octopus', idx: 5, name: 'Crimson Octopus', rarity: 'Uncommon', minKg: 1.4, maxKg: 4.5, speed: 104, erratic: 0.55, chance: 5 },
  { id: 'turtle', idx: 7, name: 'Mossy Sea Turtle', rarity: 'Uncommon', minKg: 4.0, maxKg: 12.0, speed: 86, erratic: 0.4, chance: 4.5 },
  { id: 'violet_fin', idx: 11, name: 'Amethyst Crestfish', rarity: 'Uncommon', minKg: 0.7, maxKg: 2.1, speed: 108, erratic: 0.56, chance: 4.5 },
  { id: 'eel', idx: 12, name: 'Golden Moray Eel', rarity: 'Uncommon', minKg: 1.5, maxKg: 4.8, speed: 112, erratic: 0.6, chance: 4.5 },
  { id: 'idol', idx: 14, name: 'Royal Bannerfish', rarity: 'Uncommon', minKg: 0.6, maxKg: 1.9, speed: 105, erratic: 0.52, chance: 4 },
  { id: 'seahorse', idx: 15, name: 'Golden Seahorse', rarity: 'Uncommon', minKg: 0.1, maxKg: 0.35, speed: 98, erratic: 0.58, chance: 4 },
  { id: 'rose_betta', idx: 18, name: 'Rose Veil Betta', rarity: 'Uncommon', minKg: 0.2, maxKg: 0.65, speed: 102, erratic: 0.55, chance: 4 },

  // Rare (predators, deep-sea lantern, winged spirit, iridescent fins)
  { id: 'shark', idx: 3, name: 'Reef Shark', rarity: 'Rare', minKg: 12.0, maxKg: 34.0, speed: 148, erratic: 0.72, chance: 2.0 },
  { id: 'sea_angel', idx: 16, name: 'Lavender Sea Spirit', rarity: 'Rare', minKg: 0.4, maxKg: 1.1, speed: 142, erratic: 0.78, chance: 1.8 },
  { id: 'angler', idx: 17, name: 'Lantern Anglerfish', rarity: 'Rare', minKg: 2.8, maxKg: 7.4, speed: 138, erratic: 0.74, chance: 1.8 },
  { id: 'swordfish', idx: 19, name: 'Azure Swordfish', rarity: 'Rare', minKg: 9.5, maxKg: 26.0, speed: 158, erratic: 0.76, chance: 1.6 },
  { id: 'star_betta', idx: 20, name: 'Iridescent Starfin', rarity: 'Rare', minKg: 0.35, maxKg: 0.95, speed: 146, erratic: 0.8, chance: 1.6 },

  // Legendary (the massive serpentine dragon!)
  { id: 'leviathan', idx: 21, name: 'Starlight Sea Dragon', rarity: 'Legendary', minKg: 24.0, maxKg: 58.0, speed: 180, erratic: 0.92, chance: 0.7 },
];

export function pickCreature() {
  const total = LAKE_CREATURES.reduce((s, c) => s + c.chance, 0);
  let r = Math.random() * total;
  for (const c of LAKE_CREATURES) {
    r -= c.chance;
    if (r <= 0) return c;
  }
  return LAKE_CREATURES[0];
}

export function drawCreatureSprite(ctx, idx, cx, cy, size) {
  if (!creaturesLoaded) return;
  const col = idx % 6;
  const row = Math.floor(idx / 6);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(creaturesImg, col * 64, row * 64, 64, 64, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
}

export class FishingUI {
  constructor() {
    this.open = false;
    this.fishBag = {};

    this.panel = document.getElementById('fish-storage-panel');
    this.bagListEl = document.getElementById('fishing-bag-list');
    this.bagStatsEl = document.getElementById('fishing-bag-stats');

    document.getElementById('fishing-close').addEventListener('click', () => this.close());
  }

  toggle() {
    if (this.open) this.close();
    else this.show();
  }

  show() {
    this.open = true;
    this.panel.classList.remove('hidden');
    this.renderBag();
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.panel.classList.add('hidden');
  }

  setFishBag(bag) {
    this.fishBag = bag && typeof bag === 'object' ? bag : {};
    if (this.open) this.renderBag();
  }

  renderBag() {
    const bag = this.fishBag || {};
    const entries = Object.values(bag);
    const totalCaught = entries.reduce((s, e) => s + (e.count || 0), 0);
    const uniqueCount = entries.length;
    this.bagStatsEl.textContent = `Species: ${uniqueCount}/${LAKE_CREATURES.length} • Caught: ${totalCaught}`;

    this.bagListEl.innerHTML = '';
    for (const spec of LAKE_CREATURES) {
      const owned = bag[spec.id];
      const col = spec.idx % 6;
      const row = Math.floor(spec.idx / 6);
      const bgPos = `-${col * 64}px -${row * 64}px`;

      const card = document.createElement('div');
      card.className = 'fish-card' + (owned ? '' : ' locked');
      card.innerHTML = `
        <div class="fish-sprite-box">
          <div class="fish-sprite ${owned ? '' : 'silhouette'}" style="background-position: ${bgPos};"></div>
        </div>
        <div class="fish-info">
          <div class="fish-name">${owned ? spec.name : '???'}</div>
          <div class="fish-rarity"><span class="rarity-${spec.rarity.toLowerCase()}">${spec.rarity}</span></div>
          <div class="fish-meta">
            ${owned ? `Caught: ×${owned.count}<br/>Best: ${owned.bestWeight} kg` : 'Not caught yet'}
          </div>
        </div>
      `;
      this.bagListEl.appendChild(card);
    }
  }
}

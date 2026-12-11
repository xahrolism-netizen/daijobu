// Server-side coordinator for the "Crash Turbo" brutal combat car race cabinet

const CAR_COLORS = ['#e76f51', '#2a9d8f', '#e9c46a', '#9b5de5'];

export class RacerCabinet {
  constructor() {
    this.racers = new Map(); // id -> { id, username, slot, color, x, y, angle, vx, vy, hp, lap, progress, weapon, finishedAt }
    this.status = 'lobby'; // lobby | racing | finished
    this.startedAt = 0;
    this.winner = null;
    this.raceId = 0;
  }

  join(player) {
    if (this.racers.has(player.id)) return this.racers.get(player.id);
    if (this.racers.size >= 4) return null;
    const usedSlots = new Set(Array.from(this.racers.values()).map((r) => r.slot));
    let slot = 0;
    while (usedSlots.has(slot)) slot++;
    const entry = {
      id: player.id,
      username: player.username,
      slot,
      color: CAR_COLORS[slot % CAR_COLORS.length],
      x: 340,
      y: 370 + slot * 26,
      angle: 0,
      vx: 0,
      vy: 0,
      hp: 100,
      lap: 1,
      progress: 0,
      weapon: null,
      finishedAt: null,
    };
    this.racers.set(player.id, entry);
    return entry;
  }

  leave(playerId) {
    const existed = this.racers.delete(playerId);
    if (this.racers.size === 0) {
      this.status = 'lobby';
      this.winner = null;
    }
    return existed;
  }

  startRace() {
    if (this.racers.size === 0) return false;
    this.raceId++;
    this.status = 'racing';
    this.startedAt = Date.now() + 2600; // 3-2-1 countdown
    this.winner = null;
    for (const r of this.racers.values()) {
      r.x = 340;
      r.y = 370 + r.slot * 26;
      r.angle = 0;
      r.vx = 0;
      r.vy = 0;
      r.hp = 100;
      r.lap = 1;
      r.progress = 0;
      r.weapon = null;
      r.finishedAt = null;
    }
    return true;
  }

  updateRacerState(playerId, data) {
    const r = this.racers.get(playerId);
    if (!r) return null;
    if (typeof data.x === 'number') r.x = data.x;
    if (typeof data.y === 'number') r.y = data.y;
    if (typeof data.angle === 'number') r.angle = data.angle;
    if (typeof data.vx === 'number') r.vx = data.vx;
    if (typeof data.vy === 'number') r.vy = data.vy;
    if (typeof data.hp === 'number') r.hp = Math.max(0, Math.min(100, data.hp));
    if (typeof data.lap === 'number') r.lap = data.lap;
    if (typeof data.progress === 'number') r.progress = data.progress;
    if (typeof data.weapon === 'string' || data.weapon === null) r.weapon = data.weapon;

    let justWon = false;
    if (this.status === 'racing' && data.finished && !r.finishedAt) {
      r.finishedAt = Date.now();
      if (!this.winner) {
        this.winner = { id: r.id, username: r.username, isBot: false };
        this.status = 'finished';
        justWon = true;
      }
    }
    return { racer: r, justWon };
  }

  reportBotWin(botName) {
    if (this.status === 'racing' && !this.winner) {
      this.winner = { id: 'bot', username: botName, isBot: true };
      this.status = 'finished';
      return true;
    }
    return false;
  }

  getSummary() {
    return {
      status: this.status,
      playerCount: this.racers.size,
      activePlayers: Array.from(this.racers.values()).map((r) => r.username),
    };
  }

  getState() {
    return {
      status: this.status,
      startedAt: this.startedAt,
      raceId: this.raceId,
      winner: this.winner,
      racers: Array.from(this.racers.values()),
    };
  }
}

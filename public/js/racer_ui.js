// "CRASH TURBO" — Simple Brutal 2D Combat Car Race Arcade Cabinet
// Inspired by Crash Tag Team Racing: turbo boosts, rockets, mines, brutal ramming & explosions!

const W = 680;
const H = 430;
const CX = W / 2;
const CY = H / 2;
const OUTER_RX = 300;
const OUTER_RY = 180;
const INNER_RX = 165;
const INNER_RY = 86;
const TOTAL_LAPS = 3;

const BOOST_PADS = [
  { x: CX, y: CY - 134, angle: 0 },
  { x: CX, y: CY + 134, angle: Math.PI },
];

const WEAPON_CRATES = [
  { x: CX - 230, y: CY, cooldown: 0 },
  { x: CX + 230, y: CY, cooldown: 0 },
  { x: CX, y: CY - 134 + 34, cooldown: 0 },
];

const BOT_NAMES = ['Nitro Bot', 'Crusher Bot', 'Vortex Bot'];
const BOT_COLORS = ['#ff5d8f', '#fee440', '#9b5de5'];

export class RacerUI {
  constructor(network, audio) {
    this.network = network;
    this.audio = audio;
    this.open = false;
    this.selfId = null;
    this.serverState = null;

    this.modal = document.getElementById('racer-modal');
    this.canvas = document.getElementById('racer-canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.statusEl = document.getElementById('racer-status');
    this.hudEl = document.getElementById('racer-hud');

    this.keys = {};
    this.localCar = null;
    this.remoteCars = new Map();
    this.bots = [];
    this.projectiles = [];
    this.mines = [];
    this.particles = [];
    this.shake = 0;
    this.lastRaceId = -1;
    this.lastSend = 0;
    this.lastFrame = performance.now();

    document.getElementById('racer-close').addEventListener('click', () => this.close());
    document.getElementById('racer-start').addEventListener('click', () => {
      this.network.send({ type: 'racer_action', action: 'start' });
    });

    window.addEventListener('keydown', (e) => {
      if (!this.open) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        if (document.activeElement?.tagName !== 'INPUT') e.preventDefault();
      }
      this.keys[e.code] = true;
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        this.fireWeapon();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    this.loop(performance.now());
  }

  show(selfId) {
    this.selfId = selfId;
    this.open = true;
    this.modal.classList.remove('hidden');
    this.network.send({ type: 'racer_action', action: 'open' });
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.keys = {};
    this.modal.classList.add('hidden');
    this.network.send({ type: 'racer_action', action: 'close' });
  }

  updateState(state) {
    this.serverState = state;
    const isNewRace = state.raceId !== this.lastRaceId && state.status === 'racing';
    if (isNewRace) {
      this.lastRaceId = state.raceId;
      this.initRaceEntities(state);
    } else if (!this.localCar) {
      this.initRaceEntities(state);
    }

    // Update remote cars list
    const presentIds = new Set();
    for (const r of state.racers || []) {
      if (r.id === this.selfId) {
        if (this.localCar) this.localCar.color = r.color;
        continue;
      }
      presentIds.add(r.id);
      if (!this.remoteCars.has(r.id) || isNewRace) {
        this.remoteCars.set(r.id, { ...r });
      }
    }
    for (const id of Array.from(this.remoteCars.keys())) {
      if (!presentIds.has(id)) this.remoteCars.delete(id);
    }

    if (this.open) this.updateStatusText();
  }

  onRemoteTick(id, racer) {
    if (id === this.selfId) return;
    this.remoteCars.set(id, { ...racer });
  }

  onRemoteEvent(ev) {
    if (!ev || !this.open) return;
    if (ev.kind === 'rocket') {
      this.projectiles.push({ x: ev.x, y: ev.y, vx: ev.vx, vy: ev.vy, ownerId: ev.ownerId, life: 2.2 });
    } else if (ev.kind === 'mine') {
      this.mines.push({ x: ev.x, y: ev.y, ownerId: ev.ownerId, life: 14 });
    } else if (ev.kind === 'boom') {
      this.spawnExplosion(ev.x, ev.y, '#ff9f1c');
    }
  }

  initRaceEntities(state) {
    const me = (state.racers || []).find((r) => r.id === this.selfId) || { slot: 0, color: '#00f5d4', username: 'You' };
    this.localCar = {
      id: this.selfId,
      username: me.username,
      color: me.color || '#00f5d4',
      x: CX - 18,
      y: CY + 112 + me.slot * 18,
      angle: 0,
      vx: 0,
      vy: 0,
      speed: 0,
      hp: 100,
      lap: 1,
      checkpoint: false,
      weapon: 'ROCKET',
      boostTimer: 0,
      respawnTimer: 0,
      finished: false,
    };

    this.projectiles = [];
    this.mines = [];
    this.particles = [];
    WEAPON_CRATES.forEach((c) => { c.cooldown = 0; });

    // Fill remaining slots up to 4 with chaotic AI bots!
    const humanCount = Math.max(1, (state.racers || []).length);
    const botCount = Math.max(0, 4 - humanCount);
    this.bots = [];
    for (let i = 0; i < botCount; i++) {
      this.bots.push({
        id: `bot-${i}`,
        username: BOT_NAMES[i],
        color: BOT_COLORS[i],
        orbitAngle: Math.PI / 2 - 0.14 * (i + 1),
        laneOffset: -22 + i * 20,
        x: CX - 50 - i * 18,
        y: CY + 114 + i * 18,
        angle: 0,
        speed: 145 + i * 14,
        hp: 100,
        lap: 1,
        checkpoint: false,
        respawnTimer: 0,
        fireCooldown: 2 + i * 1.4,
      });
    }
  }

  updateStatusText() {
    const s = this.serverState;
    if (!s) return;
    if (s.status === 'lobby') {
      const names = (s.racers || []).map((r) => r.username).join(', ');
      this.statusEl.textContent = `Racers ready (${s.racers?.length || 0}/4 + AI Bots): ${names || 'None'} — Click START RACE!`;
    } else if (s.status === 'racing') {
      const left = Math.ceil((s.startedAt - Date.now()) / 1000);
      if (left > 0) this.statusEl.textContent = `GET READY... ${left}!`;
      else this.statusEl.textContent = 'GO!! WASD/Arrows to drive • SPACE to fire weapon / Nitro Ram!';
    } else if (s.status === 'finished') {
      this.statusEl.textContent = `🏆 WINNER: ${s.winner?.username || 'Champion'}! Click START RACE for a rematch!`;
    }
  }

  fireWeapon() {
    const c = this.localCar;
    const s = this.serverState;
    if (!c || !s || s.status !== 'racing' || Date.now() < s.startedAt || c.respawnTimer > 0) return;

    if (c.weapon === 'ROCKET') {
      const vx = Math.cos(c.angle) * 390;
      const vy = Math.sin(c.angle) * 390;
      const sx = c.x + Math.cos(c.angle) * 18;
      const sy = c.y + Math.sin(c.angle) * 18;
      this.projectiles.push({ x: sx, y: sy, vx, vy, ownerId: c.id, life: 2.2 });
      this.network.send({ type: 'racer_action', action: 'event', event: { kind: 'rocket', x: sx, y: sy, vx, vy, ownerId: c.id } });
      this.audio.playSfx('boost');
      c.weapon = null;
    } else if (c.weapon === 'MINE') {
      const mx = c.x - Math.cos(c.angle) * 20;
      const my = c.y - Math.sin(c.angle) * 20;
      this.mines.push({ x: mx, y: my, ownerId: c.id, life: 14 });
      this.network.send({ type: 'racer_action', action: 'event', event: { kind: 'mine', x: mx, y: my, ownerId: c.id } });
      this.audio.playSfx('chess');
      c.weapon = null;
    } else if (c.weapon === 'TURBO') {
      c.boostTimer = 1.6;
      this.audio.playSfx('boost');
      c.weapon = null;
    }
  }

  spawnExplosion(x, y, color = '#ff9f1c') {
    this.shake = 9;
    this.audio.playSfx('boom');
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const sp = 50 + Math.random() * 140;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.3,
        color: i % 2 === 0 ? color : '#fee440',
        size: 4 + Math.random() * 4,
      });
    }
  }

  damageLocal(amount, knockX = 0, knockY = 0) {
    const c = this.localCar;
    if (!c || c.respawnTimer > 0) return;
    c.hp = Math.max(0, c.hp - amount);
    c.vx += knockX;
    c.vy += knockY;
    this.shake = Math.max(this.shake, 6);
    if (c.hp <= 0) {
      this.spawnExplosion(c.x, c.y, '#ff5d8f');
      this.network.send({ type: 'racer_action', action: 'event', event: { kind: 'boom', x: c.x, y: c.y } });
      c.respawnTimer = 1.5;
      c.vx = 0;
      c.vy = 0;
      c.speed = 0;
    }
  }

  step(dt) {
    const s = this.serverState;
    if (!s || !this.localCar) return;
    if (s.status === 'racing') this.updateStatusText();

    const racingLive = s.status === 'racing' && Date.now() >= s.startedAt;
    const c = this.localCar;

    // Cooldowns on crates
    for (const crate of WEAPON_CRATES) {
      if (crate.cooldown > 0) crate.cooldown = Math.max(0, crate.cooldown - dt);
    }

    if (racingLive) {
      if (c.respawnTimer > 0) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.hp = 100;
          c.boostTimer = 0.6;
        }
      } else {
        // Player driving physics
        const up = this.keys.ArrowUp || this.keys.KeyW;
        const down = this.keys.ArrowDown || this.keys.KeyS;
        const left = this.keys.ArrowLeft || this.keys.KeyA;
        const right = this.keys.ArrowRight || this.keys.KeyD;

        if (c.boostTimer > 0) c.boostTimer -= dt;
        const maxSpd = c.boostTimer > 0 ? 310 : 215;
        const accel = c.boostTimer > 0 ? 440 : 280;

        if (up) c.speed = Math.min(maxSpd, c.speed + accel * dt);
        else if (down) c.speed = Math.max(-95, c.speed - 250 * dt);
        else c.speed *= Math.pow(0.25, dt);

        const turnRate = 3.2 * (Math.abs(c.speed) > 15 ? 1 : 0.4);
        if (left) c.angle -= turnRate * dt;
        if (right) c.angle += turnRate * dt;

        // Blend velocity for punchy arcade drift
        const tvx = Math.cos(c.angle) * c.speed;
        const tvy = Math.sin(c.angle) * c.speed;
        c.vx += (tvx - c.vx) * Math.min(1, dt * 7);
        c.vy += (tvy - c.vy) * Math.min(1, dt * 7);

        c.x += c.vx * dt;
        c.y += c.vy * dt;

        // Keep car inside outer oval & outside inner island (bouncy brutal walls!)
        const dx = c.x - CX;
        const dy = c.y - CY;
        const outerDist = Math.hypot(dx / OUTER_RX, dy / OUTER_RY);
        if (outerDist > 0.96) {
          c.x = CX + (dx / outerDist) * 0.95;
          c.y = CY + (dy / outerDist) * 0.95;
          c.speed *= 0.72;
        }
        const innerDist = Math.hypot(dx / INNER_RX, dy / INNER_RY);
        if (innerDist < 1.05 && innerDist > 0.001) {
          c.x = CX + (dx / innerDist) * 1.06;
          c.y = CY + (dy / innerDist) * 1.06;
          c.speed *= 0.72;
        }

        // Boost pads
        for (const pad of BOOST_PADS) {
          if (Math.hypot(c.x - pad.x, c.y - pad.y) < 26 && c.boostTimer < 0.4) {
            c.boostTimer = 1.0;
            this.audio.playSfx('boost');
          }
        }

        // Weapon crates
        for (const crate of WEAPON_CRATES) {
          if (crate.cooldown <= 0 && !c.weapon && Math.hypot(c.x - crate.x, c.y - crate.y) < 22) {
            const weapons = ['ROCKET', 'MINE', 'TURBO'];
            c.weapon = weapons[Math.floor(Math.random() * weapons.length)];
            crate.cooldown = 4.5;
            this.audio.playSfx('emote');
          }
        }

        // Checkpoint (top straight) & Finish Line (bottom straight)
        if (c.y < CY - 60 && Math.abs(c.x - CX) < 60) c.checkpoint = true;
        if (c.checkpoint && c.y > CY + 60 && Math.abs(c.x - CX) < 26) {
          c.checkpoint = false;
          c.lap++;
          this.audio.playSfx('emote');
          if (c.lap > TOTAL_LAPS && !c.finished) {
            c.finished = true;
            this.network.send({ type: 'racer_action', action: 'update', data: { ...c, finished: true } });
          }
        }
      }

      // Step AI Bots (orbit counter-clockwise around the oval with chaos!)
      for (const b of this.bots) {
        if (b.respawnTimer > 0) {
          b.respawnTimer -= dt;
          if (b.respawnTimer <= 0) b.hp = 100;
          continue;
        }
        const rx = (OUTER_RX + INNER_RX) / 2 + b.laneOffset;
        const ry = (OUTER_RY + INNER_RY) / 2 + b.laneOffset * 0.6;
        const angSpd = (b.speed / ((rx + ry) * 0.5));
        b.orbitAngle -= angSpd * dt;
        const nx = CX + Math.cos(b.orbitAngle) * rx;
        const ny = CY + Math.sin(b.orbitAngle) * ry;
        b.angle = Math.atan2(ny - b.y, nx - b.x);
        b.x = nx;
        b.y = ny;

        // Bot lap tracking
        if (b.y < CY - 60 && Math.abs(b.x - CX) < 60) b.checkpoint = true;
        if (b.checkpoint && b.y > CY + 60 && Math.abs(b.x - CX) < 28) {
          b.checkpoint = false;
          b.lap++;
          if (b.lap > TOTAL_LAPS) {
            this.network.send({ type: 'racer_action', action: 'bot_win', botName: b.username });
          }
        }

        // Bot brutal rocket fire
        b.fireCooldown -= dt;
        if (b.fireCooldown <= 0) {
          b.fireCooldown = 3.5 + Math.random() * 2.5;
          this.projectiles.push({
            x: b.x + Math.cos(b.angle) * 18,
            y: b.y + Math.sin(b.angle) * 18,
            vx: Math.cos(b.angle) * 310,
            vy: Math.sin(b.angle) * 310,
            ownerId: b.id,
            life: 1.8,
          });
        }

        // Brutal Car-to-Car Ramming with player!
        const dist = Math.hypot(c.x - b.x, c.y - b.y);
        if (dist < 24 && c.respawnTimer <= 0) {
          const pushAngle = Math.atan2(c.y - b.y, c.x - b.x);
          const ramPower = c.boostTimer > 0 ? 45 : 18;
          b.hp -= ramPower;
          this.damageLocal(c.boostTimer > 0 ? 6 : 14, Math.cos(pushAngle) * 120, Math.sin(pushAngle) * 120);
          this.spawnExplosion((c.x + b.x) / 2, (c.y + b.y) / 2, '#00f5d4');
          if (b.hp <= 0) {
            this.spawnExplosion(b.x, b.y, '#ff5d8f');
            b.respawnTimer = 2.0;
          }
        }
      }

      // Ramming with remote human racers
      for (const rc of this.remoteCars.values()) {
        const dist = Math.hypot(c.x - rc.x, c.y - rc.y);
        if (dist < 24 && c.respawnTimer <= 0) {
          const pushAngle = Math.atan2(c.y - rc.y, c.x - rc.x);
          this.damageLocal(12, Math.cos(pushAngle) * 130, Math.sin(pushAngle) * 130);
        }
      }

      // Step projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        let hit = p.life <= 0;

        if (!hit && p.ownerId !== c.id && c.respawnTimer <= 0 && Math.hypot(p.x - c.x, p.y - c.y) < 18) {
          this.damageLocal(34, p.vx * 0.25, p.vy * 0.25);
          this.spawnExplosion(p.x, p.y, '#ff5d8f');
          hit = true;
        }
        if (!hit) {
          for (const b of this.bots) {
            if (p.ownerId !== b.id && b.respawnTimer <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < 18) {
              b.hp -= 45;
              this.spawnExplosion(p.x, p.y, '#ff9f1c');
              if (b.hp <= 0) b.respawnTimer = 2.0;
              hit = true;
              break;
            }
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      }

      // Step mines
      for (let i = this.mines.length - 1; i >= 0; i--) {
        const m = this.mines[i];
        m.life -= dt;
        let boom = m.life <= 0;
        if (!boom && m.ownerId !== c.id && c.respawnTimer <= 0 && Math.hypot(m.x - c.x, m.y - c.y) < 18) {
          this.damageLocal(40, 0, 0);
          this.spawnExplosion(m.x, m.y, '#fee440');
          boom = true;
        }
        if (!boom) {
          for (const b of this.bots) {
            if (m.ownerId !== b.id && b.respawnTimer <= 0 && Math.hypot(m.x - b.x, m.y - b.y) < 18) {
              b.hp -= 50;
              this.spawnExplosion(m.x, m.y, '#fee440');
              if (b.hp <= 0) b.respawnTimer = 2.0;
              boom = true;
              break;
            }
          }
        }
        if (boom) this.mines.splice(i, 1);
      }

      // Network sync (~18Hz)
      const now = performance.now();
      if (now - this.lastSend > 55) {
        this.lastSend = now;
        this.network.send({
          type: 'racer_action',
          action: 'update',
          data: { x: c.x, y: c.y, angle: c.angle, vx: c.vx, vy: c.vy, hp: c.hp, lap: c.lap, weapon: c.weapon },
        });
      }
    }

    // Particles & shake
    this.shake = Math.max(0, this.shake - dt * 28);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Update HUD bar
    if (this.hudEl && c) {
      this.hudEl.innerHTML = `
        <span>LAP: <b>${Math.min(c.lap, TOTAL_LAPS)}/${TOTAL_LAPS}</b></span>
        <span>ARMOR: <b>${Math.round(c.hp)}%</b></span>
        <span>WEAPON [SPACE]: <b>${c.weapon || 'NONE (Hit ? Crate)'}</b></span>
      `;
    }
  }

  drawCar(ctx, car, isSelf) {
    if (car.respawnTimer > 0) return;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    // Exhaust flame when boosting
    if (car.boostTimer > 0) {
      ctx.fillStyle = '#00f5d4';
      ctx.fillRect(-20, -4, 9, 8);
    }
    // Brutal pixel combat car body
    ctx.fillStyle = '#141026';
    ctx.fillRect(-13, -9, 26, 18);
    ctx.fillStyle = car.color || '#00f5d4';
    ctx.fillRect(-11, -7, 22, 14);
    // Windshield & front ram bumper
    ctx.fillStyle = '#caf0f8';
    ctx.fillRect(1, -5, 6, 10);
    ctx.fillStyle = '#fee440';
    ctx.fillRect(11, -7, 3, 14);
    // Spiky wheels
    ctx.fillStyle = '#111';
    ctx.fillRect(-9, -11, 7, 3);
    ctx.fillRect(3, -11, 7, 3);
    ctx.fillRect(-9, 8, 7, 3);
    ctx.fillRect(3, 8, 7, 3);
    ctx.restore();

    // Floating HP bar + Name
    ctx.fillStyle = '#141026';
    ctx.fillRect(car.x - 16, car.y - 20, 32, 4);
    ctx.fillStyle = car.hp > 40 ? '#00f5d4' : '#ff5d8f';
    ctx.fillRect(car.x - 15, car.y - 19, Math.max(0, (car.hp / 100) * 30), 2);
    ctx.fillStyle = isSelf ? '#fee440' : '#ffffff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(car.username || 'Racer', car.x, car.y - 23);
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // Arena turf
    ctx.fillStyle = '#1c1833';
    ctx.fillRect(0, 0, W, H);

    // Outer neon track asphalt
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath(); ctx.ellipse(CX, CY, OUTER_RX + 6, OUTER_RY + 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#31354d';
    ctx.beginPath(); ctx.ellipse(CX, CY, OUTER_RX, OUTER_RY, 0, 0, Math.PI * 2); ctx.fill();

    // Dashed lane line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath(); ctx.ellipse(CX, CY, (OUTER_RX + INNER_RX) / 2, (OUTER_RY + INNER_RY) / 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Inner combat island
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath(); ctx.ellipse(CX, CY, INNER_RX + 4, INNER_RY + 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1938';
    ctx.beginPath(); ctx.ellipse(CX, CY, INNER_RX, INNER_RY, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fee440';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CRASH TURBO', CX, CY - 4);
    ctx.fillStyle = '#b8b8ff';
    ctx.font = '11px monospace';
    ctx.fillText('RAM • ROCKETS • 3 LAPS', CX, CY + 16);

    // Checkered finish line (bottom straight)
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#fff' : '#111';
      ctx.fillRect(CX - 6, CY + INNER_RY + i * 9.5, 6, 9.5);
      ctx.fillStyle = i % 2 === 1 ? '#fff' : '#111';
      ctx.fillRect(CX, CY + INNER_RY + i * 9.5, 6, 9.5);
    }

    // Boost pads
    for (const pad of BOOST_PADS) {
      ctx.fillStyle = '#00f5d4';
      ctx.fillRect(pad.x - 16, pad.y - 10, 32, 20);
      ctx.fillStyle = '#141026';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('>>', pad.x, pad.y + 4);
    }

    // Weapon crates
    for (const crate of WEAPON_CRATES) {
      if (crate.cooldown > 0) continue;
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(crate.x - 10, crate.y - 10, 20, 20);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(crate.x - 10, crate.y - 10, 20, 20);
      ctx.fillStyle = '#141026';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('?', crate.x, crate.y + 5);
    }

    // Mines
    for (const m of this.mines) {
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fee440';
      ctx.fillRect(m.x - 2, m.y - 2, 4, 4);
    }

    // Rockets
    for (const p of this.projectiles) {
      ctx.fillStyle = '#fee440';
      ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
      ctx.fillStyle = '#ff5d8f';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }

    // Cars (bots, remote players, self)
    for (const b of this.bots) this.drawCar(ctx, b, false);
    for (const rc of this.remoteCars.values()) this.drawCar(ctx, rc, false);
    if (this.localCar) this.drawCar(ctx, this.localCar, true);

    // Explosion particles
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }

    ctx.restore();
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.open) {
      this.step(dt);
      this.render();
    }
    requestAnimationFrame((t) => this.loop(t));
  }
}

// Daijobu Lobby — Main Client Coordinator & 2D Sidescroller Engine
import { NetworkClient } from './network.js';
import { AudioManager } from './audio.js';
import { ROOMS, GROUND_Y, VIEW_W, VIEW_H, renderRoomBackground, renderRoomForeground } from './rooms.js';
import { drawCharacter, drawEmoteBubble, drawPixelCat } from './sprites.js';
import { PixelStudio } from './studio.js';
import { ChessUI } from './chess_ui.js';
import { RacerUI } from './racer_ui.js';
import { FishingUI, pickCreature, drawCreatureSprite } from './fishing_ui.js';
import { VoiceManager } from './voice.js';

const BUBBLE_EMOTES = ['heart', 'sweat', 'laugh', 'music', 'zzz', 'shock', 'think', 'angry'];
const ACTION_EMOTES = ['sit', 'wave', 'dance', 'cheer', 'sleep'];

const audio = new AudioManager();
const canvas = document.getElementById('game-canvas');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// The world is drawn off-screen, then snapped to a chunky 2x2 pixel grid (GBA look)
const worldCanvas = document.createElement('canvas');
worldCanvas.width = VIEW_W;
worldCanvas.height = VIEW_H;
const wctx = worldCanvas.getContext('2d');
const smallCanvas = document.createElement('canvas');
smallCanvas.width = VIEW_W / 2;
smallCanvas.height = VIEW_H / 2;
const sctx = smallCanvas.getContext('2d');

const state = {
  selfId: null,
  username: '',
  instanceId: 'public',
  roomTheme: 'square',
  mood: 'sunset',
  rain: false,
  players: new Map(), // id -> player + interpolated render coords + active bubble/chat
  cat: null,
  jukebox: null,
  builtinTracks: [],
  arcadeSummary: null,
  camX: 0,
  nearbyInteract: null,
};

const keys = {};
let lastMoveSend = 0;
let typingTimer = null;
let isTyping = false;
let isRunning = false;
let runDir = 0;
let lastTapDir = 0;
let lastTapTime = 0;

// ---- LIVE IN-WORLD FISHING (NO POPUP) ----
const liveFish = {
  active: false,
  phase: 'idle', // waiting | bite | reeling | celebrate
  biteAt: 0,
  biteDeadline: 0,
  celebrateUntil: 0,
  targetCreature: null,
  lastCatch: null,
  barY: 0.65,
  barVel: 0,
  barHeight: 0.27,
  fishY: 0.55,
  fishTargetY: 0.35,
  fishTimer: 0,
  progress: 0.32,
  holding: false,
};

function syncFishingToRoom() {
  const me = state.players.get(state.selfId);
  if (!liveFish.active) {
    if (me) me.fishing = null;
    network.send({ type: 'fishing_state', fishing: null });
    return;
  }
  const payload = {
    phase: liveFish.phase,
    catch: liveFish.phase === 'celebrate' ? liveFish.lastCatch : null,
  };
  if (me) me.fishing = payload;
  network.send({ type: 'fishing_state', fishing: payload });
}

function startLiveFishing() {
  const me = state.players.get(state.selfId);
  if (!me) return;
  audio.unlock();
  me.facing = -1; // face left toward the lake
  me.vx = 0;
  me.sitting = false;
  me.anim = 'idle';
  sendMyMove(true);

  liveFish.active = true;
  liveFish.phase = 'waiting';
  liveFish.biteAt = performance.now() + 1100 + Math.random() * 1600;
  liveFish.holding = false;
  liveFish.lastCatch = null;
  audio.playSfx('jump');
  syncFishingToRoom();
}

function cancelLiveFishing() {
  if (!liveFish.active) return;
  liveFish.active = false;
  liveFish.phase = 'idle';
  liveFish.holding = false;
  const me = state.players.get(state.selfId);
  if (me && me.anim === 'cheer') me.anim = 'idle';
  syncFishingToRoom();
}

function triggerFishingAction() {
  if (!liveFish.active) return false;
  audio.unlock();
  liveFish.holding = true;
  if (liveFish.phase === 'bite') {
    liveFish.targetCreature = pickCreature();
    liveFish.phase = 'reeling';
    liveFish.barY = 0.65;
    liveFish.barVel = 0;
    liveFish.fishY = 0.55;
    liveFish.fishTargetY = 0.35;
    liveFish.fishTimer = 0.4;
    liveFish.progress = 0.32;
    audio.playSfx('emote');
    syncFishingToRoom();
    return true;
  }
  return true;
}

function stepLiveFishing(dt, now) {
  if (!liveFish.active) return;
  const me = state.players.get(state.selfId);
  if (!me || state.roomTheme !== 'lake') {
    cancelLiveFishing();
    return;
  }

  if (liveFish.phase === 'waiting' && now >= liveFish.biteAt) {
    liveFish.phase = 'bite';
    liveFish.biteDeadline = now + 1500;
    audio.playSfx('bite');
    syncFishingToRoom();
  } else if (liveFish.phase === 'bite' && now >= liveFish.biteDeadline) {
    showToast('Oh no, it got away! Press E at the pier to cast again.');
    audio.playSfx('chess');
    cancelLiveFishing();
  } else if (liveFish.phase === 'reeling') {
    const accel = liveFish.holding ? -2.35 : 1.95;
    liveFish.barVel += accel * dt;
    liveFish.barVel *= Math.pow(0.25, dt);
    liveFish.barY += liveFish.barVel * dt;
    if (liveFish.barY < 0) { liveFish.barY = 0; liveFish.barVel = 0; }
    if (liveFish.barY > 1 - liveFish.barHeight) {
      liveFish.barY = 1 - liveFish.barHeight;
      liveFish.barVel = -liveFish.barVel * 0.28;
    }

    const c = liveFish.targetCreature;
    liveFish.fishTimer -= dt;
    if (liveFish.fishTimer <= 0) {
      liveFish.fishTimer = 0.35 + Math.random() * (1.1 - c.erratic * 0.7);
      const jump = (Math.random() - 0.5) * (0.45 + c.erratic * 0.6);
      liveFish.fishTargetY = Math.max(0.06, Math.min(0.94, liveFish.fishTargetY + jump));
    }
    const speedNorm = c.speed / 220;
    const diff = liveFish.fishTargetY - liveFish.fishY;
    liveFish.fishY += Math.sign(diff) * Math.min(Math.abs(diff), speedNorm * dt);

    const inBar = liveFish.fishY >= liveFish.barY - 0.03 && liveFish.fishY <= liveFish.barY + liveFish.barHeight + 0.03;
    liveFish.progress += (inBar ? 0.36 : -0.22) * dt;
    if (liveFish.progress >= 1) {
      liveFish.phase = 'celebrate';
      liveFish.holding = false;
      liveFish.celebrateUntil = now + 3100;
      const weight = Math.round((c.minKg + Math.random() * (c.maxKg - c.minKg)) * 100) / 100;
      liveFish.lastCatch = { id: c.id, idx: c.idx, name: c.name, rarity: c.rarity, weight, startedAt: now };
      me.anim = 'cheer';
      sendMyMove(true);
      network.send({ type: 'fishing_catch', catch: liveFish.lastCatch });
      audio.playSfx(c.rarity === 'Rare' || c.rarity === 'Legendary' ? 'catch_rare' : 'catch_fanfare');
      syncFishingToRoom();
    } else if (liveFish.progress <= 0) {
      showToast('The line snapped! Cast again when ready.');
      audio.playSfx('chess');
      cancelLiveFishing();
    }
  } else if (liveFish.phase === 'celebrate' && now >= liveFish.celebrateUntil) {
    cancelLiveFishing();
  }
}

function drawPlayerFishing(ctx, p, charScale, now, time) {
  const f = p.fishing;
  if (!f) return;

  if (f.phase === 'waiting' || f.phase === 'bite' || f.phase === 'reeling') {
    const dir = p.facing === -1 ? -1 : 1;
    const handX = Math.round(p.rx + dir * 14);
    const handY = Math.round(p.ry - 26);
    const tipX = Math.round(p.rx + dir * 48);
    const tipY = Math.round(p.ry - 56);
    const bobX = Math.round(p.rx + dir * 86);
    const bobY = f.phase === 'bite' ? 296 + Math.sin(time * 28) * 3 : f.phase === 'reeling' ? 294 + Math.sin(time * 18) * 2 : 292 + Math.sin(time * 3) * 2;

    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();
    ctx.strokeStyle = '#a4643f';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 250, 235, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bobX, bobY); ctx.stroke();

    ctx.fillStyle = '#d9362f';
    ctx.fillRect(bobX - 4, bobY - 4, 8, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bobX - 4, bobY + 1, 8, 3);
    const rip = Math.round(((time * 10) % 10) / 2) * 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.strokeRect(bobX - 5 - rip, bobY + 3, 10 + rip * 2, 2);

    if (f.phase === 'bite') {
      const bx = Math.round(p.rx);
      const by = Math.round(p.ry - charScale * 44 - 22 + Math.sin(time * 22) * 3);
      ctx.fillStyle = '#3a2412';
      ctx.fillRect(bx - 16, by - 26, 32, 26);
      ctx.fillStyle = '#ffd873';
      ctx.fillRect(bx - 14, by - 24, 28, 22);
      ctx.fillStyle = '#d9362f';
      ctx.font = 'bold 17px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', bx, by - 7);
    }
  }

  if (p.id === state.selfId && liveFish.active && liveFish.phase === 'reeling') {
    const colW = 24;
    const colH = 136;
    const mx = Math.round(p.rx + 42);
    const my = Math.max(20, Math.round(p.ry - colH - 6));

    ctx.fillStyle = '#3a2412';
    ctx.fillRect(mx - 6, my - 6, colW + 24, colH + 12);
    ctx.fillStyle = '#e0a52e';
    ctx.fillRect(mx - 4, my - 4, colW + 20, colH + 8);
    ctx.fillStyle = '#1b3b5f';
    ctx.fillRect(mx, my, colW, colH);

    const by = Math.round(my + liveFish.barY * colH);
    const bh = Math.round(liveFish.barHeight * colH);
    ctx.fillStyle = '#5ec35a';
    ctx.fillRect(mx + 2, by, colW - 4, bh);
    ctx.fillStyle = '#a8f9aa';
    ctx.fillRect(mx + 3, by + 2, colW - 6, 3);

    const fy = Math.round(my + liveFish.fishY * colH);
    drawCreatureSprite(ctx, liveFish.targetCreature?.idx ?? 0, mx + colW / 2, fy, 22);

    const px = mx + colW + 4;
    ctx.fillStyle = '#221712';
    ctx.fillRect(px, my, 8, colH);
    const fillH = Math.round(liveFish.progress * colH);
    ctx.fillStyle = liveFish.progress > 0.65 ? '#5ec35a' : liveFish.progress > 0.3 ? '#ffd873' : '#d9362f';
    ctx.fillRect(px + 1, my + colH - fillH, 6, fillH);

    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(mx - 22, my + colH + 8, 84, 14);
    ctx.fillStyle = '#ffe599';
    ctx.fillText('Hold SPACE', mx + 20, my + colH + 18);
  }

  if (f.phase === 'celebrate' && f.catch) {
    const c = f.catch;
    const age = c.startedAt ? (now - c.startedAt) / 1000 : 0.4;
    const pop = age < 0.16 ? 0.4 + (age / 0.16) * 0.85 : age < 0.28 ? 1.25 - ((age - 0.16) / 0.12) * 0.25 : 1.0;
    const hover = Math.sin(time * 6) * 3;
    const fx = Math.round(p.rx);
    const fy = Math.round(p.ry - charScale * 44 - 28 + hover);

    for (let s = 0; s < 8; s++) {
      const ang = time * 3.5 + (s * Math.PI) / 4;
      const rad = 26 + Math.sin(time * 6 + s) * 5;
      const sx = Math.round(fx + Math.cos(ang) * rad);
      const sy = Math.round(fy + Math.sin(ang) * rad * 0.65);
      ctx.fillStyle = s % 2 === 0 ? '#ffe66d' : '#72efdd';
      ctx.fillRect(sx - 2, sy, 4, 2);
      ctx.fillRect(sx - 1, sy - 1, 2, 4);
    }

    drawCreatureSprite(ctx, c.idx ?? 0, fx, fy, Math.round(52 * pop));

    const label = `${c.name} (${c.weight}kg)`;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const bw = ctx.measureText(label).width + 16;
    const by = fy - 36;
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(Math.round(fx - bw / 2 - 2), by - 18, Math.round(bw + 4), 20);
    ctx.fillStyle = c.rarity === 'Legendary' ? '#ffd873' : c.rarity === 'Rare' ? '#e8d5ff' : '#f6e8c2';
    ctx.fillRect(Math.round(fx - bw / 2), by - 16, Math.round(bw), 16);
    ctx.fillStyle = c.rarity === 'Rare' ? '#5b21b6' : '#3a2412';
    ctx.fillText(label, fx, by - 4);
  }
}

// ---- NETWORK ----
const network = new NetworkClient(handleServerMessage, (status) => {
  const badge = document.getElementById('conn-status');
  if (!badge) return;
  badge.textContent = status === 'connected' ? '● Online' : status === 'connecting' ? '◌ Connecting...' : '○ Reconnecting...';
  badge.className = 'conn-badge ' + status;
});

const studio = new PixelStudio((newAppearance) => {
  const me = state.players.get(state.selfId);
  if (me) me.appearance = newAppearance;
  network.send({ type: 'update_appearance', appearance: newAppearance });
  showToast('Character saved to your username!');
});

const chessUI = new ChessUI(network, audio);
const racerUI = new RacerUI(network, audio);
const fishingUI = new FishingUI();
const voice = new VoiceManager(network, updateVoiceHUD);

function updateVoiceHUD() {
  const joinBtn = document.getElementById('btn-voice-join');
  const muteBtn = document.getElementById('btn-voice-mute');
  const deafBtn = document.getElementById('btn-voice-deafen');
  const leaveBtn = document.getElementById('btn-voice-leave');
  if (!joinBtn) return;

  if (!voice.enabled) {
    joinBtn.classList.remove('hidden');
    muteBtn.classList.add('hidden');
    deafBtn.classList.add('hidden');
    leaveBtn.classList.add('hidden');
  } else {
    joinBtn.classList.add('hidden');
    muteBtn.classList.remove('hidden');
    deafBtn.classList.remove('hidden');
    leaveBtn.classList.remove('hidden');
    muteBtn.textContent = voice.muted ? '🔇 Muted' : voice.speaking ? '🔊 Speaking' : '🎙️ Mic On';
    muteBtn.classList.toggle('danger', voice.muted);
    muteBtn.classList.toggle('accent', !voice.muted && voice.speaking);
    deafBtn.textContent = voice.deafened ? '🔇' : '🎧';
    deafBtn.classList.toggle('active', voice.deafened);
  }
  const me = state.players.get(state.selfId);
  if (me) {
    me.voiceEnabled = voice.enabled;
    me.voiceMuted = voice.muted;
    me.speaking = voice.speaking;
  }
  updateAudioDucking();
}

function updateAudioDucking() {
  if (!voice.autoDuck || !voice.enabled || voice.deafened) {
    audio.setDucking(false);
    return;
  }
  let anyoneSpeaking = voice.speaking;
  if (!anyoneSpeaking) {
    for (const p of state.players.values()) {
      if (p.speaking) { anyoneSpeaking = true; break; }
    }
  }
  audio.setDucking(anyoneSpeaking);
}

function makePlayerRecord(p) {
  return {
    ...p,
    rx: p.x,
    ry: p.y,
    seed: hashStr(p.username || p.id),
    chatBubble: null, // { text, at }
    emoteBubble: null, // { emote, at }
    expression: 'normal',
    expressionUntil: 0,
  };
}

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h % 100);
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case 'room_joined': {
      portalCooldownUntil = performance.now() + 1200;
      isTeleporting = false;
      state.selfId = msg.selfId;
      state.username = msg.profile.username;
      state.instanceId = msg.room.instanceId;
      state.roomTheme = msg.room.theme;
      state.mood = msg.room.mood;
      state.rain = msg.room.rain;
      state.cat = msg.room.cat;
      const hadJukebox = Boolean(state.jukebox?.current);
      if (!hadJukebox) {
        state.jukebox = msg.room.jukebox;
      }
      state.builtinTracks = msg.builtinTracks || [];
      state.arcadeSummary = msg.room.arcadeSummary;

      state.players.clear();
      for (const p of msg.room.players) {
        state.players.set(p.id, makePlayerRecord(p));
      }
      const joinedMe = state.players.get(state.selfId);
      const joinedRoom = ROOMS[state.roomTheme];
      if (joinedMe && joinedRoom) {
        state.camX = Math.max(0, Math.min(joinedRoom.width - canvas.width, joinedMe.x - canvas.width / 2));
      }
      wildCreatures.length = 0;
      nextWildSpawnAt = performance.now() + 2200;
      hideLoadingOverlay();

      // Close modals & cancel live fishing when changing rooms
      chessUI.close();
      racerUI.close();
      fishingUI.close();
      liveFish.active = false;
      liveFish.phase = 'idle';
      if (msg.profile?.fishBag) fishingUI.setFishBag(msg.profile.fishBag);

      // Update audio & UI
      if (!hadJukebox) {
        audio.updateJukebox(state.jukebox);
      }
      audio.setRain(state.rain);
      voice.setSelfId(state.selfId);
      voice.resetPeersForRoom(state.players);
      updateVoiceHUD();
      updateRoomHUD();
      renderChatLog(msg.room.chatHistory || []);
      renderJukeboxPanel();
      document.getElementById('login-overlay').classList.add('hidden');
      document.getElementById('hud-username').textContent = state.username;
      break;
    }

    case 'player_joined': {
      state.players.set(msg.player.id, makePlayerRecord(msg.player));
      if (msg.player.voiceEnabled) voice.syncPeer(msg.player.id, true);
      appendSystemLog(`${msg.player.username} wandered in.`);
      updateOnlineCount();
      break;
    }

    case 'player_left': {
      voice.closePeer(msg.id);
      state.players.delete(msg.id);
      appendSystemLog(`${msg.username} left the room.`);
      updateOnlineCount();
      break;
    }

    case 'player_move': {
      const p = state.players.get(msg.id);
      if (!p) break;
      p.x = msg.x;
      p.y = msg.y;
      p.vx = msg.vx;
      p.vy = msg.vy;
      p.facing = msg.facing;
      p.anim = msg.anim;
      p.sitting = msg.sitting;
      p.seatId = msg.seatId;
      break;
    }

    case 'player_typing': {
      const p = state.players.get(msg.id);
      if (p) p.typing = msg.typing;
      break;
    }

    case 'player_prop': {
      const p = state.players.get(msg.id);
      if (p) p.prop = msg.prop;
      break;
    }

    case 'player_voice': {
      const p = state.players.get(msg.id);
      if (p) {
        p.voiceEnabled = !!msg.voiceEnabled;
        p.voiceMuted = !!msg.voiceMuted;
        p.speaking = !!msg.speaking;
        voice.syncPeer(msg.id, p.voiceEnabled);
        updateAudioDucking();
      }
      break;
    }

    case 'voice_signal': {
      voice.handleSignal(msg.from, msg.signal);
      break;
    }

    case 'player_activity': {
      const p = state.players.get(msg.id);
      if (p) p.activity = msg.activity;
      break;
    }

    case 'player_appearance': {
      const p = state.players.get(msg.id);
      if (p) p.appearance = msg.appearance;
      break;
    }

    case 'player_emote': {
      const p = state.players.get(msg.id);
      if (!p) break;
      if (msg.kind === 'bubble') {
        p.emoteBubble = { emote: msg.emote, at: performance.now() };
        p.expression = msg.emote;
        p.expressionUntil = performance.now() + 3200;
        audio.playSfx('emote');
      } else {
        p.anim = msg.emote;
        if (msg.emote === 'sit') p.sitting = true;
        else if (msg.emote !== 'idle') p.sitting = false;
      }
      break;
    }

    case 'chat': {
      const e = msg.entry;
      const p = state.players.get(e.playerId);
      if (p) {
        p.typing = false;
        p.chatBubble = { text: e.text, at: performance.now() };
      }
      appendChatEntry(e);
      audio.playSfx('chat');
      break;
    }

    case 'room_mood': {
      state.mood = msg.mood;
      state.rain = msg.rain;
      audio.setRain(state.rain);
      updateRoomHUD();
      showToast(`${msg.by} set vibe: ${msg.mood}${msg.rain ? ' + rain' : ''}`);
      break;
    }

    case 'cat_update': {
      state.cat = msg.cat;
      break;
    }

    case 'cat_petted': {
      state.cat = msg.cat;
      audio.playSfx('cat');
      const p = state.players.get(msg.playerId);
      if (p) p.emoteBubble = { emote: 'heart', at: performance.now() };
      appendSystemLog(`${msg.by} petted ${msg.cat.name}! Purr~`);
      break;
    }

    case 'jukebox_update': {
      state.jukebox = msg.jukebox;
      try { sessionStorage.setItem('daijobu_jukebox', JSON.stringify(state.jukebox)); } catch {}
      audio.updateJukebox(state.jukebox);
      renderJukeboxPanel();
      break;
    }

    case 'chess_state': {
      if (msg.summary) state.arcadeSummary = msg.summary;
      chessUI.updateState(msg.state);
      break;
    }

    case 'racer_state': {
      if (msg.summary) state.arcadeSummary = msg.summary;
      racerUI.updateState(msg.state);
      break;
    }

    case 'racer_tick': {
      racerUI.onRemoteTick(msg.id, msg.racer);
      break;
    }

    case 'racer_event': {
      racerUI.onRemoteEvent(msg.event);
      break;
    }

    case 'fish_bag_update': {
      fishingUI.setFishBag(msg.fishBag);
      break;
    }

    case 'fishing_announce': {
      appendSystemLog(`🎣 ${msg.username} reeled in a ${msg.rarity} ${msg.name} (${msg.weight} kg)!`);
      break;
    }

    case 'player_fishing': {
      const p = state.players.get(msg.id);
      if (p) {
        p.fishing = msg.fishing;
        if (p.fishing?.catch) p.fishing.catch.startedAt = performance.now();
      }
      break;
    }
  }
}

// ---- UI & HUD HELPERS ----
function showToast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

function updateOnlineCount() {
  document.getElementById('hud-online').textContent = `${state.players.size} here`;
}

function updateRoomHUD() {
  updateOnlineCount();
  document.querySelectorAll('[data-room-btn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.roomBtn === state.roomTheme);
  });
  document.querySelectorAll('[data-mood-btn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.moodBtn === state.mood);
  });
  document.getElementById('btn-rain').classList.toggle('active', state.rain);

  const privBadge = document.getElementById('private-badge');
  if (state.instanceId === 'public') {
    privBadge.textContent = 'Public Lobby';
    privBadge.title = 'Click to copy invite link';
  } else {
    const code = state.instanceId.replace(/^priv-/, '');
    privBadge.textContent = `Private: ${code} (Copy Link)`;
  }
}

function renderChatLog(history) {
  const log = document.getElementById('chat-log');
  log.innerHTML = '';
  for (const e of history) appendChatEntry(e);
}

function appendChatEntry(e) {
  const log = document.getElementById('chat-log');
  const div = document.createElement('div');
  div.className = 'chat-line';
  const name = document.createElement('span');
  name.className = 'chat-name';
  name.textContent = e.username + ': ';
  const msg = document.createElement('span');
  msg.textContent = e.text;
  div.appendChild(name);
  div.appendChild(msg);
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function appendSystemLog(text) {
  const log = document.getElementById('chat-log');
  const div = document.createElement('div');
  div.className = 'chat-line system';
  div.textContent = '✦ ' + text;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function renderJukeboxPanel() {
  const jb = state.jukebox;
  if (!jb) return;
  const cur = jb.current;
  const titleEl = document.getElementById('jb-now-title');
  const metaEl = document.getElementById('jb-now-meta');
  const miniEl = document.getElementById('hud-now-playing');

  if (cur) {
    titleEl.textContent = cur.title;
    metaEl.textContent = `${cur.artist || cur.source} • Queued by ${cur.queuedBy || 'House'}`;
    miniEl.textContent = `${jb.paused ? '⏸' : '♪'} ${cur.title}`;
  } else {
    titleEl.textContent = 'Nothing playing';
    metaEl.textContent = '';
    miniEl.textContent = '♪ Jukebox';
  }
  document.getElementById('jb-play-pause').textContent = jb.paused ? '▶ Play' : '⏸ Pause';

  // Built-in tracks list
  const builtinEl = document.getElementById('jb-builtin-list');
  builtinEl.innerHTML = '';
  for (const t of state.builtinTracks) {
    const row = document.createElement('div');
    row.className = 'jb-item';
    row.innerHTML = `
      <div><strong>${escapeHtml(t.title)}</strong> <small>(${t.bpm} BPM)</small></div>
      <div class="jb-item-btns">
        <button class="mini-btn" data-act="play">Play</button>
        <button class="mini-btn" data-act="queue">+ Queue</button>
      </div>
    `;
    row.querySelector('[data-act="play"]').addEventListener('click', () => {
      audio.unlock();
      network.send({ type: 'jukebox_action', action: 'queue', track: t, playNow: true });
    });
    row.querySelector('[data-act="queue"]').addEventListener('click', () => {
      audio.unlock();
      network.send({ type: 'jukebox_action', action: 'queue', track: t, playNow: false });
      showToast(`Queued "${t.title}"`);
    });
    builtinEl.appendChild(row);
  }

  // Queue list
  const qEl = document.getElementById('jb-queue-list');
  if (!jb.queue.length) {
    qEl.innerHTML = '<div class="muted">Queue is empty — built-in tracks auto-rotate!</div>';
  } else {
    qEl.innerHTML = '';
    jb.queue.forEach((t, idx) => {
      const row = document.createElement('div');
      row.className = 'jb-item';
      row.innerHTML = `
        <div><strong>${idx + 1}. ${escapeHtml(t.title)}</strong> <small>(${t.source} • ${escapeHtml(t.queuedBy || '')})</small></div>
        <button class="mini-btn danger">✕</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        network.send({ type: 'jukebox_action', action: 'remove_queue', index: idx });
      });
      qEl.appendChild(row);
    });
  }
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---- CHAT & EMOTES ----
function triggerBubbleEmote(emote) {
  audio.unlock();
  network.send({ type: 'emote', kind: 'bubble', emote });
}

function triggerActionEmote(action) {
  audio.unlock();
  const me = state.players.get(state.selfId);
  if (me) {
    me.anim = action;
    me.sitting = action === 'sit';
    me.vx = 0;
  }
  network.send({ type: 'emote', kind: 'action', emote: action });
}

function sendChatOrCommand(rawText) {
  const text = rawText.trim();
  if (!text) return;
  audio.unlock();

  if (text.startsWith('/')) {
    const cmd = text.slice(1).toLowerCase().split(/\s+/)[0];
    if (BUBBLE_EMOTES.includes(cmd)) {
      triggerBubbleEmote(cmd);
      return;
    }
    if (ACTION_EMOTES.includes(cmd)) {
      triggerActionEmote(cmd);
      return;
    }
    if (cmd === 'pet' && state.cat) {
      network.send({ type: 'pet_cat' });
      return;
    }
    if (cmd === 'help') {
      appendSystemLog('Commands: /sit /dance /wave /cheer /sleep /heart /sweat /laugh /music /zzz /shock /think /angry /pet');
      return;
    }
  }
  network.send({ type: 'chat', text });
}

// ---- INTERACTABLES ----
let portalCooldownUntil = 0;
let isTeleporting = false;
let loadingHideTimer = null;

const INDOOR_THEMES = new Set(['cafe', 'arcade']);
function isIndoorPortal(door) {
  return INDOOR_THEMES.has(state.roomTheme) || INDOOR_THEMES.has(door.targetTheme);
}

let dissolveRaf = null;
function runPixelDissolve(mode) {
  const c = document.getElementById('scene-fade');
  if (!c) return;
  if (dissolveRaf) { cancelAnimationFrame(dissolveRaf); dissolveRaf = null; }
  const BLOCK = 16;
  const w = (c.width = c.clientWidth || 880);
  const h = (c.height = c.clientHeight || 440);
  const ctx2 = c.getContext('2d');
  const cols = Math.ceil(w / BLOCK);
  const rows = Math.ceil(h / BLOCK);
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) cells.push([col * BLOCK, r * BLOCK]);
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const STEPS = 12;
  let step = 0;
  if (mode === 'out') {
    ctx2.fillStyle = '#0c0a12';
    ctx2.fillRect(0, 0, w, h);
  } else {
    ctx2.clearRect(0, 0, w, h);
  }
  const perStep = Math.ceil(cells.length / STEPS);
  function tick() {
    const start = step * perStep;
    const end = Math.min(cells.length, start + perStep);
    ctx2.fillStyle = '#0c0a12';
    for (let i = start; i < end; i++) {
      const [bx, by] = cells[i];
      if (mode === 'in') ctx2.fillRect(bx, by, BLOCK, BLOCK);
      else ctx2.clearRect(bx, by, BLOCK, BLOCK);
    }
    step++;
    if (step < STEPS) {
      dissolveRaf = requestAnimationFrame(tick);
    } else {
      dissolveRaf = null;
      if (mode === 'out') ctx2.clearRect(0, 0, w, h);
    }
  }
  dissolveRaf = requestAnimationFrame(tick);
}

function showLoadingOverlay() {
  if (loadingHideTimer) { clearTimeout(loadingHideTimer); loadingHideTimer = null; }
  runPixelDissolve('in');
}

function hideLoadingOverlay() {
  if (loadingHideTimer) clearTimeout(loadingHideTimer);
  loadingHideTimer = setTimeout(() => {
    runPixelDissolve('out');
    loadingHideTimer = null;
  }, 180);
}

function findNearbyInteractable() {
  const me = state.players.get(state.selfId);
  const roomDef = ROOMS[state.roomTheme];
  if (!me || !roomDef) return null;

  // Hide action popup while player is sitting, performing an action emote, or inside an activity modal
  if (
    me.sitting ||
    ['sit', 'sleep', 'dance', 'wave', 'cheer'].includes(me.anim) ||
    studio.open ||
    chessUI.open ||
    racerUI.open ||
    liveFish.active
  ) {
    return null;
  }

  // Priority: Cat -> Arcade Cabinets -> Fishing -> Fish Storage -> Doors -> Jukebox -> Seats
  if (state.cat && Math.hypot(me.x - state.cat.x, me.y - state.cat.y) < 58) {
    return { kind: 'cat', x: state.cat.x, y: state.cat.y - 36, label: `[E] Pet ${state.cat.name}` };
  }
  for (const cab of roomDef.cabinets || []) {
    if (Math.hypot(me.x - cab.x, me.y - cab.y) < 62) {
      return { kind: 'cabinet', cabinet: cab, x: cab.x, y: cab.y - 98, label: `[E] ${cab.label}` };
    }
  }
  for (const spot of roomDef.fishingSpots || []) {
    if (Math.hypot(me.x - spot.x, me.y - spot.y) < 54) {
      return { kind: 'fishing', x: spot.x, y: spot.y - 54, label: `[E] ${spot.label}` };
    }
  }
  if (roomDef.fishStorage && Math.hypot(me.x - roomDef.fishStorage.x, me.y - roomDef.fishStorage.y) < 48) {
    return { kind: 'fish_bag', x: roomDef.fishStorage.x, y: roomDef.fishStorage.y - 52, label: `[E] ${roomDef.fishStorage.label}` };
  }
  for (const wc of wildCreatures) {
    if (Math.abs(me.x - wc.x) < 34 && Math.abs(me.y - wc.y) < 56) {
      return { kind: 'wild_creature', creature: wc, x: wc.x, y: wc.y - 34, label: `[E] Catch ${wc.name}` };
    }
  }
  for (const door of roomDef.doors || []) {
    if (isIndoorPortal(door) && Math.hypot(me.x - door.x, me.y - door.y) < 56) {
      return { kind: 'door', door, x: door.x, y: door.y - 102, label: `[E] ${door.label}` };
    }
  }
  if (roomDef.jukebox && Math.hypot(me.x - roomDef.jukebox.x, me.y - roomDef.jukebox.y) < 60) {
    return { kind: 'jukebox', x: roomDef.jukebox.x, y: roomDef.jukebox.y - 74, label: `[E] Open ${roomDef.jukebox.label}` };
  }
  if (roomDef.bulletin && Math.hypot(me.x - roomDef.bulletin.x, me.y - roomDef.bulletin.y) < 52) {
    return { kind: 'bulletin', x: roomDef.bulletin.x, y: roomDef.bulletin.y - 110, label: `[E] ${roomDef.bulletin.label}` };
  }
  for (const seat of roomDef.seats || []) {
    if (Math.hypot(me.x - seat.x, me.y - seat.y) < 42) {
      return { kind: 'seat', seat, x: seat.x, y: seat.y - 48, label: `[E] ${seat.label}` };
    }
  }
  return null;
}

function executeInteract() {
  const target = state.nearbyInteract;
  if (!target) return;
  audio.unlock();

  if (target.kind === 'cat') {
    network.send({ type: 'pet_cat' });
  } else if (target.kind === 'door') {
    showLoadingOverlay();
    network.send({ type: 'switch_room', theme: target.door.targetTheme, fromTheme: state.roomTheme });
  } else if (target.kind === 'jukebox') {
    document.getElementById('jukebox-modal').classList.toggle('hidden');
  } else if (target.kind === 'seat') {
    const me = state.players.get(state.selfId);
    if (me) {
      me.x = target.seat.x;
      me.y = target.seat.y;
      me.vx = 0;
      me.vy = 0;
      me.facing = target.seat.facing;
      me.sitting = true;
      me.seatId = target.seat.id;
      me.anim = 'sit';
      sendMyMove(true);
    }
  } else if (target.kind === 'cabinet') {
    if (target.cabinet.id === 'chess') chessUI.show(state.selfId);
    else if (target.cabinet.id === 'racer') racerUI.show(state.selfId);
  } else if (target.kind === 'fishing') {
    startLiveFishing();
  } else if (target.kind === 'fish_bag') {
    fishingUI.toggle();
  } else if (target.kind === 'wild_creature') {
    const wc = target.creature;
    const idx = wildCreatures.indexOf(wc);
    if (idx !== -1) wildCreatures.splice(idx, 1);
    const weight = +(wc.minKg + Math.random() * (wc.maxKg - wc.minKg)).toFixed(2);
    audio.playSfx('catch');
    network.send({
      type: 'fishing_catch',
      catch: { id: wc.id, name: wc.name, rarity: wc.rarity, weight },
    });
    const me = state.players.get(state.selfId);
    if (me) {
      liveFish.caughtBanner = { name: wc.name, rarity: wc.rarity, weight, until: performance.now() + 2600 };
    }
  } else if (target.kind === 'bulletin') {
    const notes = [
      '📜 Town Bulletin: Library & Market open daily! Whispering Lake is west of Sunlit Square.',
      '📜 Town Bulletin: Starlight Arcade hosts Pixel Chess & Crash Turbo tournaments!',
      '📜 Town Bulletin: Try drawing all 10 poses in Pixel Studio to customize your adventurer!',
    ];
    const note = notes[Math.floor(Math.random() * notes.length)];
    showToast(note);
    appendSystemLog(note);
  }
}

// ---- PHYSICS & GAME LOOP ----
function isModalBlockingInput() {
  return (
    !document.getElementById('login-overlay').classList.contains('hidden') ||
    studio.open ||
    chessUI.open ||
    racerUI.open ||
    document.activeElement?.tagName === 'INPUT' ||
    document.activeElement?.tagName === 'TEXTAREA'
  );
}

function sendMyMove(force = false) {
  const me = state.players.get(state.selfId);
  if (!me) return;
  const now = performance.now();
  if (!force && now - lastMoveSend < 55) return;
  lastMoveSend = now;
  network.send({
    type: 'move',
    x: Math.round(me.x * 10) / 10,
    y: Math.round(me.y * 10) / 10,
    vx: Math.round(me.vx),
    vy: Math.round(me.vy),
    facing: me.facing,
    anim: me.anim,
    sitting: me.sitting,
    seatId: me.seatId,
  });
}

function stepPhysics(dt) {
  const me = state.players.get(state.selfId);
  const roomDef = ROOMS[state.roomTheme];
  if (!me || !roomDef) return;

  const blocked = isModalBlockingInput();
  const left = !blocked && (keys.ArrowLeft || keys.KeyA);
  const right = !blocked && (keys.ArrowRight || keys.KeyD);
  const jump = !blocked && !liveFish.active && (keys.ArrowUp || keys.KeyW || keys.Space);
  const down = !blocked && (keys.ArrowDown || keys.KeyS);

  if (liveFish.active && (left || right)) {
    cancelLiveFishing();
  }

  if (isRunning && ((runDir === -1 && !left) || (runDir === 1 && !right))) {
    isRunning = false;
    runDir = 0;
  }

  const speed = isRunning ? 315 : 175;
  let moved = false;

  if (left && !right) {
    me.vx = -speed;
    me.facing = -1;
    me.sitting = false;
    me.seatId = null;
    moved = true;
  } else if (right && !left) {
    me.vx = speed;
    me.facing = 1;
    me.sitting = false;
    me.seatId = null;
    moved = true;
  } else {
    me.vx = 0;
  }

  // Check grounded state
  let onGround = me.y >= GROUND_Y;
  let onPlatform = null;
  if (!onGround && me.vy >= 0) {
    for (const plat of roomDef.platforms) {
      if (me.x >= plat.x + 4 && me.x <= plat.x + plat.w - 4 && Math.abs(me.y - plat.y) <= 6) {
        onGround = true;
        onPlatform = plat;
        break;
      }
    }
  }

  if (jump && onGround) {
    if (down && onPlatform) {
      // Drop down gently through platform
      me.y += 8;
      me.vy = 60;
    } else {
      me.vy = -440;
      me.sitting = false;
      me.seatId = null;
      audio.playSfx('jump');
    }
    moved = true;
  }

  // Gravity & one-way platform landings
  const prevY = me.y;
  me.vy += 1180 * dt;
  me.x += me.vx * dt;
  me.y += me.vy * dt;

  // Platform collision (one-way from above)
  if (me.vy >= 0 && !down) {
    for (const plat of roomDef.platforms) {
      if (me.x >= plat.x + 4 && me.x <= plat.x + plat.w - 4 && prevY <= plat.y + 4 && me.y >= plat.y) {
        me.y = plat.y;
        me.vy = 0;
      }
    }
  }

  // Ground collision
  if (me.y >= GROUND_Y) {
    me.y = GROUND_Y;
    me.vy = 0;
  }
  me.x = Math.max(32, Math.min(roomDef.width - 32, me.x));
  me.rx = me.x;
  me.ry = me.y;

  // Determine animation state
  const isAirborne = me.vy !== 0 && me.y < GROUND_Y && !roomDef.platforms.some((pl) => Math.abs(me.y - pl.y) < 1 && me.x >= pl.x && me.x <= pl.x + pl.w);
  if (isAirborne) {
    me.anim = 'jump';
  } else if (Math.abs(me.vx) > 5) {
    me.anim = isRunning ? 'run' : 'walk';
  } else if (me.sitting) {
    me.anim = 'sit';
  } else if (['dance', 'wave', 'cheer', 'sleep'].includes(me.anim)) {
    // keep cozy action emote until player moves
  } else {
    me.anim = 'idle';
  }

  if (moved || isAirborne || Math.abs(me.vy) > 1) {
    sendMyMove(false);
  } else if (me.anim === 'idle' && lastMoveSend > 0 && performance.now() - lastMoveSend < 150) {
    sendMyMove(true);
  }

  // Smoothly interpolate remote players
  for (const [id, p] of state.players) {
    if (id === state.selfId) continue;
    p.rx += (p.x - p.rx) * Math.min(1, dt * 14);
    p.ry += (p.y - p.ry) * Math.min(1, dt * 14);
  }

  // Smooth camera follow
  const targetCam = Math.max(0, Math.min(roomDef.width - VIEW_W, me.x - VIEW_W / 2));
  state.camX += (targetCam - state.camX) * Math.min(1, dt * 7);

  state.nearbyInteract = findNearbyInteractable();

  // Update ambient wild creatures
  updateWildCreatures(dt);

  // Auto-trigger outdoor portals without needing [E]
  if (performance.now() > portalCooldownUntil && !isTeleporting && !me.sitting && !liveFish.active) {
    for (const door of roomDef.doors || []) {
      if (!isIndoorPortal(door) && Math.hypot(me.x - door.x, me.y - door.y) < 38) {
        isTeleporting = true;
        showLoadingOverlay();
        network.send({ type: 'switch_room', theme: door.targetTheme, fromTheme: state.roomTheme });
        break;
      }
    }
  }
}

// Draw cozy GBA speech bubble above character
function drawChatBubble(ctx, x, y, text, ageSec) {
  const alpha = ageSec > 6.0 ? Math.max(0, 1 - (ageSec - 6.0) / 1.0) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 11px monospace';

  // Wrap lines cleanly
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > 164 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);

  let maxW = 36;
  for (const l of shown) maxW = Math.max(maxW, ctx.measureText(l).width);
  const bw = Math.round(maxW + 16);
  const bh = shown.length * 14 + 10;
  const bx = Math.round(x - bw / 2);
  const by = Math.round(y - bh);

  // GBA parchment frame
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
  ctx.fillStyle = '#fff9ec';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#e7d4b5';
  ctx.fillRect(bx, by + bh - 3, bw, 3);
  // Speech pointer
  ctx.fillStyle = '#2c1d18';
  ctx.fillRect(Math.round(x - 4), by + bh + 1, 8, 4);
  ctx.fillStyle = '#fff9ec';
  ctx.fillRect(Math.round(x - 2), by + bh, 4, 4);

  ctx.fillStyle = '#2c1d18';
  ctx.textAlign = 'center';
  shown.forEach((l, i) => {
    ctx.fillText(l, Math.round(x), by + 14 + i * 14);
  });
  ctx.restore();
}

const wildCreatures = [];
let nextWildSpawnAt = 0;

const WILD_SPECIES = {
  butterfly: { id: 'butterfly', name: 'Meadow Butterfly', rarity: 'Common', minKg: 0.01, maxKg: 0.03, color: '#ffd166', accent: '#ff6b6b' },
  cricket: { id: 'cricket', name: 'Grass Cricket', rarity: 'Uncommon', minKg: 0.02, maxKg: 0.05, color: '#8ac926', accent: '#386641' },
  frog: { id: 'frog', name: 'Lake Frog', rarity: 'Rare', minKg: 0.15, maxKg: 0.45, color: '#52b788', accent: '#2d6a4f' },
  golden_beetle: { id: 'golden_beetle', name: 'Golden Beetle', rarity: 'Legendary', minKg: 0.05, maxKg: 0.12, color: '#ffbe0b', accent: '#fb5607' },
};

function spawnWildCreature(now) {
  const theme = state.roomTheme;
  if (theme === 'cafe' || theme === 'arcade') return;
  let pool = [];
  let x = 200;
  let baseY = 368;
  if (theme === 'square') {
    pool = Math.random() < 0.08 ? ['golden_beetle'] : ['butterfly', 'cricket'];
    const zones = [[80, 240], [520, 620], [920, 1080]];
    const z = zones[Math.floor(Math.random() * zones.length)];
    x = z[0] + Math.random() * (z[1] - z[0]);
  } else if (theme === 'village2') {
    pool = Math.random() < 0.1 ? ['golden_beetle'] : ['butterfly', 'cricket'];
    const zones = [[120, 300], [620, 740], [980, 1180]];
    const z = zones[Math.floor(Math.random() * zones.length)];
    x = z[0] + Math.random() * (z[1] - z[0]);
  } else if (theme === 'lake') {
    const r = Math.random();
    if (r < 0.42) {
      pool = ['frog'];
      x = 560 + Math.random() * 260;
    } else if (r < 0.78) {
      pool = ['butterfly'];
      x = 880 + Math.random() * 300;
    } else {
      pool = ['cricket'];
      x = 760 + Math.random() * 340;
    }
  }
  if (!pool.length) return;
  const spec = WILD_SPECIES[pool[Math.floor(Math.random() * pool.length)]];
  wildCreatures.push({
    ...spec,
    x,
    y: spec.id === 'butterfly' ? baseY - 26 - Math.random() * 18 : baseY,
    baseY,
    vx: (Math.random() - 0.5) * 24,
    phase: Math.random() * Math.PI * 2,
    expiresAt: now + 8000 + Math.random() * 4500,
  });
}

function updateWildCreatures(dt) {
  const now = performance.now();
  for (let i = wildCreatures.length - 1; i >= 0; i--) {
    const wc = wildCreatures[i];
    if (now >= wc.expiresAt) {
      wildCreatures.splice(i, 1);
      continue;
    }
    wc.phase += dt * 4;
    if (wc.id === 'butterfly') {
      wc.x += Math.sin(wc.phase * 0.7) * 18 * dt;
      wc.y = wc.baseY - 28 + Math.sin(wc.phase * 1.6) * 7;
    } else if (wc.id === 'frog' || wc.id === 'cricket') {
      const hop = Math.max(0, Math.sin(wc.phase * 0.9));
      wc.y = wc.baseY - hop * (wc.id === 'frog' ? 14 : 8);
      if (hop > 0.2) wc.x += wc.vx * dt;
    } else {
      wc.x += Math.sin(wc.phase * 0.5) * 10 * dt;
    }
  }
  if (now >= nextWildSpawnAt && wildCreatures.length < 3) {
    spawnWildCreature(now);
    nextWildSpawnAt = now + 4000 + Math.random() * 3500;
  }
}

function drawWildCreatures(ctx, time) {
  for (const wc of wildCreatures) {
    const cx = Math.round(wc.x);
    const cy = Math.round(wc.y);
    ctx.save();
    if (wc.id === 'butterfly') {
      const flap = Math.sin(time * 16 + wc.phase) > 0 ? 5 : 2;
      ctx.fillStyle = wc.color;
      ctx.fillRect(cx - flap, cy - 3, flap, 5);
      ctx.fillRect(cx + 1, cy - 3, flap, 5);
      ctx.fillStyle = wc.accent;
      ctx.fillRect(cx - 1, cy - 3, 2, 6);
    } else if (wc.id === 'frog') {
      ctx.fillStyle = wc.accent;
      ctx.fillRect(cx - 6, cy - 5, 12, 6);
      ctx.fillStyle = wc.color;
      ctx.fillRect(cx - 5, cy - 7, 10, 6);
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx - 4, cy - 8, 2, 2);
      ctx.fillRect(cx + 2, cy - 8, 2, 2);
    } else {
      ctx.fillStyle = wc.accent;
      ctx.fillRect(cx - 4, cy - 4, 8, 4);
      ctx.fillStyle = wc.color;
      ctx.fillRect(cx - 3, cy - 5, 6, 3);
    }
    ctx.restore();
  }
}

function renderWorld(now) {
  const time = now / 1000;
  const roomDef = ROOMS[state.roomTheme] || ROOMS.square;
  const beatPulse = audio.getBeatPulse();

  const camSnap = Math.round(state.camX / 2) * 2;
  if (window.innerWidth <= 860) {
    const me = state.players.get(state.selfId);
    if (me) {
      const pct = Math.max(0, Math.min(100, ((me.rx - camSnap) / canvas.width) * 100));
      canvas.style.objectPosition = `${pct.toFixed(1)}% bottom`;
    }
  } else if (canvas.style.objectPosition) {
    canvas.style.objectPosition = '';
  }
  wctx.clearRect(0, 0, VIEW_W, VIEW_H);
  renderRoomBackground(wctx, roomDef, camSnap, state.mood, state.rain, time, beatPulse, state.arcadeSummary);

  wctx.save();
  wctx.translate(-camSnap, 0);
  drawWildCreatures(wctx, time);

  // Draw cozy room cat (Sunlit Square = 2, larger inside rooms/house/interior)
  const charScale = state.roomTheme === 'square' ? 2 : 2.35;
  if (state.cat) {
    drawPixelCat(wctx, state.cat, time, state.roomTheme === 'square' ? 1 : 1.15);
  }

  // Sort players by Y so layering looks natural
  const sorted = Array.from(state.players.values()).sort((a, b) => a.ry - b.ry);
  for (const p of sorted) {
    if (p.anim !== 'idle' || p.sitting || p.fishing) {
      p.idleSince = now;
    } else if (!p.idleSince) {
      p.idleSince = now;
    }
    const idleFront = p.anim === 'idle' && !p.sitting && !p.fishing && (now - p.idleSince > 3500);
    const expr = p.expressionUntil > now ? p.expression : (p.anim === 'sleep' ? 'sleep' : p.anim === 'cheer' ? 'cheer' : 'normal');
    drawCharacter(wctx, p.appearance, p.rx, p.ry, {
      scale: charScale,
      facing: p.facing,
      anim: p.anim,
      sitting: p.sitting,
      idleFront,
      time,
      seed: p.seed,
      musicPulse: beatPulse,
      expression: expr,
      prop: p.prop,
    });
  }
  wctx.restore();

  // Snap the whole scene to the chunky 2x2 GBA pixel grid
  sctx.imageSmoothingEnabled = false;
  sctx.clearRect(0, 0, VIEW_W / 2, VIEW_H / 2);
  sctx.drawImage(worldCanvas, 0, 0, VIEW_W / 2, VIEW_H / 2);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.drawImage(smallCanvas, 0, 0, VIEW_W, VIEW_H);

  // Crisp text overlays (names, chat, prompts) drawn at full resolution
  ctx.save();
  ctx.translate(-camSnap, 0);
  for (const p of sorted) {
    // Username plaque below feet (with green border glow when speaking in voice!)
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const voiceTag = p.voiceEnabled ? (p.voiceMuted ? ' 🔇' : p.speaking ? ' 🔊' : ' 🎙') : '';
    const displayLabel = p.username + voiceTag;
    const nameW = Math.max(44, ctx.measureText(displayLabel).width + 12);
    ctx.fillStyle = p.speaking ? '#2f7035' : (p.id === state.selfId ? 'rgba(65, 38, 28, 0.82)' : 'rgba(28, 20, 32, 0.72)');
    ctx.fillRect(Math.round(p.rx - nameW / 2), Math.round(p.ry + 4), Math.round(nameW), 15);
    if (p.speaking) {
      ctx.strokeStyle = '#8ee08e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.round(p.rx - nameW / 2), Math.round(p.ry + 4), Math.round(nameW), 15);
    }
    ctx.fillStyle = p.speaking ? '#ffffff' : (p.id === state.selfId ? '#ffe599' : '#f8f0e3');
    ctx.fillText(displayLabel, Math.round(p.rx), Math.round(p.ry + 15));

    const headTop = Math.round(charScale * 44 + 8);
    // Activity badge (e.g., Playing Chess / Crash Turbo)
    if (p.activity) {
      const actText = p.activity === 'chess' ? '♟ Playing Chess' : '🏎 Crash Turbo';
      const aw = ctx.measureText(actText).width + 12;
      ctx.fillStyle = 'rgba(20, 16, 40, 0.88)';
      ctx.fillRect(Math.round(p.rx - aw / 2), Math.round(p.ry - headTop - 16), Math.round(aw), 16);
      ctx.fillStyle = '#00f5d4';
      ctx.fillText(actText, Math.round(p.rx), Math.round(p.ry - headTop - 4));
    }

    // Typing indicator (...)
    if (p.typing) {
      const dots = '.'.repeat(1 + (Math.floor(time * 3) % 3));
      drawChatBubble(ctx, p.rx, p.ry - headTop, dots, 0);
    } else if (p.chatBubble) {
      const age = (now - p.chatBubble.at) / 1000;
      if (age < 7.0) {
        drawChatBubble(ctx, p.rx, p.ry - headTop, p.chatBubble.text, age);
      } else {
        p.chatBubble = null;
      }
    }

    // Overhead pixel emote bubble
    if (p.emoteBubble) {
      const age = (now - p.emoteBubble.at) / 1000;
      if (age < 3.2) {
        const offset = p.chatBubble ? 42 : 0;
        drawEmoteBubble(ctx, p.rx, p.ry - headTop - 2 - offset, p.emoteBubble.emote, age);
      } else {
        p.emoteBubble = null;
      }
    }

    // Live in-world fishing rod, bobber, floating reeling meter, & overhead catch celebration
    drawPlayerFishing(ctx, p, charScale, now, time);
  }

  // Floating [E] Interaction prompt (follows interactable direction, never covers character)
  if (state.nearbyInteract) {
    const it = state.nearbyInteract;
    const me = state.players.get(state.selfId);
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const pw = ctx.measureText(it.label).width + 18;
    const bob = Math.sin(time * 5) * 2;

    let px = it.x;
    let py = it.y;
    if (me) {
      const halfCharW = Math.round(charScale * 14);
      const charTop = me.ry - charScale * 44;
      const charBot = me.ry + 6;
      const overlapsX = Math.abs(px - me.rx) < pw / 2 + halfCharW + 4;
      const overlapsY = py > charTop - 4 && py - 20 < charBot;

      if (overlapsX && overlapsY) {
        const dx = it.x - me.rx;
        if (Math.abs(dx) >= 4) {
          // Shift toward the side the action is coming from
          px = me.rx + Math.sign(dx) * (halfCharW + pw / 2 + 10);
        } else if (py < charTop + 26) {
          py = charTop - 8;
        } else {
          // Dead-center on object: pick side with more room inside viewport
          const dir = me.rx - camSnap > VIEW_W / 2 ? -1 : 1;
          px = me.rx + dir * (halfCharW + pw / 2 + 10);
        }
      }
    }
    px = Math.max(camSnap + pw / 2 + 8, Math.min(camSnap + VIEW_W - pw / 2 - 8, px));
    py = Math.max(26, Math.min(VIEW_H - 12, py));

    ctx.fillStyle = '#2c1d18';
    ctx.fillRect(Math.round(px - pw / 2 - 2), Math.round(py - 20 + bob), Math.round(pw + 4), 22);
    ctx.fillStyle = '#ffe599';
    ctx.fillRect(Math.round(px - pw / 2), Math.round(py - 18 + bob), Math.round(pw), 18);
    ctx.fillStyle = '#2c1d18';
    ctx.fillText(it.label, Math.round(px), Math.round(py - 5 + bob));
  }

  ctx.restore();

  renderRoomForeground(ctx, roomDef, camSnap, state.mood, state.rain, time);
}

let lastTick = performance.now();
function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTick) / 1000);
  lastTick = now;
  stepPhysics(dt);
  stepLiveFishing(dt, now);
  renderWorld(now);
  requestAnimationFrame(gameLoop);
}

// ---- EVENT WIRING ----
function bindEvents() {
  // Check ?room=CODE invite param
  const urlParams = new URLSearchParams(location.search);
  const inviteCode = urlParams.get('room');
  const savedName = localStorage.getItem('daijobu_username') || '';
  document.getElementById('login-username').value = savedName;
  if (inviteCode) {
    document.getElementById('login-private-code').value = inviteCode.toUpperCase();
    document.getElementById('login-mode-private').checked = true;
    document.getElementById('private-code-row').classList.remove('hidden');
  }

  document.querySelectorAll('input[name="room-mode"]').forEach((r) => {
    r.addEventListener('change', () => {
      const isPriv = document.getElementById('login-mode-private').checked;
      document.getElementById('private-code-row').classList.toggle('hidden', !isPriv);
    });
  });

  document.getElementById('btn-gen-code').addEventListener('click', () => {
    const code = Math.random().toString(36).slice(2, 6).toUpperCase() + Math.floor(10 + Math.random() * 89);
    document.getElementById('login-private-code').value = code;
  });

  document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    audio.unlock();
    const username = document.getElementById('login-username').value.trim() || 'Traveler';
    localStorage.setItem('daijobu_username', username);
    const isPriv = document.getElementById('login-mode-private').checked;
    let instanceId = 'public';
    if (isPriv) {
      let code = document.getElementById('login-private-code').value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!code) code = Math.random().toString(36).slice(2, 6).toUpperCase();
      instanceId = 'priv-' + code;
      const u = new URL(location.href);
      u.searchParams.set('room', code);
      history.replaceState(null, '', u.toString());
    } else {
      const u = new URL(location.href);
      u.searchParams.delete('room');
      history.replaceState(null, '', u.toString());
    }
    const theme = document.getElementById('login-room-theme').value || 'square';
    network.connect({ username, instanceId, theme });
  });

  // Keyboard controls
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (isModalBlockingInput()) {
      if (e.code === 'Escape') {
        studio.hide();
        chessUI.close();
        racerUI.close();
        fishingUI.close();
        document.getElementById('jukebox-modal').classList.add('hidden');
      }
      return;
    }

    // Double-tap left/right movement key to run!
    if (!e.repeat && (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD')) {
      const dir = (e.code === 'ArrowLeft' || e.code === 'KeyA') ? -1 : 1;
      const nowMs = performance.now();
      if (lastTapDir === dir && nowMs - lastTapTime < 280) {
        isRunning = true;
        runDir = dir;
      } else {
        lastTapDir = dir;
        lastTapTime = nowMs;
      }
    }

    if (e.code === 'Space' && liveFish.active) {
      e.preventDefault();
      if (!e.repeat) triggerFishingAction();
      liveFish.holding = true;
      return;
    }
    if (e.code === 'Escape' && liveFish.active) {
      cancelLiveFishing();
      return;
    }

    if (e.code === 'KeyE') {
      if (liveFish.active && liveFish.phase === 'bite') {
        triggerFishingAction();
      } else {
        executeInteract();
      }
    } else if (e.code === 'KeyV') {
      if (voice.enabled) voice.toggleMute();
    } else if (e.code === 'Enter') {
      e.preventDefault();
      document.getElementById('chat-input').focus();
    } else if (e.code.startsWith('Digit')) {
      const idx = Number(e.code.replace('Digit', '')) - 1;
      if (idx >= 0 && idx < BUBBLE_EMOTES.length) {
        triggerBubbleEmote(BUBBLE_EMOTES[idx]);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Space') liveFish.holding = false;
  });

  // Click canvas to interact or reel while fishing
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    if (liveFish.active) {
      triggerFishingAction();
    } else if (state.nearbyInteract) {
      executeInteract();
    }
  });
  window.addEventListener('pointerup', () => {
    liveFish.holding = false;
  });

  // Room switcher tabs
  document.querySelectorAll('[data-room-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      network.send({ type: 'switch_room', theme: btn.dataset.roomBtn });
    });
  });

  // Mood & rain controls
  document.querySelectorAll('[data-mood-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      network.send({ type: 'room_mood', mood: btn.dataset.moodBtn, rain: state.rain });
    });
  });
  document.getElementById('btn-rain').addEventListener('click', () => {
    audio.unlock();
    network.send({ type: 'room_mood', mood: state.mood, rain: !state.rain });
  });

  // Copy Invite Link / Switch Private
  document.getElementById('private-badge').addEventListener('click', () => {
    navigator.clipboard?.writeText(location.href).then(
      () => showToast('Invite link copied! Share it with friends.'),
      () => showToast('Share your browser URL to invite friends!')
    );
  });

  // Voice chat buttons
  document.getElementById('btn-voice-join').addEventListener('click', async () => {
    audio.unlock();
    try {
      await voice.joinVoice();
      showToast('Voice chat joined! Press V anytime to mute/unmute.');
    } catch (err) {
      showToast('Mic access denied or unavailable: ' + err.message);
    }
  });
  document.getElementById('btn-voice-mute').addEventListener('click', () => voice.toggleMute());
  document.getElementById('btn-voice-deafen').addEventListener('click', () => voice.toggleDeafen());
  document.getElementById('btn-voice-leave').addEventListener('click', () => {
    voice.leaveVoice();
    showToast('Left voice chat.');
  });

  // Voice quality & mic settings popover
  const voicePop = document.getElementById('voice-settings-pop');
  const micSelect = document.getElementById('voice-mic-select');
  const hifiCheck = document.getElementById('voice-hifi-check');
  const duckCheck = document.getElementById('voice-duck-check');
  const voiceVol = document.getElementById('voice-vol-slider');

  hifiCheck.checked = voice.hifiMode;
  duckCheck.checked = voice.autoDuck;
  voiceVol.value = Math.round(voice.voiceVolume * 100);

  async function refreshMicList() {
    try {
      const mics = await voice.listMicrophones();
      micSelect.innerHTML = '<option value="">Default Microphone</option>';
      for (const m of mics) {
        const opt = document.createElement('option');
        opt.value = m.deviceId;
        opt.textContent = m.label || `Microphone (${m.deviceId.slice(0, 6)})`;
        if (m.deviceId === voice.deviceId) opt.selected = true;
        micSelect.appendChild(opt);
      }
    } catch {}
  }

  document.getElementById('btn-voice-settings').addEventListener('click', () => {
    voicePop.classList.toggle('hidden');
    if (!voicePop.classList.contains('hidden')) refreshMicList();
  });
  document.getElementById('btn-voice-settings-close').addEventListener('click', () => {
    voicePop.classList.add('hidden');
  });
  micSelect.addEventListener('change', () => voice.setMicrophone(micSelect.value));
  hifiCheck.addEventListener('change', () => {
    voice.setHifiMode(hifiCheck.checked);
    showToast(hifiCheck.checked ? 'Headset Hi-Fi Mode ON (48kHz raw)' : 'Standard Echo-Cancel Mode ON');
  });
  duckCheck.addEventListener('change', () => voice.setAutoDuck(duckCheck.checked));
  voiceVol.addEventListener('input', () => voice.setVoiceVolume(Number(voiceVol.value) / 100));

  // Fish Storage side panel toggle
  document.getElementById('btn-open-fish-bag').addEventListener('click', () => {
    fishingUI.toggle();
  });

  // Pixel Studio button
  document.getElementById('btn-open-studio').addEventListener('click', () => {
    const me = state.players.get(state.selfId);
    if (me) studio.show(me.appearance);
  });

  // Jukebox modal & controls
  document.getElementById('btn-open-jukebox').addEventListener('click', () => {
    audio.unlock();
    document.getElementById('jukebox-modal').classList.toggle('hidden');
  });
  document.getElementById('jb-close').addEventListener('click', () => {
    document.getElementById('jukebox-modal').classList.add('hidden');
  });
  document.getElementById('jb-play-pause').addEventListener('click', () => {
    audio.unlock();
    network.send({ type: 'jukebox_action', action: 'toggle_pause' });
  });
  document.getElementById('jb-skip').addEventListener('click', () => {
    audio.unlock();
    network.send({ type: 'jukebox_action', action: 'skip' });
  });

  // Jukebox Search / Paste URL (YouTube + Spotify + Built-in)
  document.getElementById('jb-search-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    audio.unlock();
    const q = document.getElementById('jb-search-input').value.trim();
    if (!q) return;
    const resEl = document.getElementById('jb-search-results');
    resEl.innerHTML = '<div class="muted">Searching built-in tracks, YouTube & Spotify...</div>';

    try {
      const resp = await fetch(`/api/music/resolve?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      resEl.innerHTML = '';

      if (data.results && data.results.length > 0) {
        for (const t of data.results) {
          const row = document.createElement('div');
          row.className = 'jb-item';
          row.innerHTML = `
            <div><strong>${escapeHtml(t.title)}</strong> <small>[${t.source}] ${escapeHtml(t.artist || '')}</small></div>
            <div class="jb-item-btns">
              <button class="mini-btn" data-act="play">Play Now</button>
              <button class="mini-btn" data-act="queue">+ Queue</button>
            </div>
          `;
          row.querySelector('[data-act="play"]').addEventListener('click', () => {
            network.send({ type: 'jukebox_action', action: 'queue', track: t, playNow: true });
            showToast(`Now playing: ${t.title}`);
          });
          row.querySelector('[data-act="queue"]').addEventListener('click', () => {
            network.send({ type: 'jukebox_action', action: 'queue', track: t, playNow: false });
            showToast(`Queued: ${t.title}`);
          });
          resEl.appendChild(row);
        }
      } else {
        resEl.innerHTML = `
          <div class="muted">
            No direct match found automatically. Paste a YouTube or Spotify track link directly, or open search:
            ${data.youtubeSearchUrl ? `<a href="${data.youtubeSearchUrl}" target="_blank" rel="noopener">Search YouTube ↗</a>` : ''}
            ${data.spotifySearchUrl ? ` • <a href="${data.spotifySearchUrl}" target="_blank" rel="noopener">Search Spotify ↗</a>` : ''}
          </div>
        `;
      }
    } catch {
      resEl.innerHTML = '<div class="muted">Could not reach music search right now — built-in tracks are always ready below!</div>';
    }
  });

  // Volume & Mute
  const volSlider = document.getElementById('hud-volume');
  volSlider.addEventListener('input', () => {
    audio.unlock();
    audio.setVolume(Number(volSlider.value) / 100);
  });
  document.getElementById('btn-mute').addEventListener('click', (e) => {
    audio.unlock();
    audio.setMuted(!audio.muted);
    e.currentTarget.textContent = audio.muted ? '🔇' : '🔊';
  });

  // Chat input + typing broadcast
  const chatInput = document.getElementById('chat-input');
  chatInput.addEventListener('input', () => {
    if (!isTyping && chatInput.value.trim().length > 0) {
      isTyping = true;
      network.send({ type: 'typing', typing: true });
    }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      if (isTyping) {
        isTyping = false;
        network.send({ type: 'typing', typing: false });
      }
    }, 2000);
  });

  document.getElementById('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatOrCommand(chatInput.value);
    chatInput.value = '';
    chatInput.blur();
    isTyping = false;
    network.send({ type: 'typing', typing: false });
  });

  // Emote & Prop buttons
  document.querySelectorAll('[data-bubble-emote]').forEach((btn) => {
    btn.addEventListener('click', () => triggerBubbleEmote(btn.dataset.bubbleEmote));
  });
  document.querySelectorAll('[data-action-emote]').forEach((btn) => {
    btn.addEventListener('click', () => triggerActionEmote(btn.dataset.actionEmote));
  });
  document.querySelectorAll('[data-prop-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const me = state.players.get(state.selfId);
      const val = btn.dataset.propBtn;
      const next = me?.prop === val ? null : val;
      network.send({ type: 'prop', prop: next });
      document.querySelectorAll('[data-prop-btn]').forEach((b) => b.classList.toggle('active', b.dataset.propBtn === next));
    });
  });

  // Toggle chat history drawer
  document.getElementById('btn-toggle-log').addEventListener('click', () => {
    document.getElementById('chat-log-panel').classList.toggle('hidden');
  });

  // Mobile translucent joystick & jump/action buttons (Pointer Events work in DevTools inspect & touchscreens)
  const joyBase = document.getElementById('mobile-joystick');
  const joyKnob = document.getElementById('mobile-joy-knob');
  if (joyBase && joyKnob) {
    let joyPointerId = null;
    const MAX_R = 28;
    const updateJoy = (clientX, clientY) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_R) {
        dx = (dx / dist) * MAX_R;
        dy = (dy / dist) * MAX_R;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      keys.ArrowLeft = dx < -8;
      keys.ArrowRight = dx > 8;
      if (liveFish.active) {
        liveFish.holding = dy < -8;
      }
    };
    const resetJoy = () => {
      joyPointerId = null;
      joyKnob.style.transform = 'translate(0px, 0px)';
      keys.ArrowLeft = false;
      keys.ArrowRight = false;
      if (liveFish.active) liveFish.holding = false;
    };
    joyBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      joyPointerId = e.pointerId;
      try { joyBase.setPointerCapture(e.pointerId); } catch {}
      updateJoy(e.clientX, e.clientY);
    });
    joyBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.preventDefault();
      updateJoy(e.clientX, e.clientY);
    });
    joyBase.addEventListener('pointerup', (e) => {
      if (e.pointerId === joyPointerId) resetJoy();
    });
    joyBase.addEventListener('pointercancel', (e) => {
      if (e.pointerId === joyPointerId) resetJoy();
    });
  }
  const mJump = document.getElementById('mobile-btn-jump');
  if (mJump) {
    mJump.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (liveFish.active) {
        liveFish.holding = true;
      } else {
        keys.ArrowUp = true;
      }
    });
    const releaseJump = () => {
      keys.ArrowUp = false;
      if (liveFish.active) liveFish.holding = false;
    };
    mJump.addEventListener('pointerup', releaseJump);
    mJump.addEventListener('pointercancel', releaseJump);
    mJump.addEventListener('pointerleave', releaseJump);
  }
  const mAct = document.getElementById('mobile-btn-act');
  if (mAct) {
    mAct.addEventListener('pointerdown', (e) => { e.preventDefault(); executeInteract(); });
  }
}

bindEvents();
requestAnimationFrame(gameLoop);

import express from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import {
  getOrCreateProfile,
  updateProfileAppearance,
  incrementProfileStat,
  recordFishCatch,
  peekProfile,
} from './profiles.js';
import { ChessCabinet } from './chess.js';
import { RacerCabinet } from './racer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PORT = Number(process.env.PORT) || 3000;

const BUILTIN_TRACKS = [
  { id: 'sunlit-morning', source: 'builtin', title: 'Sunlit Town Morning', artist: 'Daijobu Sound Team', bpm: 108, durationSec: 180 },
  { id: 'amber-lofi', source: 'builtin', title: 'Amber Café Lo-Fi', artist: 'Daijobu Sound Team', bpm: 84, durationSec: 180 },
  { id: 'starlight-groove', source: 'builtin', title: 'Starlight Arcade Groove', artist: 'Daijobu Sound Team', bpm: 124, durationSec: 180 },
  { id: 'midnight-rooftop', source: 'builtin', title: 'Lanterns at Midnight', artist: 'Daijobu Sound Team', bpm: 92, durationSec: 180 },
];

const globalWorld = { mood: 'morning', rain: false };
const ROOM_THEMES = {
  lake: { name: 'Whispering Lake', defaultTrack: BUILTIN_TRACKS[3], defaultMood: 'morning', spawnX: 1080, spawnY: 368, width: 1320, hasCat: false },
  square: { name: 'Sunlit Square', defaultTrack: BUILTIN_TRACKS[0], defaultMood: 'morning', spawnX: 300, spawnY: 368, width: 1160, hasCat: true },
  village2: { name: 'Village Hall', defaultTrack: BUILTIN_TRACKS[0], defaultMood: 'morning', spawnX: 150, spawnY: 368, width: 1320, hasCat: false },
  cafe: { name: 'Amber Café', defaultTrack: BUILTIN_TRACKS[1], defaultMood: 'night', spawnX: 200, spawnY: 368, width: 1160, hasCat: true },
  arcade: { name: 'Starlight Arcade', defaultTrack: BUILTIN_TRACKS[2], defaultMood: 'night', spawnX: 210, spawnY: 368, width: 1260, hasCat: false },
};

const app = express();
app.use(express.json({ limit: '512kb' }));
app.use(express.static(PUBLIC_DIR));

// Room state store: roomKey = `${instanceId}:${theme}`
const rooms = new Map();

function createRoom(instanceId, theme) {
  const meta = ROOM_THEMES[theme] || ROOM_THEMES.square;
  const key = `${instanceId}:${theme}`;
  const room = {
    key,
    instanceId,
    theme,
    name: meta.name,
    width: meta.width,
    mood: globalWorld.mood,
    rain: globalWorld.rain,
    players: new Map(), // playerId -> player obj
    chatHistory: [],
    jukebox: {
      current: { ...meta.defaultTrack, queuedBy: 'House Jukebox' },
      startedAt: Date.now(),
      paused: false,
      pausedOffsetSec: 0,
      queue: [],
    },
    cat: meta.hasCat
      ? {
          x: Math.round(meta.width * 0.45),
          y: 368,
          vx: 0,
          facing: 1,
          state: 'sit', // sit | walk | nap | happy
          timer: 40,
          name: theme === 'cafe' ? 'Mochi' : 'Mikan',
        }
      : null,
    chess: theme === 'arcade' ? new ChessCabinet() : null,
    racer: theme === 'arcade' ? new RacerCabinet() : null,
  };
  rooms.set(key, room);
  return room;
}

function getOrCreateRoom(instanceId, theme) {
  const safeTheme = ROOM_THEMES[theme] ? theme : 'square';
  const safeInstance = instanceId === 'public'
    ? 'public'
    : 'priv-' + String(instanceId || '').replace(/^priv-/, '').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 12);
  const key = `${safeInstance}:${safeTheme}`;
  return rooms.get(key) || createRoom(safeInstance, safeTheme);
}

// Pre-create public rooms
createRoom('public', 'lake');
createRoom('public', 'square');
createRoom('public', 'village2');
createRoom('public', 'cafe');
createRoom('public', 'arcade');

function broadcast(room, payload, excludeId = null) {
  const msg = JSON.stringify(payload);
  for (const [id, p] of room.players) {
    if (id === excludeId) continue;
    if (p.ws && p.ws.readyState === 1) {
      p.ws.send(msg);
    }
  }
}

function serializePlayer(p) {
  return {
    id: p.id,
    username: p.username,
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    facing: p.facing,
    anim: p.anim,
    sitting: p.sitting,
    seatId: p.seatId,
    typing: p.typing,
    activity: p.activity,
    prop: p.prop,
    voiceEnabled: !!p.voiceEnabled,
    voiceMuted: !!p.voiceMuted,
    speaking: !!p.speaking,
    appearance: p.appearance,
  };
}

function getJukeboxPayload(room) {
  return {
    current: room.jukebox.current,
    startedAt: room.jukebox.startedAt,
    paused: room.jukebox.paused,
    pausedOffsetSec: room.jukebox.pausedOffsetSec,
    queue: room.jukebox.queue,
    serverNow: Date.now(),
  };
}

function getArcadeSummary(room) {
  if (room.theme !== 'arcade') return null;
  return {
    chess: room.chess.getSummary(),
    racer: room.racer.getSummary(),
  };
}

function getPublicRoomCounts() {
  return Object.keys(ROOM_THEMES).map((theme) => {
    const r = rooms.get(`public:${theme}`);
    return {
      theme,
      name: ROOM_THEMES[theme].name,
      players: r ? r.players.size : 0,
    };
  });
}

// REST API
app.get('/api/rooms', (req, res) => {
  res.json({ rooms: getPublicRoomCounts(), builtinTracks: BUILTIN_TRACKS });
});

app.get('/api/profile/:username', (req, res) => {
  const p = peekProfile(req.params.username);
  res.json({ exists: !!p, profile: p });
});

function extractYouTubeId(input) {
  const s = String(input || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').slice(0, 11);
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1]) {
        const id = parts[1].slice(0, 11);
        if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
      }
    }
  } catch {
    // not a URL
  }
  return null;
}

function extractSpotifyTrack(input) {
  const s = String(input || '').trim();
  const m = s.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([a-zA-Z0-9]+)/i);
  if (m) return { id: m[1], url: `https://open.spotify.com/track/${m[1]}` };
  return null;
}

async function fetchJsonWithTimeout(url, timeoutMs = 4000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'DaijobuLobby/1.0' } });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

app.get('/api/music/resolve', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Empty query' });

  // 1. Check direct YouTube URL/ID
  const ytId = extractYouTubeId(q);
  if (ytId) {
    const oembed = await fetchJsonWithTimeout(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${ytId}&format=json`);
    return res.json({
      results: [
        {
          id: ytId,
          source: 'youtube',
          title: oembed?.title || `YouTube Track (${ytId})`,
          artist: oembed?.author_name || 'YouTube',
          thumbnail: oembed?.thumbnail_url || null,
          bpm: 105,
        },
      ],
    });
  }

  // 2. Check direct Spotify Track URL
  const sp = extractSpotifyTrack(q);
  if (sp) {
    const oembed = await fetchJsonWithTimeout(`https://open.spotify.com/oembed?url=${encodeURIComponent(sp.url)}`);
    return res.json({
      results: [
        {
          id: sp.id,
          source: 'spotify',
          url: sp.url,
          title: oembed?.title || `Spotify Track (${sp.id})`,
          artist: 'Spotify Embed',
          thumbnail: oembed?.thumbnail_url || null,
          bpm: 100,
        },
      ],
    });
  }

  // 3. Text search: check built-in tracks first + try public Piped YouTube search
  const lower = q.toLowerCase();
  const builtinMatches = BUILTIN_TRACKS.filter(
    (t) => t.title.toLowerCase().includes(lower) || t.artist.toLowerCase().includes(lower)
  );

  let ytMatches = [];
  const pipedInstances = ['https://pipedapi.kavin.rocks', 'https://api.piped.private.coffee'];
  for (const host of pipedInstances) {
    const data = await fetchJsonWithTimeout(`${host}/search?q=${encodeURIComponent(q)}&filter=music_songs`, 3500);
    if (data && Array.isArray(data.items) && data.items.length > 0) {
      ytMatches = data.items
        .slice(0, 6)
        .map((item) => {
          const id = extractYouTubeId('https://youtube.com' + (item.url || ''));
          if (!id) return null;
          return {
            id,
            source: 'youtube',
            title: item.title || 'YouTube Song',
            artist: item.uploaderName || 'YouTube',
            thumbnail: item.thumbnail || null,
            bpm: 105,
          };
        })
        .filter(Boolean);
      break;
    }
  }

  return res.json({
    results: [...builtinMatches, ...ytMatches],
    youtubeSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
    spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(q)}`,
  });
});

// HTTP + WebSocket server
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

function leaveCurrentRoom(player) {
  const room = player.room;
  if (!room) return;
  room.players.delete(player.id);

  // Clean up arcade seats
  if (room.chess && room.chess.leave(player.id)) {
    broadcast(room, { type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) });
  }
  if (room.racer && room.racer.leave(player.id)) {
    broadcast(room, { type: 'racer_state', state: room.racer.getState(), summary: getArcadeSummary(room) });
  }

  broadcast(room, { type: 'player_left', id: player.id, username: player.username });

  // Clean up empty private rooms
  if (room.instanceId !== 'public' && room.players.size === 0) {
    rooms.delete(room.key);
  }
  player.room = null;
}

const PORTAL_SPAWNS = {
  'square->lake': { x: 1180, facing: -1 },
  'lake->square': { x: 115, facing: 1 },
  'square->village2': { x: 115, facing: 1 },
  'village2->square': { x: 1050, facing: -1 },
  'square->cafe': { x: 145, facing: 1 },
  'cafe->square': { x: 156, facing: 1 },
  'square->arcade': { x: 160, facing: 1 },
  'arcade->square': { x: 835, facing: 1 },
  'arcade->cafe': { x: 1020, facing: -1 },
};

function joinRoom(player, instanceId, theme, spawnInfo = null) {
  leaveCurrentRoom(player);
  const room = getOrCreateRoom(instanceId, theme);
  const meta = ROOM_THEMES[room.theme];
  player.room = room;
  const portalSpawn = spawnInfo?.fromTheme ? PORTAL_SPAWNS[`${spawnInfo.fromTheme}->${room.theme}`] : null;
  if (portalSpawn) {
    player.x = portalSpawn.x;
    player.facing = portalSpawn.facing;
  } else {
    player.x = meta.spawnX + Math.round((Math.random() - 0.5) * 80);
    player.facing = 1;
  }
  player.y = meta.spawnY;
  player.vx = 0;
  player.vy = 0;
  player.anim = 'idle';
  player.sitting = false;
  player.seatId = null;
  player.typing = false;
  player.activity = null;

  room.players.set(player.id, player);

  // Send full room snapshot to joiner
  player.ws.send(
    JSON.stringify({
      type: 'room_joined',
      selfId: player.id,
      profile: {
        username: player.username,
        appearance: player.appearance,
        fishBag: getOrCreateProfile(player.username).fishBag || {},
      },
      room: {
        key: room.key,
        instanceId: room.instanceId,
        theme: room.theme,
        name: room.name,
        mood: globalWorld.mood,
        rain: globalWorld.rain,
        cat: room.cat,
        jukebox: getJukeboxPayload(room),
        chatHistory: room.chatHistory.slice(-30),
        arcadeSummary: getArcadeSummary(room),
        players: Array.from(room.players.values()).map(serializePlayer),
      },
      builtinTracks: BUILTIN_TRACKS,
      publicRooms: getPublicRoomCounts(),
    })
  );

  // Notify others
  broadcast(room, { type: 'player_joined', player: serializePlayer(player) }, player.id);
}

function advanceJukeboxQueue(room) {
  if (room.jukebox.queue.length > 0) {
    room.jukebox.current = room.jukebox.queue.shift();
  } else {
    // Rotate through built-in tracks nicely
    const idx = BUILTIN_TRACKS.findIndex((t) => t.id === room.jukebox.current?.id);
    const next = BUILTIN_TRACKS[(idx + 1 + BUILTIN_TRACKS.length) % BUILTIN_TRACKS.length];
    room.jukebox.current = { ...next, queuedBy: 'House Jukebox' };
  }
  room.jukebox.startedAt = Date.now();
  room.jukebox.paused = false;
  room.jukebox.pausedOffsetSec = 0;
  broadcast(room, { type: 'jukebox_update', jukebox: getJukeboxPayload(room) });
}

wss.on('connection', (ws) => {
  const player = {
    id: crypto.randomBytes(6).toString('hex'),
    ws,
    username: 'Traveler',
    appearance: null,
    room: null,
    x: 260,
    y: 368,
    vx: 0,
    vy: 0,
    facing: 1,
    anim: 'idle',
    sitting: false,
    seatId: null,
    typing: false,
    activity: null,
    prop: null,
    voiceEnabled: false,
    voiceMuted: false,
    speaking: false,
  };

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'hello') {
      const username = String(msg.username || 'Traveler').trim().slice(0, 20) || 'Traveler';
      const profile = getOrCreateProfile(username);
      player.username = profile.username;
      player.appearance = profile.appearance;
      const instanceId = msg.instanceId || 'public';
      const theme = msg.theme || 'square';
      joinRoom(player, instanceId, theme);
      return;
    }

    const room = player.room;
    if (!room) return;

    switch (msg.type) {
      case 'switch_room': {
        const nextTheme = ROOM_THEMES[msg.theme] ? msg.theme : room.theme;
        const nextInstance = msg.instanceId || room.instanceId;
        joinRoom(player, nextInstance, nextTheme, { fromTheme: msg.fromTheme || room.theme });
        break;
      }

      case 'move': {
        if (typeof msg.x === 'number') player.x = Math.max(20, Math.min(room.width - 20, msg.x));
        if (typeof msg.y === 'number') player.y = Math.max(40, Math.min(460, msg.y));
        if (typeof msg.vx === 'number') player.vx = msg.vx;
        if (typeof msg.vy === 'number') player.vy = msg.vy;
        if (msg.facing === 1 || msg.facing === -1) player.facing = msg.facing;
        if (typeof msg.anim === 'string') player.anim = msg.anim.slice(0, 20);
        if (typeof msg.sitting === 'boolean') player.sitting = msg.sitting;
        if (msg.seatId !== undefined) player.seatId = msg.seatId;
        broadcast(
          room,
          {
            type: 'player_move',
            id: player.id,
            x: player.x,
            y: player.y,
            vx: player.vx,
            vy: player.vy,
            facing: player.facing,
            anim: player.anim,
            sitting: player.sitting,
            seatId: player.seatId,
          },
          player.id
        );
        break;
      }

      case 'typing': {
        player.typing = !!msg.typing;
        broadcast(room, { type: 'player_typing', id: player.id, typing: player.typing }, player.id);
        break;
      }

      case 'prop': {
        const allowedProps = [null, 'coffee', 'glowstick', 'umbrella'];
        if (allowedProps.includes(msg.prop)) {
          player.prop = msg.prop;
          broadcast(room, { type: 'player_prop', id: player.id, prop: player.prop });
        }
        break;
      }

      case 'fishing_catch': {
        if (!msg.catch || typeof msg.catch !== 'object') break;
        const updatedBag = recordFishCatch(player.username, msg.catch);
        ws.send(JSON.stringify({ type: 'fish_bag_update', fishBag: updatedBag }));
        const rarity = String(msg.catch.rarity || '');
        if (rarity === 'Rare' || rarity === 'Legendary') {
          broadcast(room, {
            type: 'fishing_announce',
            username: player.username,
            name: String(msg.catch.name || '').slice(0, 40),
            rarity,
            weight: Number(msg.catch.weight) || 1,
          });
        }
        break;
      }

      case 'fishing_state': {
        broadcast(
          room,
          {
            type: 'player_fishing',
            id: player.id,
            fishing: msg.fishing || null,
          },
          player.id
        );
        break;
      }

      case 'voice_state': {
        player.voiceEnabled = !!msg.voiceEnabled;
        player.voiceMuted = !!msg.voiceMuted;
        player.speaking = !!msg.speaking && player.voiceEnabled && !player.voiceMuted;
        broadcast(room, {
          type: 'player_voice',
          id: player.id,
          voiceEnabled: player.voiceEnabled,
          voiceMuted: player.voiceMuted,
          speaking: player.speaking,
        });
        break;
      }

      case 'voice_signal': {
        const target = room.players.get(msg.to);
        if (target && target.ws && target.ws.readyState === 1) {
          target.ws.send(JSON.stringify({
            type: 'voice_signal',
            from: player.id,
            signal: msg.signal,
          }));
        }
        break;
      }

      case 'chat': {
        const text = String(msg.text || '').trim().slice(0, 220);
        if (!text) break;
        player.typing = false;
        const entry = {
          id: crypto.randomBytes(4).toString('hex'),
          playerId: player.id,
          username: player.username,
          text,
          ts: Date.now(),
        };
        room.chatHistory.push(entry);
        if (room.chatHistory.length > 60) room.chatHistory.shift();
        broadcast(room, { type: 'chat', entry });
        break;
      }

      case 'emote': {
        const emote = String(msg.emote || '').slice(0, 24);
        const kind = msg.kind === 'action' ? 'action' : 'bubble';
        if (kind === 'action') {
          player.anim = emote;
          if (emote === 'sit') player.sitting = true;
          else if (emote !== 'idle') player.sitting = false;
        }
        broadcast(room, { type: 'player_emote', id: player.id, emote, kind });
        break;
      }

      case 'update_appearance': {
        const updated = updateProfileAppearance(player.username, msg.appearance);
        player.appearance = updated.appearance;
        broadcast(room, {
          type: 'player_appearance',
          id: player.id,
          appearance: player.appearance,
        });
        break;
      }

      case 'room_mood': {
        if (['morning', 'sunset', 'night'].includes(msg.mood)) globalWorld.mood = msg.mood;
        if (typeof msg.rain === 'boolean') globalWorld.rain = msg.rain;
        for (const r of rooms.values()) {
          r.mood = globalWorld.mood;
          r.rain = globalWorld.rain;
          broadcast(r, { type: 'room_mood', mood: globalWorld.mood, rain: globalWorld.rain, by: player.username });
        }
        break;
      }

      case 'pet_cat': {
        if (!room.cat) break;
        room.cat.state = 'happy';
        room.cat.vx = 0;
        room.cat.timer = 45;
        incrementProfileStat(player.username, 'petsGiven');
        broadcast(room, {
          type: 'cat_petted',
          by: player.username,
          playerId: player.id,
          cat: room.cat,
        });
        break;
      }

      case 'jukebox_action': {
        const act = msg.action;
        if (act === 'queue' && msg.track) {
          const t = msg.track;
          const cleanTrack = {
            id: String(t.id || '').slice(0, 64),
            source: ['builtin', 'youtube', 'spotify'].includes(t.source) ? t.source : 'builtin',
            title: String(t.title || 'Unknown Track').slice(0, 90),
            artist: String(t.artist || '').slice(0, 60),
            url: t.url ? String(t.url).slice(0, 200) : undefined,
            bpm: Number(t.bpm) || 100,
            queuedBy: player.username,
          };
          if (msg.playNow) {
            room.jukebox.current = cleanTrack;
            room.jukebox.startedAt = Date.now();
            room.jukebox.paused = false;
            room.jukebox.pausedOffsetSec = 0;
          } else {
            if (room.jukebox.queue.length < 25) {
              room.jukebox.queue.push(cleanTrack);
            }
          }
          broadcast(room, { type: 'jukebox_update', jukebox: getJukeboxPayload(room) });
        } else if (act === 'toggle_pause') {
          if (room.jukebox.paused) {
            room.jukebox.paused = false;
            room.jukebox.startedAt = Date.now() - Math.round(room.jukebox.pausedOffsetSec * 1000);
          } else {
            room.jukebox.paused = true;
            room.jukebox.pausedOffsetSec = Math.max(0, (Date.now() - room.jukebox.startedAt) / 1000);
          }
          broadcast(room, { type: 'jukebox_update', jukebox: getJukeboxPayload(room) });
        } else if (act === 'skip') {
          advanceJukeboxQueue(room);
        } else if (act === 'remove_queue' && Number.isInteger(msg.index)) {
          if (msg.index >= 0 && msg.index < room.jukebox.queue.length) {
            room.jukebox.queue.splice(msg.index, 1);
            broadcast(room, { type: 'jukebox_update', jukebox: getJukeboxPayload(room) });
          }
        }
        break;
      }

      // ---- ARCADE: CHESS ----
      case 'chess_action': {
        if (!room.chess) break;
        const a = msg.action;
        if (a === 'open') {
          player.activity = 'chess';
          broadcast(room, { type: 'player_activity', id: player.id, activity: 'chess' });
          ws.send(JSON.stringify({ type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) }));
        } else if (a === 'join') {
          player.activity = 'chess';
          room.chess.joinSeat(player, msg.side);
          broadcast(room, { type: 'player_activity', id: player.id, activity: 'chess' });
          broadcast(room, { type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) });
        } else if (a === 'spectate') {
          player.activity = 'chess';
          room.chess.spectate(player);
          broadcast(room, { type: 'player_activity', id: player.id, activity: 'chess' });
          broadcast(room, { type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) });
        } else if (a === 'move') {
          const res = room.chess.makeMove(player.id, msg.fr, msg.fc, msg.tr, msg.tc);
          if (res.ok) {
            if (res.winnerUsername) incrementProfileStat(res.winnerUsername, 'chessWins');
            broadcast(room, { type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) });
          }
        } else if (a === 'resign') {
          const winName = room.chess.resign(player.id);
          if (winName) incrementProfileStat(winName, 'chessWins');
          broadcast(room, { type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) });
        } else if (a === 'rematch') {
          room.chess.rematch(player.id);
          broadcast(room, { type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) });
        } else if (a === 'close') {
          player.activity = null;
          room.chess.leave(player.id);
          broadcast(room, { type: 'player_activity', id: player.id, activity: null });
          broadcast(room, { type: 'chess_state', state: room.chess.getState(), summary: getArcadeSummary(room) });
        }
        break;
      }

      // ---- ARCADE: CRASH TURBO RACER ----
      case 'racer_action': {
        if (!room.racer) break;
        const a = msg.action;
        if (a === 'open') {
          player.activity = 'racer';
          room.racer.join(player);
          broadcast(room, { type: 'player_activity', id: player.id, activity: 'racer' });
          broadcast(room, { type: 'racer_state', state: room.racer.getState(), summary: getArcadeSummary(room) });
        } else if (a === 'start') {
          room.racer.startRace();
          broadcast(room, { type: 'racer_state', state: room.racer.getState(), summary: getArcadeSummary(room) });
        } else if (a === 'update') {
          const res = room.racer.updateRacerState(player.id, msg.data || {});
          if (res) {
            if (res.justWon) {
              incrementProfileStat(player.username, 'raceWins');
              broadcast(room, { type: 'racer_state', state: room.racer.getState(), summary: getArcadeSummary(room) });
            } else {
              broadcast(room, { type: 'racer_tick', id: player.id, racer: res.racer }, player.id);
            }
          }
        } else if (a === 'event') {
          // Relay rockets, mines, ram impacts, explosions to fellow racers
          broadcast(room, { type: 'racer_event', fromId: player.id, event: msg.event }, player.id);
        } else if (a === 'bot_win' && msg.botName) {
          if (room.racer.reportBotWin(String(msg.botName).slice(0, 24))) {
            broadcast(room, { type: 'racer_state', state: room.racer.getState(), summary: getArcadeSummary(room) });
          }
        } else if (a === 'close') {
          player.activity = null;
          room.racer.leave(player.id);
          broadcast(room, { type: 'player_activity', id: player.id, activity: null });
          broadcast(room, { type: 'racer_state', state: room.racer.getState(), summary: getArcadeSummary(room) });
        }
        break;
      }
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(player);
  });
});

// Gentle world simulation tick (roaming cozy cats)
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.cat || room.players.size === 0) continue;
    const cat = room.cat;
    cat.timer--;
    if (cat.timer <= 0) {
      const r = Math.random();
      if (r < 0.45) {
        cat.state = 'walk';
        cat.facing = Math.random() < 0.5 ? -1 : 1;
        cat.vx = cat.facing * 28;
        cat.timer = 20 + Math.floor(Math.random() * 35);
      } else if (r < 0.8) {
        cat.state = 'sit';
        cat.vx = 0;
        cat.timer = 30 + Math.floor(Math.random() * 40);
      } else {
        cat.state = 'nap';
        cat.vx = 0;
        cat.timer = 45 + Math.floor(Math.random() * 50);
      }
    }
    if (cat.state === 'walk') {
      cat.x += cat.vx * 0.15;
      if (cat.x < 120) { cat.x = 120; cat.facing = 1; cat.vx = 28; }
      if (cat.x > room.width - 120) { cat.x = room.width - 120; cat.facing = -1; cat.vx = -28; }
    }
    broadcast(room, { type: 'cat_update', cat });
  }
}, 150);

server.listen(PORT, () => {
  console.log(`Daijobu Lobby server running on http://localhost:${PORT}`);
});

// Lightweight WebSocket client for Daijobu Lobby

export class NetworkClient {
  constructor(onMessage, onStatus) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.ws = null;
    this.connected = false;
    this.helloPayload = null;
    this.reconnectTimer = null;
  }

  connect(helloPayload) {
    this.helloPayload = helloPayload;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try { this.ws.close(); } catch {}
    }

    const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
    const customWs = new URLSearchParams(location.search).get('ws') || window.DAIJOBU_WS_URL || (isLocal ? null : 'wss://daijobu-production.up.railway.app');
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = customWs || `${proto}//${location.host}`;
    this.offlineMode = false;
    let openedOnce = false;
    this.onStatus?.('connecting');
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      openedOnce = true;
      this.connected = true;
      this.onStatus?.('connected');
      if (this.helloPayload) {
        this.send({ type: 'hello', ...this.helloPayload });
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        this.onMessage?.(msg);
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.connected = false;
      const isStaticHost = !['localhost', '127.0.0.1'].includes(location.hostname);
      if (!openedOnce && isStaticHost && !customWs) {
        this.startOfflineDemo();
        return;
      }
      this.onStatus?.('disconnected');
      if (this.helloPayload) {
        this.reconnectTimer = setTimeout(() => {
          this.connect(this.helloPayload);
        }, 2000);
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  startOfflineDemo() {
    this.offlineMode = true;
    this.connected = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.onStatus?.('connected');
    const username = this.helloPayload?.username || 'Traveler';
    const saved = (() => {
      try { return JSON.parse(localStorage.getItem(`daijobu_demo_${username}`) || 'null'); } catch { return null; }
    })();
    this._demoState = {
      selfId: 'solo-1',
      username,
      theme: this.helloPayload?.theme || 'square',
      mood: 'morning',
      rain: false,
      appearance: saved?.appearance || {},
      fishBag: saved?.fishBag || {},
      jukebox: { current: null, queue: [], paused: false, startedAt: Date.now(), serverNow: Date.now() },
    };
    this._emitDemoRoomJoined();
  }

  _emitDemoRoomJoined(spawnX = 440, facing = 1) {
    const s = this._demoState;
    const names = {
      square: 'Sunlit Square', lake: 'Whispering Lake', village2: 'Village Hall',
      cafe: 'Amber Café', arcade: 'Starlight Arcade',
    };
    this.onMessage?.({
      type: 'room_joined',
      selfId: s.selfId,
      profile: { username: s.username, appearance: s.appearance, fishBag: s.fishBag },
      room: {
        key: `public:${s.theme}`,
        instanceId: 'public',
        theme: s.theme,
        name: names[s.theme] || 'Sunlit Square',
        mood: s.mood,
        rain: s.rain,
        cat: s.theme === 'square' ? { name: 'Mikan', x: 350, y: 368 } : null,
        jukebox: { ...s.jukebox, serverNow: Date.now() },
        chatHistory: [{ id: 'sys', username: 'System', text: 'Solo Demo Mode (static host). Host server/index.js for multiplayer!', ts: Date.now() }],
        arcadeSummary: {},
        players: [{
          id: s.selfId, username: s.username, x: spawnX, y: 368, vx: 0, vy: 0,
          facing, anim: 'idle', sitting: false, appearance: s.appearance,
        }],
      },
      builtinTracks: [
        { id: 'sunlit-morning', title: 'Sunlit Morning', artist: 'Daijobu Synth', source: 'builtin', bpm: 96 },
        { id: 'cozy-cafe', title: 'Cozy Café Lo-Fi', artist: 'Daijobu Synth', source: 'builtin', bpm: 84 },
        { id: 'starlight-arcade', title: 'Starlight Arcade', artist: 'Daijobu Synth', source: 'builtin', bpm: 120 },
      ],
      publicRooms: [],
    });
  }

  send(obj) {
    if (this.offlineMode && this._demoState) {
      const s = this._demoState;
      if (obj.type === 'switch_room') {
        const spawns = {
          'square->lake': [1180, -1], 'lake->square': [115, 1],
          'square->village2': [115, 1], 'village2->square': [1050, -1],
          'square->cafe': [145, 1], 'cafe->square': [156, 1],
          'square->arcade': [160, 1], 'arcade->square': [835, 1],
          'arcade->cafe': [1020, -1],
        };
        const [sx, sf] = spawns[`${obj.fromTheme || s.theme}->${obj.theme}`] || [440, 1];
        s.theme = obj.theme || s.theme;
        this._emitDemoRoomJoined(sx, sf);
      } else if (obj.type === 'room_mood') {
        if (obj.mood) s.mood = obj.mood;
        if (typeof obj.rain === 'boolean') s.rain = obj.rain;
        this.onMessage?.({ type: 'room_mood', mood: s.mood, rain: s.rain, by: s.username });
      } else if (obj.type === 'fishing_catch' && obj.catch) {
        const id = obj.catch.id;
        const prev = s.fishBag[id] || { count: 0, bestKg: 0, name: obj.catch.name, rarity: obj.catch.rarity };
        s.fishBag[id] = { ...prev, count: prev.count + 1, bestKg: Math.max(prev.bestKg, Number(obj.catch.weight) || 0) };
        try { localStorage.setItem(`daijobu_demo_${s.username}`, JSON.stringify({ appearance: s.appearance, fishBag: s.fishBag })); } catch {}
        this.onMessage?.({ type: 'fish_bag_update', fishBag: s.fishBag });
      } else if (obj.type === 'save_appearance' && obj.appearance) {
        s.appearance = obj.appearance;
        try { localStorage.setItem(`daijobu_demo_${s.username}`, JSON.stringify({ appearance: s.appearance, fishBag: s.fishBag })); } catch {}
      } else if (obj.type === 'chat' && obj.text) {
        this.onMessage?.({ type: 'chat', id: s.selfId, username: s.username, text: obj.text, ts: Date.now() });
      }
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }
}

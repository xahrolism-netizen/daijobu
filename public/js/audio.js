// Cozy GBA/Lo-Fi Web Audio Synth Jukebox + YouTube Sync + RPG SFX + Rain Ambience

// Note frequencies (MIDI -> Hz)
function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// 4 built-in 16-step / 32-step musical patterns
const TRACK_PATTERNS = {
  'sunlit-morning': {
    bpm: 108,
    leadWave: 'triangle',
    bassWave: 'sine',
    melody: [72, 76, 79, 84, 83, 79, 76, 74, 72, 74, 76, 79, 76, 0, 74, 0, 72, 76, 79, 86, 84, 83, 79, 76, 74, 76, 79, 74, 72, 0, 0, 0],
    bass: [48, 0, 48, 0, 55, 0, 55, 0, 57, 0, 57, 0, 53, 0, 55, 0, 48, 0, 48, 0, 52, 0, 52, 0, 53, 0, 55, 0, 48, 0, 55, 0],
    chords: [[60, 64, 67], [59, 62, 67], [57, 60, 64], [53, 57, 60]],
  },
  'amber-lofi': {
    bpm: 84,
    leadWave: 'sine',
    bassWave: 'triangle',
    melody: [69, 0, 72, 76, 0, 74, 72, 0, 67, 0, 71, 74, 0, 72, 69, 0, 65, 0, 69, 72, 0, 71, 69, 0, 67, 0, 0, 71, 69, 0, 0, 0],
    bass: [45, 0, 0, 45, 43, 0, 0, 43, 41, 0, 0, 41, 43, 0, 40, 0, 45, 0, 0, 45, 43, 0, 0, 43, 41, 0, 43, 0, 45, 0, 0, 0],
    chords: [[57, 60, 64, 67], [55, 59, 62, 65], [53, 57, 60, 64], [52, 55, 59, 62]],
  },
  'starlight-groove': {
    bpm: 124,
    leadWave: 'square',
    bassWave: 'sawtooth',
    melody: [74, 77, 81, 77, 84, 81, 79, 77, 74, 77, 81, 86, 84, 0, 81, 0, 72, 76, 79, 76, 83, 79, 77, 76, 74, 77, 79, 81, 74, 0, 0, 0],
    bass: [38, 38, 50, 38, 41, 41, 53, 41, 43, 43, 55, 43, 45, 45, 57, 45, 36, 36, 48, 36, 41, 41, 53, 41, 43, 43, 55, 43, 38, 0, 45, 0],
    chords: [[62, 65, 69], [65, 69, 72], [67, 71, 74], [69, 72, 76]],
  },
  'midnight-rooftop': {
    bpm: 92,
    leadWave: 'sine',
    bassWave: 'sine',
    melody: [76, 0, 79, 0, 83, 0, 79, 76, 74, 0, 78, 0, 81, 0, 78, 0, 72, 0, 76, 0, 79, 0, 76, 72, 71, 0, 74, 0, 76, 0, 0, 0],
    bass: [40, 0, 0, 0, 47, 0, 0, 0, 45, 0, 0, 0, 42, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 47, 0, 0, 0, 40, 0, 0, 0],
    chords: [[52, 55, 59], [50, 54, 57], [48, 52, 55], [47, 50, 54]],
  },
};

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.rainGain = null;
    this.rainSource = null;

    this.volume = 0.45;
    this.muted = false;
    this.sfxEnabled = true;
    this.rainEnabled = false;
    this.ducked = false;

    this.jukeboxState = null;
    this.clockOffsetMs = 0;
    this.lastStepIndex = -1;
    this.beatPulse = 0;

    // YouTube IFrame Player
    this.ytPlayer = null;
    this.ytReady = false;
    this.ytApiLoading = false;
    this.activeYtId = null;

    // Start scheduler tick
    setInterval(() => this.tickSynth(), 45);
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.rainGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.rainGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.setupRainNoise();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setupRainNoise() {
    if (!this.ctx || this.rainSource) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.6;

    src.connect(filter);
    filter.connect(this.rainGain);
    src.start();
    this.rainSource = src;
    this.rainGain.gain.value = this.rainEnabled ? 0.14 : 0;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyVolumes();
  }

  setMuted(m) {
    this.muted = !!m;
    this.applyVolumes();
  }

  setRain(enabled) {
    this.rainEnabled = !!enabled;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(this.rainEnabled ? 0.14 : 0, this.ctx.currentTime, 0.25);
    }
  }

  setDucking(active) {
    const next = !!active;
    if (next === this.ducked) return;
    this.ducked = next;
    this.applyVolumes();
  }

  applyVolumes() {
    const effective = this.muted ? 0 : this.volume;
    const duckFactor = this.ducked ? 0.5 : 1.0;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.05);
      this.musicGain.gain.setTargetAtTime(0.42 * duckFactor, this.ctx.currentTime, 0.14);
      this.sfxGain.gain.value = this.sfxEnabled ? 0.55 : 0;
    }
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setVolume(Math.round(effective * duckFactor * 100));
        if (this.muted) this.ytPlayer.mute();
        else this.ytPlayer.unMute();
      } catch {}
    }
  }

  updateJukebox(state) {
    const prev = this.jukeboxState;
    const onlyQueueChanged = Boolean(
      prev &&
      state &&
      prev.current?.id === state.current?.id &&
      prev.paused === state.paused &&
      prev.startedAt === state.startedAt
    );
    this.jukeboxState = state;
    if (state.serverNow) {
      this.clockOffsetMs = Date.now() - state.serverNow;
    }
    if (!onlyQueueChanged) {
      this.syncExternalPlayers();
    }
  }

  getPlaybackOffsetSec() {
    if (!this.jukeboxState) return 0;
    if (this.jukeboxState.paused) return this.jukeboxState.pausedOffsetSec || 0;
    const serverTimeEst = Date.now() - this.clockOffsetMs;
    return Math.max(0, (serverTimeEst - this.jukeboxState.startedAt) / 1000);
  }

  getBeatPulse() {
    this.beatPulse *= 0.9;
    return this.beatPulse;
  }

  tickSynth() {
    const jb = this.jukeboxState;
    if (!jb || jb.paused || !jb.current) return;

    // Gentle beat pulse even for external tracks
    const bpm = jb.current.bpm || 100;
    const offsetSec = this.getPlaybackOffsetSec();
    const stepDur = 60 / bpm / 2; // eighth-note steps
    const stepIdx = Math.floor(offsetSec / stepDur);

    if (stepIdx === this.lastStepIndex) return;
    this.lastStepIndex = stepIdx;
    if (stepIdx % 2 === 0) this.beatPulse = 1.0;

    if (jb.current.source !== 'builtin') return;
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;

    const pat = TRACK_PATTERNS[jb.current.id] || TRACK_PATTERNS['sunlit-morning'];
    const i = stepIdx % pat.melody.length;
    const now = this.ctx.currentTime;

    const melNote = pat.melody[i];
    if (melNote > 0) {
      this.playTone(midiToHz(melNote), stepDur * 0.85, pat.leadWave, 0.14, now);
    }

    const bassNote = pat.bass[i];
    if (bassNote > 0) {
      this.playTone(midiToHz(bassNote), stepDur * 0.9, pat.bassWave, 0.16, now);
    }

    // Soft warm chord pad every 8 steps
    if (i % 8 === 0 && pat.chords) {
      const chord = pat.chords[Math.floor(i / 8) % pat.chords.length];
      for (const n of chord) {
        this.playTone(midiToHz(n), stepDur * 6.5, 'sine', 0.045, now);
      }
    }

    // Subtle soft click percussion on backbeats
    if (i % 4 === 2) {
      this.playSoftTick(now, 0.03);
    }
  }

  playTone(freq, dur, type, vol, startTime) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  playSoftTick(startTime, vol) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(900, startTime);
    osc.frequency.exponentialRampToValueAtTime(220, startTime + 0.03);
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.035);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + 0.04);
  }

  // ---- COZY RPG SFX ----
  playSfx(kind) {
    if (!this.sfxEnabled || this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const beep = (f1, f2, dur, type = 'triangle', vol = 0.16, delay = 0) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now + delay);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(f2, now + delay + dur);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(vol, now + delay + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    if (kind === 'chat') {
      beep(520, 680, 0.07, 'triangle', 0.11);
    } else if (kind === 'emote') {
      beep(660, 880, 0.08, 'sine', 0.14, 0);
      beep(880, 1100, 0.09, 'sine', 0.12, 0.07);
    } else if (kind === 'jump') {
      beep(240, 440, 0.1, 'triangle', 0.1);
    } else if (kind === 'cat') {
      beep(620, 740, 0.1, 'sine', 0.14, 0);
      beep(740, 920, 0.12, 'sine', 0.14, 0.09);
    } else if (kind === 'chess') {
      beep(320, 180, 0.06, 'square', 0.1);
    } else if (kind === 'boost') {
      beep(220, 640, 0.22, 'sawtooth', 0.14);
    } else if (kind === 'boom') {
      beep(160, 42, 0.26, 'sawtooth', 0.2);
    } else if (kind === 'bite') {
      beep(880, 1175, 0.08, 'square', 0.14, 0);
      beep(1175, 1397, 0.12, 'triangle', 0.16, 0.07);
    } else if (kind === 'catch_fanfare') {
      // Classic cozy JRPG 4-note catch jingle (C5 - E5 - G5 - C6)
      beep(523.25, 523.25, 0.09, 'triangle', 0.16, 0);
      beep(659.25, 659.25, 0.09, 'triangle', 0.16, 0.08);
      beep(783.99, 783.99, 0.09, 'triangle', 0.16, 0.16);
      beep(1046.5, 1046.5, 0.28, 'triangle', 0.2, 0.24);
    } else if (kind === 'catch_rare') {
      // Sparkling 6-note Rare/Legendary fanfare!
      beep(523.25, 523.25, 0.08, 'triangle', 0.16, 0);
      beep(659.25, 659.25, 0.08, 'triangle', 0.16, 0.07);
      beep(783.99, 783.99, 0.08, 'triangle', 0.16, 0.14);
      beep(987.77, 987.77, 0.08, 'triangle', 0.17, 0.21);
      beep(1046.5, 1046.5, 0.1, 'triangle', 0.18, 0.28);
      beep(1318.5, 1318.5, 0.34, 'sine', 0.22, 0.36);
    }
  }

  // ---- YOUTUBE & SPOTIFY EXTERNAL SYNC ----
  ensureYouTubeApi(onReady) {
    if (window.YT && window.YT.Player) {
      onReady();
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      onReady();
    };
    if (!this.ytApiLoading) {
      this.ytApiLoading = true;
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  }

  syncExternalPlayers() {
    const jb = this.jukeboxState;
    const ytWrap = document.getElementById('yt-player-wrap');
    const spWrap = document.getElementById('spotify-embed-wrap');
    if (!jb || !jb.current) return;

    if (jb.current.source === 'youtube') {
      if (spWrap) spWrap.innerHTML = '';
      if (ytWrap) ytWrap.classList.remove('hidden');
      const vid = jb.current.id;
      const offset = this.getPlaybackOffsetSec();
      this.ensureYouTubeApi(() => {
        if (!this.ytPlayer) {
          this.ytPlayer = new window.YT.Player('yt-player-host', {
            height: '140',
            width: '100%',
            videoId: vid,
            playerVars: { autoplay: jb.paused ? 0 : 1, start: Math.floor(offset), controls: 1, rel: 0 },
            events: {
              onReady: () => {
                this.ytReady = true;
                this.activeYtId = vid;
                this.applyVolumes();
                if (!jb.paused) this.ytPlayer.playVideo();
              },
            },
          });
        } else if (this.ytReady) {
          if (this.activeYtId !== vid) {
            this.activeYtId = vid;
            this.ytPlayer.loadVideoById({ videoId: vid, startSeconds: Math.floor(offset) });
          } else {
            const cur = this.ytPlayer.getCurrentTime?.() || 0;
            if (Math.abs(cur - offset) > 2.5) {
              this.ytPlayer.seekTo(offset, true);
            }
          }
          if (jb.paused) this.ytPlayer.pauseVideo();
          else this.ytPlayer.playVideo();
        }
      });
    } else if (jb.current.source === 'spotify') {
      if (this.ytPlayer && this.ytReady) {
        try { this.ytPlayer.pauseVideo(); } catch {}
      }
      if (ytWrap) ytWrap.classList.add('hidden');
      if (spWrap) {
        const trackId = jb.current.id;
        if (spWrap.dataset.trackId !== trackId) {
          spWrap.dataset.trackId = trackId;
          spWrap.innerHTML = `
            <iframe style="border-radius:6px" src="https://open.spotify.com/embed/track/${encodeURIComponent(trackId)}?utm_source=generator&theme=0"
              width="100%" height="80" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>
            <div class="spotify-note">Spotify embeds play locally per user (free accounts get 30s previews). For full synced playback, search the song on YouTube above!</div>
          `;
        }
      }
    } else {
      // Built-in synth track
      if (this.ytPlayer && this.ytReady) {
        try { this.ytPlayer.pauseVideo(); } catch {}
      }
      if (ytWrap) ytWrap.classList.add('hidden');
      if (spWrap) {
        spWrap.dataset.trackId = '';
        spWrap.innerHTML = '';
      }
    }
  }
}

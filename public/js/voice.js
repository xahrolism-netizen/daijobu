// WebRTC Peer-to-Peer Room Voice Chat + High-Quality Opus Tuning + Speaking Detection

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

function tuneOpusSdp(sdp) {
  if (!sdp) return sdp;
  const lines = sdp.split('\r\n');
  let opusPt = null;
  for (const line of lines) {
    const m = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (m) {
      opusPt = m[1];
      break;
    }
  }
  if (!opusPt) return sdp;

  const params = 'maxaveragebitrate=96000;useinbandfec=1;usedtx=0;stereo=0;sprop-stereo=0';
  let foundFmtp = false;
  const out = lines.map((line) => {
    if (line.startsWith(`a=fmtp:${opusPt} `)) {
      foundFmtp = true;
      const base = line.replace(/;?(maxaveragebitrate|useinbandfec|usedtx|stereo|sprop-stereo)=\d+/g, '');
      return `${base};${params}`;
    }
    return line;
  });

  if (!foundFmtp) {
    const rtpmapIdx = out.findIndex((l) => l.startsWith(`a=rtpmap:${opusPt} `));
    if (rtpmapIdx >= 0) {
      out.splice(rtpmapIdx + 1, 0, `a=fmtp:${opusPt} ${params}`);
    }
  }
  return out.join('\r\n');
}

export class VoiceManager {
  constructor(network, onStateChange) {
    this.network = network;
    this.onStateChange = onStateChange;
    this.selfId = null;

    this.enabled = false;
    this.muted = false;
    this.deafened = false;
    this.speaking = false;

    // Quality & device preferences
    this.deviceId = localStorage.getItem('daijobu_mic_id') || '';
    this.hifiMode = localStorage.getItem('daijobu_voice_hifi') === '1';
    this.autoDuck = localStorage.getItem('daijobu_voice_duck') !== '0';
    this.voiceVolume = Number(localStorage.getItem('daijobu_voice_vol') ?? 1.0);

    this.localStream = null;
    this.peers = new Map(); // peerId -> { pc, audioEl }

    this.analyserCtx = null;
    this.analyser = null;
    this.vadTimer = null;
  }

  setSelfId(id) {
    this.selfId = id;
  }

  getAudioConstraints() {
    const c = {
      sampleRate: 48000,
      channelCount: 1,
      echoCancellation: !this.hifiMode,
      noiseSuppression: !this.hifiMode,
      autoGainControl: !this.hifiMode,
    };
    if (this.deviceId) {
      c.deviceId = { exact: this.deviceId };
    }
    return c;
  }

  async listMicrophones() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'audioinput');
  }

  async setMicrophone(deviceId) {
    this.deviceId = deviceId || '';
    localStorage.setItem('daijobu_mic_id', this.deviceId);
    if (this.enabled) {
      await this.reacquireMic();
    }
  }

  async setHifiMode(enabled) {
    this.hifiMode = !!enabled;
    localStorage.setItem('daijobu_voice_hifi', this.hifiMode ? '1' : '0');
    if (this.enabled) {
      await this.reacquireMic();
    }
  }

  setAutoDuck(enabled) {
    this.autoDuck = !!enabled;
    localStorage.setItem('daijobu_voice_duck', this.autoDuck ? '1' : '0');
    this.onStateChange?.();
  }

  setVoiceVolume(vol) {
    this.voiceVolume = Math.max(0, Math.min(1, Number(vol)));
    localStorage.setItem('daijobu_voice_vol', String(this.voiceVolume));
    for (const entry of this.peers.values()) {
      if (entry.audioEl) entry.audioEl.volume = this.voiceVolume;
    }
  }

  async reacquireMic() {
    if (!navigator.mediaDevices?.getUserMedia) return;
    let nextStream;
    try {
      nextStream = await navigator.mediaDevices.getUserMedia({ audio: this.getAudioConstraints(), video: false });
    } catch {
      // Fallback without exact deviceId if previously selected mic was unplugged
      this.deviceId = '';
      localStorage.setItem('daijobu_mic_id', '');
      nextStream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 48000, channelCount: 1, echoCancellation: !this.hifiMode, noiseSuppression: !this.hifiMode, autoGainControl: !this.hifiMode },
        video: false,
      });
    }

    const nextTrack = nextStream.getAudioTracks()[0];
    if (nextTrack) nextTrack.enabled = !this.muted;

    // Hot-swap audio track on all active peer connections without dropping calls
    for (const entry of this.peers.values()) {
      const sender = entry.pc.getSenders().find((s) => s.track && s.track.kind === 'audio');
      if (sender && nextTrack) {
        sender.replaceTrack(nextTrack).catch(() => {});
      }
    }

    if (this.localStream) {
      for (const t of this.localStream.getTracks()) t.stop();
    }
    this.localStream = nextStream;
    this.startSpeakingDetector(nextStream);
  }

  async joinVoice() {
    if (this.enabled) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone requires HTTPS or localhost');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: this.getAudioConstraints(), video: false });
    } catch {
      this.deviceId = '';
      localStorage.setItem('daijobu_mic_id', '');
      stream = await navigator.mediaDevices.getUserMedia({ audio: this.getAudioConstraints(), video: false });
    }
    this.localStream = stream;
    this.enabled = true;
    this.muted = false;
    this.speaking = false;

    this.startSpeakingDetector(stream);
    this.broadcastState();
    this.onStateChange?.();
    return true;
  }

  leaveVoice() {
    if (!this.enabled && !this.localStream) return;
    this.enabled = false;
    this.muted = false;
    this.speaking = false;

    this.stopSpeakingDetector();
    if (this.localStream) {
      for (const t of this.localStream.getTracks()) t.stop();
      this.localStream = null;
    }
    for (const peerId of Array.from(this.peers.keys())) {
      this.closePeer(peerId);
    }
    this.broadcastState();
    this.onStateChange?.();
  }

  toggleMute() {
    if (!this.enabled || !this.localStream) return;
    this.muted = !this.muted;
    for (const t of this.localStream.getAudioTracks()) {
      t.enabled = !this.muted;
    }
    if (this.muted) this.speaking = false;
    this.broadcastState();
    this.onStateChange?.();
  }

  toggleDeafen() {
    this.deafened = !this.deafened;
    for (const entry of this.peers.values()) {
      if (entry.audioEl) entry.audioEl.muted = this.deafened;
    }
    this.onStateChange?.();
  }

  broadcastState() {
    this.network.send({
      type: 'voice_state',
      voiceEnabled: this.enabled,
      voiceMuted: this.muted,
      speaking: this.speaking,
    });
  }

  stopSpeakingDetector() {
    if (this.vadTimer) {
      clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    if (this.analyserCtx) {
      try { this.analyserCtx.close(); } catch {}
      this.analyserCtx = null;
      this.analyser = null;
    }
  }

  startSpeakingDetector(stream) {
    this.stopSpeakingDetector();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.analyserCtx = new AC();
      const src = this.analyserCtx.createMediaStreamSource(stream);
      this.analyser = this.analyserCtx.createAnalyser();
      this.analyser.fftSize = 256;
      src.connect(this.analyser);

      const data = new Uint8Array(this.analyser.frequencyBinCount);
      let holdFrames = 0;

      this.vadTimer = setInterval(() => {
        if (!this.enabled || this.muted || !this.analyser) {
          if (this.speaking) {
            this.speaking = false;
            this.broadcastState();
            this.onStateChange?.();
          }
          return;
        }
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const active = avg > 14;

        if (active) holdFrames = 4;
        else if (holdFrames > 0) holdFrames--;

        const nextSpeaking = holdFrames > 0;
        if (nextSpeaking !== this.speaking) {
          this.speaking = nextSpeaking;
          this.broadcastState();
          this.onStateChange?.();
        }
      }, 100);
    } catch {
      // ignore if audio analyser unavailable
    }
  }

  resetPeersForRoom(playersMap) {
    for (const peerId of Array.from(this.peers.keys())) {
      this.closePeer(peerId);
    }
    if (!this.enabled) return;
    this.broadcastState();
    for (const [id, p] of playersMap) {
      if (id !== this.selfId && p.voiceEnabled) {
        this.syncPeer(id, true);
      }
    }
  }

  syncPeer(peerId, peerVoiceEnabled) {
    if (!this.enabled || !this.selfId || peerId === this.selfId) return;
    if (!peerVoiceEnabled) {
      this.closePeer(peerId);
      return;
    }
    if (this.peers.has(peerId)) return;

    const shouldOffer = this.selfId < peerId;
    this.createPeer(peerId, shouldOffer);
  }

  createPeer(peerId, initiator) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.muted = this.deafened;
    audioEl.volume = this.voiceVolume;

    const entry = { pc, audioEl };
    this.peers.set(peerId, entry);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        audioEl.srcObject = ev.streams[0];
        audioEl.play().catch(() => {});
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.network.send({
          type: 'voice_signal',
          to: peerId,
          signal: { kind: 'ice', candidate: ev.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (['failed', 'closed'].includes(pc.connectionState)) {
        this.closePeer(peerId);
      }
    };

    if (initiator) {
      pc.createOffer()
        .then((offer) => {
          const tuned = { type: offer.type, sdp: tuneOpusSdp(offer.sdp) };
          return pc.setLocalDescription(tuned).then(() => tuned);
        })
        .then((tuned) => {
          this.network.send({
            type: 'voice_signal',
            to: peerId,
            signal: { kind: 'offer', sdp: tuned },
          });
        })
        .catch(() => {});
    }

    return entry;
  }

  async handleSignal(fromId, signal) {
    if (!this.enabled || !signal) return;
    let entry = this.peers.get(fromId);
    if (!entry && signal.kind === 'offer') {
      entry = this.createPeer(fromId, false);
    }
    if (!entry) return;
    const { pc } = entry;

    try {
      if (signal.kind === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const answer = await pc.createAnswer();
        const tuned = { type: answer.type, sdp: tuneOpusSdp(answer.sdp) };
        await pc.setLocalDescription(tuned);
        this.network.send({
          type: 'voice_signal',
          to: fromId,
          signal: { kind: 'answer', sdp: tuned },
        });
      } else if (signal.kind === 'answer') {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      } else if (signal.kind === 'ice' && signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch {
      // ignore transient negotiation errors
    }
  }

  closePeer(peerId) {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    try { entry.pc.close(); } catch {}
    if (entry.audioEl) {
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    }
    this.peers.delete(peerId);
  }
}

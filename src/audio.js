// Bread & Iron • The Danube Crisis, 1887 — Hybrid Web Audio Engine
// Studio ElevenLabs foley & adaptive Danube music beds with zero-latency procedural fallbacks.
// Safe to import and call in Node, offline, or before user gesture.

const STORAGE_KEY = 'bread-and-iron.muted';
const MUSIC_STORAGE_KEY = 'bread-and-iron.musicMuted';
const MASTER_VOLUME = 0.78;
const MUSIC_MAX_GAIN = 0.19;
const MUSIC_DUCK_FACTOR = 0.56; // ~-5 dB duck during artillery impact
const MUSIC_DUCK_ATTACK = 0.015;
const MUSIC_DUCK_HOLD = 0.42;
const MUSIC_DUCK_RECOVERY_TC = 0.22;
const COALESCE_MS = 75;
// W8-A2 procedural 1887 Danube valley ambient bed (whisper-quiet; routed through the music/ambience bus).
// autumn: warm river-current hush · frost: cool narrow-band valley breeze · freeze: hushed frozen-Danube wind.
const AMBIENCE_LEVELS = {
  autumn: { river: 0.03, breeze: 0, wind: 0 },
  frost: { river: 0.012, breeze: 0.032, wind: 0 },
  freeze: { river: 0.006, breeze: 0.006, wind: 0.04 },
};
const AMBIENCE_XFADE_TC = 0.9; // ~3 s smooth season crossfade
const AMBIENCE_DUCK_FACTOR = 0.6;
const ICE_GROAN_MIN_MS = 7000;
const ICE_GROAN_MAX_MS = 13000;
const HUNGER_COALESCE_MS = 300;
const EPS = 0.0001;

const SFX_URLS = {
  whistle: './sfx/whistle.mp3',
  chug: './sfx/chug.mp3',
  artillery: './sfx/artillery.mp3',
  anvil: './sfx/anvil.mp3',
  bakery_bell: './sfx/bakery_bell.mp3',
  telegraph: './sfx/telegraph.mp3',
  rifle_volley: './sfx/rifle_volley.mp3',
  capture_horn: './sfx/capture_horn.mp3',
  rail_snap: './sfx/rail_snap.mp3',
  // shell_whistle.mp3 omitted after 3 QA takes failed blind audit; procedural fallback retained.
};

const MUSIC_URLS = {
  autumn: './music/theme-autumn.mp3',
  winter: './music/theme-winter.mp3',
};

const QUEUE_TELEGRAPH_RATES = {
  bread: 0.94,
  works: 0.96,
  ford: 0.99,
  trade: 1.02,
  bridge: 1.04,
  spur: 1.05,
  loop: 1.06,
};

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return n < lo ? lo : n > hi ? hi : n;
}

function getAudioContextCtor() {
  const g = typeof globalThis !== 'undefined' ? globalThis : null;
  if (!g) return null;
  return g.AudioContext || g.webkitAudioContext || null;
}

function getFetchFn() {
  const g = typeof globalThis !== 'undefined' ? globalThis : null;
  if (!g || typeof g.fetch !== 'function') return null;
  return g.fetch.bind(g);
}

function readStoredFlag(key) {
  try {
    const ls = typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
    if (!ls || typeof ls.getItem !== 'function') return false;
    return ls.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function writeStoredFlag(key, value) {
  try {
    const ls = typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
    if (!ls || typeof ls.setItem !== 'function') return;
    ls.setItem(key, value ? 'true' : 'false');
  } catch {
    // Ignore storage errors (private mode, sandboxed iframe, Node).
  }
}

function decodeAudioBuffer(ctx, arrayBuffer) {
  return new Promise((resolve, reject) => {
    try {
      const maybePromise = ctx.decodeAudioData(
        arrayBuffer,
        (decoded) => resolve(decoded),
        (err) => reject(err)
      );
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve, reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

function buildNoiseBuffer(ctx, durationSec, pink) {
  const rate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(rate * durationSec));
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);

  if (!pink) {
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // Paul Kellet refined pink-noise filter — warm, organic hiss for steam, wind, wood, and cannon tails.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
    b6 = white * 0.115926;
    data[i] = sample < -1 ? -1 : sample > 1 ? 1 : sample;
  }
  return buffer;
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let compressor = null;
  let whiteNoise = null;
  let pinkNoise = null;
  let musicBus = null;
  let ambienceBus = null;
  let ambienceLayers = null; // { river, breeze, wind } → { sources, gain, nodes }
  let ambienceActive = true;
  let ambienceSeason = 'autumn';
  let iceGroanTimer = null;
  let lastGroanBase = 0;
  const activeGroans = new Set();
  const musicBuffers = new Map();
  const musicGains = new Map();
  const musicSources = new Map();
  const sfxBuffers = new Map();
  const assetPromises = new Map();
  const lastTriggerMs = new Map();
  let sfxLoadStarted = false;
  let muted = readStoredFlag(STORAGE_KEY);
  let musicMuted = readStoredFlag(MUSIC_STORAGE_KEY);
  let seasonLevel = 0;

  function applyMasterGain(immediate = false) {
    if (!ctx || !master) return;
    const target = muted ? 0 : MASTER_VOLUME;
    const now = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(now);
      if (immediate) {
        master.gain.setValueAtTime(target, now);
      } else {
        master.gain.setTargetAtTime(target, now, 0.025);
      }
    } catch {
      master.gain.value = target;
    }
  }

  function shouldCoalesce(key, windowMs = COALESCE_MS) {
    const nowMs = ctx && Number.isFinite(ctx.currentTime) ? ctx.currentTime * 1000 : Date.now();
    const prev = lastTriggerMs.get(key);
    if (prev !== undefined && nowMs - prev >= 0 && nowMs - prev < windowMs) {
      return true;
    }
    lastTriggerMs.set(key, nowMs);
    return false;
  }

  function duckMusic() {
    if (!ctx || !musicBus || musicMuted || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const base = MUSIC_MAX_GAIN;
    const ducked = base * MUSIC_DUCK_FACTOR;
    const param = musicBus.gain;
    try {
      const current = clamp(param.value, 0, base);
      param.cancelScheduledValues(now);
      param.setValueAtTime(current, now);
      param.linearRampToValueAtTime(ducked, now + MUSIC_DUCK_ATTACK);
      param.setValueAtTime(ducked, now + MUSIC_DUCK_HOLD);
      param.setTargetAtTime(base, now + MUSIC_DUCK_HOLD, MUSIC_DUCK_RECOVERY_TC);
    } catch {
      param.value = base;
    }
    // Ambient Danube bed ducks alongside the music so the impact lands cleanly.
    if (ambienceBus && !muted) {
      const ap = ambienceBus.gain;
      try {
        const cur = clamp(ap.value, 0, 1);
        ap.cancelScheduledValues(now);
        ap.setValueAtTime(cur, now);
        ap.linearRampToValueAtTime(AMBIENCE_DUCK_FACTOR, now + MUSIC_DUCK_ATTACK);
        ap.setValueAtTime(AMBIENCE_DUCK_FACTOR, now + MUSIC_DUCK_HOLD);
        ap.setTargetAtTime(1, now + MUSIC_DUCK_HOLD, MUSIC_DUCK_RECOVERY_TC);
      } catch {
        ap.value = 1;
      }
    }
  }

  function applyMusicBusGain(immediate = false) {
    if (!ctx || !musicBus) return;
    const target = musicMuted ? 0 : MUSIC_MAX_GAIN;
    const now = ctx.currentTime;
    try {
      musicBus.gain.cancelScheduledValues(now);
      if (immediate) {
        musicBus.gain.setValueAtTime(target, now);
      } else {
        musicBus.gain.setTargetAtTime(target, now, 0.18);
      }
    } catch {
      musicBus.gain.value = target;
    }
  }

  function computeSeasonWeights(t) {
    const clamped = clamp(t, 0, 1);
    const angle = clamped * Math.PI * 0.5;
    const autumn = clamped >= 1 ? 0 : Math.cos(angle);
    const winter = clamped <= 0 ? 0 : Math.sin(angle);
    return { autumn, winter };
  }

  function applyMusicSeasonGains(immediate = false) {
    if (!ctx) return;
    const weights = computeSeasonWeights(seasonLevel);
    const now = ctx.currentTime;
    for (const key of ['autumn', 'winter']) {
      const gainNode = musicGains.get(key);
      if (!gainNode) continue;
      const target = weights[key];
      try {
        gainNode.gain.cancelScheduledValues(now);
        if (immediate) {
          gainNode.gain.setValueAtTime(target, now);
        } else {
          gainNode.gain.setTargetAtTime(target, now, 0.45);
        }
      } catch {
        gainNode.gain.value = target;
      }
    }
  }

  function loadAudioAsset(url, cacheKey, targetMap) {
    if (!ctx || ctx.state === 'closed' || typeof ctx.decodeAudioData !== 'function') {
      return Promise.resolve(null);
    }
    if (targetMap.has(cacheKey)) {
      return Promise.resolve(targetMap.get(cacheKey));
    }
    if (assetPromises.has(url)) {
      return assetPromises.get(url);
    }
    const fetchFn = getFetchFn();
    if (!fetchFn) {
      return Promise.resolve(null);
    }

    const promise = (async () => {
      try {
        const res = await fetchFn(url);
        if (!res || !res.ok || typeof res.arrayBuffer !== 'function') {
          targetMap.set(cacheKey, null);
          return null;
        }
        const raw = await res.arrayBuffer();
        if (!ctx || ctx.state === 'closed') return null;
        const copy = raw && typeof raw.slice === 'function' ? raw.slice(0) : raw;
        const decoded = await decodeAudioBuffer(ctx, copy);
        if (decoded) {
          targetMap.set(cacheKey, decoded);
          return decoded;
        }
        targetMap.set(cacheKey, null);
        return null;
      } catch {
        targetMap.set(cacheKey, null);
        return null;
      }
    })();

    assetPromises.set(url, promise);
    return promise;
  }

  function loadSfxAssets() {
    if (sfxLoadStarted || !ctx) return;
    sfxLoadStarted = true;
    for (const [key, url] of Object.entries(SFX_URLS)) {
      const p = loadAudioAsset(url, key, sfxBuffers);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  function ensureMusicTrackStarted(key) {
    if (!ctx || !musicBus || ctx.state === 'closed' || musicSources.has(key)) return;
    const buf = musicBuffers.get(key);
    if (!buf) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const gain = ctx.createGain();
      const weights = computeSeasonWeights(seasonLevel);
      gain.gain.value = weights[key];

      src.connect(gain);
      gain.connect(musicBus);
      src.start();

      musicSources.set(key, src);
      musicGains.set(key, gain);
      applyMusicSeasonGains(true);
    } catch {
      // Music is strictly optional; never disrupt core SFX.
    }
  }

  function ensureMusic() {
    if (!ctx || !musicBus || musicMuted || ctx.state === 'closed') return;
    for (const [key, url] of Object.entries(MUSIC_URLS)) {
      if (musicSources.has(key)) continue;
      if (musicBuffers.get(key)) {
        ensureMusicTrackStarted(key);
        continue;
      }
      const p = loadAudioAsset(url, key, musicBuffers);
      if (p && typeof p.then === 'function') {
        p.then((decoded) => {
          if (decoded && !musicMuted && ctx && ctx.state !== 'closed') {
            ensureMusicTrackStarted(key);
          }
        }).catch(() => {});
      }
    }
  }

  function seasonIdFrom(t, id) {
    if (id === 'autumn' || id === 'frost' || id === 'freeze') return id;
    if (t === 'autumn' || t === 'frost' || t === 'freeze') return t;
    const lvl = clamp(t, 0, 1);
    return lvl >= 0.9 ? 'freeze' : lvl >= 0.3 ? 'frost' : 'autumn';
  }

  function ambienceAudible() {
    return Boolean(ctx && ambienceBus && ctx.state !== 'closed' && !muted && !musicMuted && ambienceActive);
  }

  /** Glide an AudioParam from its CURRENT value (no jump-back when re-targeted mid-fade). */
  function glideParam(param, target, tc, immediate = false) {
    const now = ctx.currentTime;
    try {
      const current = Number.isFinite(param.value) ? param.value : target;
      param.cancelScheduledValues(now);
      if (immediate) {
        param.setValueAtTime(target, now);
      } else {
        param.setValueAtTime(current, now);
        param.setTargetAtTime(target, now, tc);
      }
    } catch {
      param.value = target;
    }
  }

  function applyAmbienceBusGain(immediate = false) {
    if (!ctx || !ambienceBus) return;
    // Master mute AND Music mute both silence the bed (it lives on the music/ambience side of the mix).
    const target = muted || musicMuted ? 0 : 1;
    if (!immediate && ambienceBus.__target === target) return; // idempotent: never cancel a live duck
    ambienceBus.__target = target;
    glideParam(ambienceBus.gain, target, 0.12, immediate);
  }

  function ambienceTargets() {
    const lv = AMBIENCE_LEVELS[ambienceSeason] || AMBIENCE_LEVELS.autumn;
    return ambienceActive ? lv : { river: 0, breeze: 0, wind: 0 };
  }

  function applyAmbienceLevels(immediate = false) {
    if (!ctx || !ambienceLayers) return;
    const targets = ambienceTargets();
    for (const key of ['river', 'breeze', 'wind']) {
      const layer = ambienceLayers[key];
      if (!layer) continue;
      const target = targets[key] || 0;
      if (!immediate && layer.target === target) continue; // idempotent: never restart a live crossfade
      layer.target = target;
      glideParam(layer.gain.gain, target, ambienceActive ? AMBIENCE_XFADE_TC : 0.25, immediate);
    }
  }

  /** One looping noise layer: noise → filter (optional slow sweep) → breathing gain (slow LFO) → level gain → bus. */
  function makeAmbienceLayer({ filterType, freq, Q, breathHz, breathDepth, sweepHz = 0, sweepDepth = 0, phase = 0 }) {
    const src = ctx.createBufferSource();
    src.buffer = pinkNoise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = Q;
    const breath = ctx.createGain();
    breath.gain.value = 1;
    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = breathHz;
    const breathLfoGain = ctx.createGain();
    breathLfoGain.gain.value = breathDepth;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    breathLfo.connect(breathLfoGain);
    breathLfoGain.connect(breath.gain);
    src.connect(filter);
    filter.connect(breath);
    breath.connect(gain);
    gain.connect(ambienceBus);
    const sources = [src, breathLfo];
    const nodes = [src, filter, breath, breathLfo, breathLfoGain, gain];
    if (sweepHz > 0 && sweepDepth > 0) {
      const sweep = ctx.createOscillator();
      sweep.type = 'sine';
      sweep.frequency.value = sweepHz;
      const sweepGain = ctx.createGain();
      sweepGain.gain.value = sweepDepth;
      sweep.connect(sweepGain);
      sweepGain.connect(filter.frequency);
      sources.push(sweep);
      nodes.push(sweep, sweepGain);
    }
    const bufDur = Number.isFinite(pinkNoise?.duration) ? pinkNoise.duration : 3;
    src.start(0, clamp(phase, 0, Math.max(0, bufDur - 0.01)));
    for (const o of sources) if (o !== src) o.start();
    return { sources, gain, nodes, target: 0 };
  }

  function ensureAmbience() {
    if (!ctx || !ambienceBus || ambienceLayers || !pinkNoise || ctx.state === 'closed') return;
    try {
      ambienceLayers = {
        // Low hearth-like rumble beneath the river, still faintly audible through the ice.
        river: makeAmbienceLayer({ filterType: 'lowpass', freq: 255, Q: 0.7, breathHz: 0.12, breathDepth: 0.24, sweepHz: 0.07, sweepDepth: 45, phase: 0 }),
        // Cooler narrow-band valley breeze (First Frost).
        breeze: makeAmbienceLayer({ filterType: 'bandpass', freq: 545, Q: 3.4, breathHz: 0.13, breathDepth: 0.32, sweepHz: 0.09, sweepDepth: 110, phase: 1.1 }),
        // Hushed, haunting frozen-Danube wind (Deep Freeze).
        wind: makeAmbienceLayer({ filterType: 'bandpass', freq: 270, Q: 2.2, breathHz: 0.11, breathDepth: 0.45, sweepHz: 0.07, sweepDepth: 95, phase: 2.1 }),
      };
      // Born silent, then breathe in smoothly to the current season's level.
      applyAmbienceLevels(false);
    } catch {
      // Ambience is strictly optional; never disrupt core SFX.
      teardownAmbienceLayers();
    }
  }

  function teardownAmbienceLayers() {
    if (!ambienceLayers) return;
    for (const layer of Object.values(ambienceLayers)) {
      if (!layer) continue;
      for (const s of layer.sources) {
        try {
          s.stop();
        } catch {
          // Already stopped.
        }
      }
      for (const n of layer.nodes) {
        try {
          n.disconnect();
        } catch {
          // Already disconnected.
        }
      }
    }
    ambienceLayers = null;
  }

  function clearIceGroanTimer() {
    if (iceGroanTimer !== null) {
      clearTimeout(iceGroanTimer);
      iceGroanTimer = null;
    }
  }

  /** Cancel the next ice groan and silence any groan still ringing (mute / season change / title / new match / dispose). */
  function silenceIceGroans() {
    clearIceGroanTimer();
    if (!activeGroans.size) return;
    const now = ctx && Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
    for (const g of activeGroans) {
      try {
        g.voice.gain.cancelScheduledValues(now);
        g.voice.gain.setTargetAtTime(0, now, 0.015);
      } catch {
        g.voice.gain.value = 0;
      }
      for (const s of g.sources) {
        try {
          s.stop(now + 0.08);
        } catch {
          // Already stopped.
        }
      }
    }
    activeGroans.clear();
  }

  function scheduleIceGroan() {
    if (iceGroanTimer !== null || ambienceSeason !== 'freeze' || !ambienceAudible()) return;
    const delay = ICE_GROAN_MIN_MS + Math.random() * (ICE_GROAN_MAX_MS - ICE_GROAN_MIN_MS);
    iceGroanTimer = setTimeout(() => {
      iceGroanTimer = null;
      playIceGroan();
      scheduleIceGroan();
    }, delay);
  }

  /** Sparse, distant river-ice groan: soft sub creak + lowpassed body + faint ice hiss. Never repeats exactly. */
  function playIceGroan() {
    if (ambienceSeason !== 'freeze' || !ambienceAudible()) return false;
    try {
      const c = ctx;
      const now = c.currentTime + 0.02;
      let base = 40 + Math.random() * 24;
      if (Math.abs(base - lastGroanBase) < 5) base = base + (base < 52 ? 9 : -9);
      lastGroanBase = base;
      const dur = 1.3 + Math.random() * 1.1;
      const bend = Math.random() < 0.7 ? 0.72 + Math.random() * 0.1 : 1.12 + Math.random() * 0.08;
      const level = 0.6 + Math.random() * 0.4;

      const voice = c.createGain();
      voice.gain.value = 1;
      voice.connect(ambienceBus);

      const sub = c.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(base, now);
      sub.frequency.exponentialRampToValueAtTime(Math.max(20, base * bend), now + dur);
      const subEnv = c.createGain();
      subEnv.gain.setValueAtTime(EPS, now);
      subEnv.gain.linearRampToValueAtTime(0.075 * level, now + 0.28);
      subEnv.gain.exponentialRampToValueAtTime(EPS, now + dur);
      sub.connect(subEnv);
      subEnv.connect(voice);

      const body = c.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(base * 2.9, now);
      body.frequency.exponentialRampToValueAtTime(Math.max(30, base * 2.9 * (bend < 1 ? 0.86 : 1.06)), now + dur * 0.8);
      const bodyLp = c.createBiquadFilter();
      bodyLp.type = 'lowpass';
      bodyLp.frequency.value = 240;
      bodyLp.Q.value = 1.4;
      const bodyEnv = c.createGain();
      bodyEnv.gain.setValueAtTime(EPS, now);
      bodyEnv.gain.linearRampToValueAtTime(0.03 * level, now + 0.18);
      bodyEnv.gain.exponentialRampToValueAtTime(EPS, now + dur * 0.8);
      body.connect(bodyLp);
      bodyLp.connect(bodyEnv);
      bodyEnv.connect(voice);

      const sources = [sub, body];
      const nodes = [voice, sub, subEnv, body, bodyLp, bodyEnv];
      if (pinkNoise) {
        const hiss = c.createBufferSource();
        hiss.buffer = pinkNoise;
        const hissBp = c.createBiquadFilter();
        hissBp.type = 'bandpass';
        hissBp.frequency.setValueAtTime(720, now);
        hissBp.frequency.exponentialRampToValueAtTime(380, now + dur * 0.6);
        hissBp.Q.value = 2.2;
        const hissEnv = c.createGain();
        hissEnv.gain.setValueAtTime(EPS, now);
        hissEnv.gain.linearRampToValueAtTime(0.012 * level, now + 0.1);
        hissEnv.gain.exponentialRampToValueAtTime(EPS, now + dur * 0.6);
        hiss.connect(hissBp);
        hissBp.connect(hissEnv);
        hissEnv.connect(voice);
        hiss.start(now, Math.random() * 1.5, dur * 0.6 + 0.05);
        sources.push(hiss);
        nodes.push(hiss, hissBp, hissEnv);
      }

      const record = { voice, sources };
      activeGroans.add(record);
      sub.onended = () => {
        activeGroans.delete(record);
        for (const n of nodes) {
          try {
            n.disconnect();
          } catch {
            // Already disconnected.
          }
        }
      };
      sub.start(now);
      body.start(now);
      sub.stop(now + dur + 0.05);
      body.stop(now + dur + 0.05);
      return true;
    } catch {
      return false;
    }
  }

  /** Re-evaluate the ambient bed after any mute / season / activity change. */
  function refreshAmbience(immediate = false) {
    applyAmbienceBusGain(immediate);
    applyAmbienceLevels(immediate);
    if (ambienceSeason === 'freeze' && ambienceAudible()) scheduleIceGroan();
    else silenceIceGroans();
  }

  function unlock() {
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return false;

    try {
      if (!ctx) {
        ctx = new AudioCtx();
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 20;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.16;

        master = ctx.createGain();
        master.gain.value = muted ? 0 : MASTER_VOLUME;

        musicBus = ctx.createGain();
        musicBus.gain.value = musicMuted ? 0 : MUSIC_MAX_GAIN;

        ambienceBus = ctx.createGain();
        ambienceBus.gain.value = muted || musicMuted ? 0 : 1;

        musicBus.connect(master);
        ambienceBus.connect(master);
        master.connect(compressor);
        compressor.connect(ctx.destination);

        whiteNoise = buildNoiseBuffer(ctx, 1.5, false);
        pinkNoise = buildNoiseBuffer(ctx, 3.0, true);
      }
      ensureAmbience();

      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }

      applyMasterGain(false);
      applyMusicBusGain(false);
      refreshAmbience(false);
      loadSfxAssets();
      if (!musicMuted) ensureMusic();
      return true;
    } catch {
      return false;
    }
  }

  function ready() {
    if (muted || !ctx || !master || ctx.state === 'closed') return null;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      const res = ctx.resume();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    }
    return ctx;
  }

  function autoDisconnect(node, cleanupNodes) {
    node.onended = () => {
      for (const n of cleanupNodes) {
        try {
          n.disconnect();
        } catch {
          // Already disconnected.
        }
      }
    };
  }

  function tone({
    freq = 440,
    endFreq = null,
    type = 'triangle',
    start = 0,
    attack = 0.006,
    dur = 0.12,
    gain = 0.18,
    detune = 0,
    filterType = null,
    filterFreq = 2400,
    filterQ = 1,
    dest = null,
  }) {
    const c = ctx;
    const t0 = c.currentTime + start;
    const tPeak = t0 + Math.max(0.002, attack);
    const tEnd = t0 + Math.max(0.012, dur);

    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), tEnd);
    }
    if (detune) osc.detune.setValueAtTime(detune, t0);

    const env = c.createGain();
    env.gain.setValueAtTime(EPS, t0);
    env.gain.linearRampToValueAtTime(Math.max(EPS, gain), tPeak);
    env.gain.exponentialRampToValueAtTime(EPS, tEnd);

    const chain = [osc, env];
    if (filterType) {
      const f = c.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(Math.max(40, filterFreq), t0);
      f.Q.value = filterQ;
      osc.connect(f);
      f.connect(env);
      chain.push(f);
    } else {
      osc.connect(env);
    }

    env.connect(dest || master);
    autoDisconnect(osc, chain);
    osc.start(t0);
    osc.stop(tEnd + 0.02);
    return { osc, env };
  }

  function noiseBurst({
    pink = true,
    start = 0,
    attack = 0.003,
    dur = 0.08,
    gain = 0.12,
    filterType = 'bandpass',
    freq = 1200,
    endFreq = null,
    Q = 1.5,
    offset = null,
    dest = null,
  }) {
    const c = ctx;
    const buf = pink ? pinkNoise : whiteNoise;
    if (!buf) return;

    const t0 = c.currentTime + start;
    const tPeak = t0 + Math.max(0.001, attack);
    const tEnd = t0 + Math.max(0.01, dur);

    const src = c.createBufferSource();
    src.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), tEnd);
    }
    filter.Q.value = Q;

    const env = c.createGain();
    env.gain.setValueAtTime(EPS, t0);
    env.gain.linearRampToValueAtTime(Math.max(EPS, gain), tPeak);
    env.gain.exponentialRampToValueAtTime(EPS, tEnd);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest || master);
    autoDisconnect(src, [src, filter, env]);

    const maxOff = Math.max(0, buf.duration - dur - 0.05);
    const startOffset = offset === null ? Math.random() * maxOff : clamp(offset, 0, maxOff);
    src.start(t0, startOffset, dur + 0.03);
  }

  function playSample(
    key,
    {
      gain = 0.45,
      rate = 1,
      loop = false,
      offset = 0,
      duration = null,
      fadeIn = 0.004,
      fadeOut = 0.04,
    } = {}
  ) {
    const c = ctx;
    const buf = sfxBuffers.get(key);
    if (!c || !master || !buf) return false;
    try {
      const now = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = Boolean(loop);
      if (rate !== 1 && src.playbackRate) {
        if (typeof src.playbackRate.setValueAtTime === 'function') {
          src.playbackRate.setValueAtTime(rate, now);
        } else {
          src.playbackRate.value = rate;
        }
      }

      const env = c.createGain();
      const peak = Math.max(EPS, gain);
      const cleanup = [src, env];

      if (duration !== null) {
        const total = Math.max(0.05, duration);
        const fi = Math.min(Math.max(0.002, fadeIn), total * 0.25);
        const fo = Math.min(Math.max(0.01, fadeOut), total * 0.6);
        const fadeStart = Math.max(now + fi, now + total - fo);
        env.gain.setValueAtTime(EPS, now);
        env.gain.linearRampToValueAtTime(peak, now + fi);
        env.gain.setValueAtTime(peak, fadeStart);
        env.gain.linearRampToValueAtTime(EPS, now + total);
        src.connect(env);
        env.connect(master);
        autoDisconnect(src, cleanup);
        src.start(now, offset);
        src.stop(now + total + 0.03);
      } else {
        env.gain.setValueAtTime(peak, now);
        src.connect(env);
        env.connect(master);
        autoDisconnect(src, cleanup);
        src.start(now, offset);
      }
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(next) {
    muted = Boolean(next);
    writeStoredFlag(STORAGE_KEY, muted);
    applyMasterGain(false);
    refreshAmbience(false);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function setMusicMuted(next) {
    musicMuted = Boolean(next);
    writeStoredFlag(MUSIC_STORAGE_KEY, musicMuted);
    applyMusicBusGain(false);
    refreshAmbience(false);
    if (!musicMuted && ctx && ctx.state !== 'closed') {
      ensureMusic();
    }
    return musicMuted;
  }

  function isMusicMuted() {
    return musicMuted;
  }

  // A short, damped strike on the casting. Keep the body audible on small speakers.
  function ironKnock(start, gain, freq = 165) {
    tone({ freq, endFreq: freq * 0.63, type: 'triangle', start, attack: 0.002, dur: 0.115, gain, filterType: 'lowpass', filterFreq: 490 });
    tone({ freq: freq * 2.73, type: 'sine', start: start + 0.003, attack: 0.002, dur: 0.082, gain: gain * 0.24 });
  }

  // Paired axles on jointed track. The second pair lands sooner as the engine gathers speed.
  function playRailRumble(intensity = 0.5) {
    if (!ready() || shouldCoalesce('railRumble', 320)) return;
    const pull = clamp(intensity, 0, 1);
    const period = 0.29 - 0.11 * pull;
    const pitch = 74 + 30 * pull;
    const body = 0.055 + 0.055 * pull;
    noiseBurst({ filterType: 'lowpass', freq: 290 + 180 * pull, Q: 0.75, dur: 2 * period + 0.08, attack: 0.04, gain: body });
    for (const start of [0, period]) {
      tone({ freq: pitch, endFreq: pitch * 0.63, start, dur: 0.2, gain: body, filterType: 'lowpass', filterFreq: 280 });
      ironKnock(start + period * 0.34, body * 0.52, pitch * 1.74);
      tone({ freq: pitch * 4.7, type: 'sine', start, dur: 0.15, gain: body * 0.14 });
    }
  }

  function playBrakeScreech() {
    if (!ready() || shouldCoalesce('brakeScreech', 430)) return;
    noiseBurst({ pink: false, freq: 1780, endFreq: 610, Q: 1.1, attack: 0.035, dur: 0.41, gain: 0.15 });
    tone({ freq: 612, endFreq: 372, attack: 0.046, dur: 0.38, gain: 0.043, filterType: 'lowpass', filterFreq: 1200 });
    tone({ freq: 1232, endFreq: 760, type: 'sine', attack: 0.028, dur: 0.26, gain: 0.016 });
  }

  function playBuildHammer(kind) {
    if (!ready() || shouldCoalesce('buildHammer', 225)) return;
    const stone = kind === 'fortify';
    const pitch = stone ? 116 : kind === 'works' ? 173 : kind === 'spur' ? 199 : 186;
    for (const start of [0, stone ? 0.205 : 0.158]) {
      const force = start ? 0.74 : 1;
      ironKnock(start, force * (stone ? 0.16 : 0.116), pitch);
      noiseBurst({ start, dur: stone ? 0.16 : 0.078, freq: stone ? 510 : 1470, endFreq: 320, Q: 0.85, gain: 0.14 * force });
      tone({ start, type: 'sine', freq: pitch * 4.36, dur: stone ? 0.11 : 0.23, attack: 0.002, gain: force * (stone ? 0.026 : 0.044) });
    }
  }

  function playMarchCadence() {
    if (!ready() || shouldCoalesce('marchCadence', 255)) return;
    for (const start of [0, 0.135]) {
      const force = start ? 0.73 : 1;
      noiseBurst({ start, filterType: 'lowpass', freq: 880, endFreq: 280, Q: 0.66, dur: 0.113, gain: 0.116 * force });
      tone({ start, type: 'sine', freq: 126, endFreq: 70, dur: 0.094, gain: 0.056 * force });
    }
  }

  function playFlagPlant() {
    if (!ready() || shouldCoalesce('flagPlant', 295)) return;
    ironKnock(0, 0.15, 130);
    noiseBurst({ freq: 480, endFreq: 130, Q: 0.7, dur: 0.15, gain: 0.17 });
    noiseBurst({ pink: false, start: 0.053, freq: 2150, endFreq: 780, Q: 1, dur: 0.105, gain: 0.13 });
    for (const freq of [146.83, 220]) {
      tone({ freq, start: 0.04, attack: 0.042, dur: 0.41, gain: 0.034, filterType: 'lowpass', filterFreq: 660 });
    }
  }

  function playClick() {
    if (!ready()) return;
    ironKnock(0, 0.1, 210);
    if (playSample('telegraph', { gain: 0.27, rate: 0.84 + (Math.random() - 0.5) * 0.06 })) return;
    noiseBurst({ pink: false, dur: 0.024, attack: 0.001, gain: 0.1, freq: 1480, endFreq: 850, Q: 1.8 });
  }

  function playLever(startOffset = 0) {
    if (!ready()) return;
    // Switch handle strikes the stop, then a smaller spring catches.
    ironKnock(startOffset, 0.22, 142);
    noiseBurst({ pink: true, start: startOffset, dur: 0.055, attack: 0.001, gain: 0.19, freq: 940, endFreq: 410, Q: 1.7 });
    tone({ freq: 840, endFreq: 785, type: 'sine', start: startOffset + 0.052, attack: 0.002, dur: 0.06, gain: 0.052 });
    noiseBurst({ pink: false, start: startOffset + 0.052, dur: 0.028, attack: 0.001, gain: 0.085, freq: 1620, endFreq: 920, Q: 1.5 });
  }

  function playBreech(startOffset = 0) {
    if (!ready()) return;
    // Breech block sliding into place, followed by a heavy lock and a muted steel ring.
    noiseBurst({ pink: false, start: startOffset, dur: 0.07, attack: 0.004, gain: 0.11, freq: 1860, endFreq: 780, Q: 1.8 });
    ironKnock(startOffset + 0.038, 0.26, 188);
    tone({ freq: 910, endFreq: 893, type: 'sine', start: startOffset + 0.04, attack: 0.002, dur: 0.18, gain: 0.059 });
    tone({ freq: 1460, type: 'sine', start: startOffset + 0.04, attack: 0.002, dur: 0.094, gain: 0.023 });
    noiseBurst({ pink: true, start: startOffset + 0.038, dur: 0.052, attack: 0.002, gain: 0.18, filterType: 'lowpass', freq: 860, Q: 0.8 });
  }

  function playRequisitionWarn() {
    if (!ready()) return;
    // Low ominous iron dread thrum (detuned sub-pair + cold metallic groan)
    tone({ freq: 68, endFreq: 54, type: 'sawtooth', attack: 0.025, dur: 0.42, gain: 0.14, filterType: 'lowpass', filterFreq: 210, filterQ: 1.4 });
    tone({ freq: 71.5, endFreq: 57, type: 'triangle', attack: 0.025, dur: 0.44, gain: 0.16, filterType: 'lowpass', filterFreq: 240 });
    tone({ freq: 138, endFreq: 122, type: 'sine', start: 0.015, attack: 0.03, dur: 0.34, gain: 0.085 });
    noiseBurst({ pink: true, dur: 0.28, attack: 0.03, gain: 0.07, filterType: 'lowpass', freq: 340, Q: 1.0 });
  }

  function playThrottle() {
    if (!ready()) return;
    // Heavy brass regulator lever + 0.55s pressurized cylinder steam hiss straight into dual-tone whistle breath
    playLever(0);
    // Pressurized cylinder steam blast (0.55s)
    noiseBurst({
      pink: true,
      start: 0.04,
      dur: 0.55,
      attack: 0.018,
      gain: 0.28,
      filterType: 'bandpass',
      freq: 2650,
      endFreq: 860,
      Q: 1.15,
    });
    noiseBurst({
      pink: false,
      start: 0.045,
      dur: 0.38,
      attack: 0.012,
      gain: 0.12,
      filterType: 'highpass',
      freq: 2200,
      endFreq: 1100,
      Q: 0.9,
    });
    // Low boiler pressure chest surge
    tone({ freq: 94, endFreq: 58, type: 'sine', start: 0.04, attack: 0.018, dur: 0.32, gain: 0.18 });
    // Dual-tone brass whistle entrance riding out of the cylinder hiss
    tone({ freq: 392.0, endFreq: 386.0, type: 'triangle', start: 0.42, attack: 0.045, dur: 0.46, gain: 0.13, filterType: 'lowpass', filterFreq: 1650 });
    tone({ freq: 587.33, endFreq: 579.0, type: 'sine', start: 0.43, attack: 0.045, dur: 0.45, gain: 0.11, filterType: 'lowpass', filterFreq: 1850 });
  }

  function playShellWhistle() {
    if (!ready()) return;
    if (shouldCoalesce('shell_whistle', COALESCE_MS)) return;
    // Procedural 0.36s descending incoming Krupp artillery shell shriek (retained after QA drop of generated takes).
    tone({ freq: 1960, endFreq: 430, type: 'sine', attack: 0.025, dur: 0.36, gain: 0.145, filterType: 'bandpass', filterFreq: 1200, filterQ: 1.8 });
    tone({ freq: 1480, endFreq: 350, type: 'triangle', start: 0.01, attack: 0.03, dur: 0.35, gain: 0.068, filterType: 'bandpass', filterFreq: 980, filterQ: 2.0 });
    noiseBurst({
      pink: true,
      dur: 0.36,
      attack: 0.035,
      gain: 0.135,
      filterType: 'bandpass',
      freq: 2350,
      endFreq: 480,
      Q: 3.1,
    });
  }

  function playVolley() {
    if (!ready()) return;
    if (shouldCoalesce('rifle_volley', COALESCE_MS)) return;
    if (playSample('rifle_volley', { gain: 0.52 })) return;
    // 5 staggered crisp 1887 rifle-volley snaps (fallback when sample isn't decoded yet)
    const offsets = [0, 0.052, 0.115, 0.184, 0.246];
    offsets.forEach((st, i) => {
      const jitter = (i % 2 === 0 ? 1 : -1) * 0.008;
      const t = Math.max(0, st + jitter);
      const pitch = 0.94 + (i % 3) * 0.07;
      noiseBurst({
        pink: false,
        start: t,
        dur: 0.058,
        attack: 0.001,
        gain: 0.22,
        filterType: 'bandpass',
        freq: 2450 * pitch,
        endFreq: 680,
        Q: 1.4,
      });
      tone({
        freq: 225 * pitch,
        endFreq: 68,
        type: 'triangle',
        start: t,
        attack: 0.001,
        dur: 0.048,
        gain: 0.19,
      });
      noiseBurst({
        pink: true,
        start: t + 0.012,
        dur: 0.12,
        attack: 0.004,
        gain: 0.085,
        filterType: 'lowpass',
        freq: 920,
        endFreq: 280,
        Q: 0.9,
      });
    });
  }

  function playClash() {
    if (!ready()) return;
    // Metallic bayonet clash ring + brief scrape
    noiseBurst({ pink: false, dur: 0.032, attack: 0.001, gain: 0.16, filterType: 'highpass', freq: 3100, Q: 1.8 });
    tone({ freq: 2240, endFreq: 2180, type: 'sine', attack: 0.001, dur: 0.28, gain: 0.11 });
    tone({ freq: 3180, endFreq: 3110, type: 'triangle', attack: 0.001, dur: 0.21, gain: 0.065 });
    tone({ freq: 4390, type: 'sine', attack: 0.001, dur: 0.14, gain: 0.038 });
    // Secondary steel parry clink
    tone({ freq: 2680, endFreq: 2610, type: 'sine', start: 0.072, attack: 0.001, dur: 0.19, gain: 0.075 });
    noiseBurst({ pink: false, start: 0.07, dur: 0.026, attack: 0.001, gain: 0.1, filterType: 'bandpass', freq: 3800, Q: 2.6 });
  }

  function playCapture(won = true) {
    if (!ready()) return;
    let isWest;
    if (typeof won === 'string') {
      const tag = won.trim().toLowerCase();
      if (tag === 'west') {
        isWest = true;
      } else if (tag === 'east') {
        isWest = false;
      } else {
        // Never play horn or capture thud on hold / none / unrecognized outcome.
        return;
      }
    } else if (won === null) {
      return;
    } else {
      isWest = Boolean(won);
    }

    if (shouldCoalesce(isWest ? 'capture:west' : 'capture:east', 80)) return;

    // Heavy wooden slab thud (85 Hz)
    tone({ freq: 85, endFreq: 38, type: 'sine', attack: 0.003, dur: 0.26, gain: 0.42 });
    tone({ freq: 142, endFreq: 64, type: 'triangle', attack: 0.002, dur: 0.14, gain: 0.22, filterType: 'lowpass', filterFreq: 380 });
    noiseBurst({ pink: true, dur: 0.095, attack: 0.002, gain: 0.2, filterType: 'lowpass', freq: 520, Q: 1.0 });

    // W8-A low-brass resonance under BOTH sample and synth paths:
    // West = warm rising D3/A3 brass swell; East = deeper ominous A1/D2 horn sag.
    const lowBrass = isWest
      ? [
          { freq: 146.83, bend: 1.006, gain: 0.07, filterFreq: 900, dur: 0.72 },
          { freq: 220.0, bend: 1.006, gain: 0.055, filterFreq: 1100, dur: 0.68 },
        ]
      : [
          { freq: 55.0, bend: 0.982, gain: 0.085, filterFreq: 360, dur: 0.98 },
          { freq: 73.42, bend: 0.982, gain: 0.075, filterFreq: 420, dur: 0.94 },
        ];
    lowBrass.forEach((n, idx) => {
      tone({
        freq: n.freq,
        endFreq: n.freq * n.bend,
        type: 'sawtooth',
        start: 0.02 + idx * 0.014,
        attack: 0.045,
        dur: n.dur,
        gain: n.gain,
        detune: idx % 2 === 0 ? -5 : 5,
        filterType: 'lowpass',
        filterFreq: n.filterFreq,
        filterQ: 0.9,
      });
    });

    // West capture: weathered solo brass bugle sample when decoded; East always keeps darker synth cue.
    if (isWest && playSample('capture_horn', { gain: 0.50 })) return;

    // Brass horn chord fallback for West; ominous dark minor blast retained for East
    const chord = isWest
      ? [
          { freq: 293.66, dur: 0.88, gain: 0.14, type: 'sawtooth' }, // D4
          { freq: 440.0, dur: 0.92, gain: 0.13, type: 'sawtooth' },  // A4 (fifth)
          { freq: 587.33, dur: 0.96, gain: 0.11, type: 'triangle' }, // D5
          { freq: 739.99, dur: 0.86, gain: 0.07, type: 'triangle' }, // F#5 major shimmer
        ]
      : [
          { freq: 130.81, dur: 1.02, gain: 0.16, type: 'sawtooth' }, // C3 dark pedal
          { freq: 196.0, dur: 0.96, gain: 0.12, type: 'sawtooth' },  // G3
          { freq: 233.08, dur: 0.94, gain: 0.10, type: 'triangle' }, // Bb3
          { freq: 311.13, dur: 0.92, gain: 0.09, type: 'sawtooth' }, // Eb4 minor dread
        ];

    chord.forEach((n, idx) => {
      tone({
        freq: n.freq,
        endFreq: isWest ? n.freq * 1.004 : n.freq * 0.986,
        type: n.type,
        start: 0.045 + idx * 0.018,
        attack: 0.032,
        dur: n.dur,
        gain: n.gain,
        detune: (idx % 2 === 0 ? -4 : 4),
        filterType: 'lowpass',
        filterFreq: isWest ? 1650 : 780,
        filterQ: 1.1,
      });
    });
  }

  function playRailSnap() {
    if (!ready()) return;
    if (shouldCoalesce('rail_snap', 80)) return;
    // W8-A: sharp metallic shear transient + sub-bass drop layered under sample AND fallback
    noiseBurst({ pink: false, dur: 0.05, attack: 0.001, gain: 0.11, filterType: 'highpass', freq: 4200, Q: 1.2 });
    tone({ freq: 3400, endFreq: 1500, type: 'sawtooth', attack: 0.001, dur: 0.07, gain: 0.045, filterType: 'bandpass', filterFreq: 2600, filterQ: 3.2 });
    tone({ freq: 72, endFreq: 34, type: 'sine', start: 0.02, attack: 0.004, dur: 0.34, gain: 0.26 });
    if (playSample('rail_snap', { gain: 0.48 })) return;
    // Loud iron rail-wrench screech + violent metallic snap crack (fallback when sample isn't decoded yet)
    tone({ freq: 1620, endFreq: 2780, type: 'sawtooth', attack: 0.008, dur: 0.11, gain: 0.085, filterType: 'bandpass', filterFreq: 2100, filterQ: 4.5 });
    tone({ freq: 2780, endFreq: 960, type: 'sawtooth', start: 0.09, attack: 0.004, dur: 0.22, gain: 0.095, filterType: 'bandpass', filterFreq: 1850, filterQ: 3.8 });
    // Violent snap crack
    noiseBurst({ pink: false, start: 0.085, dur: 0.068, attack: 0.001, gain: 0.28, filterType: 'bandpass', freq: 2200, endFreq: 750, Q: 1.3 });
    tone({ freq: 145, endFreq: 52, type: 'triangle', start: 0.085, attack: 0.002, dur: 0.19, gain: 0.26 });
    // Sparking iron tail
    noiseBurst({ pink: true, start: 0.12, dur: 0.24, attack: 0.005, gain: 0.11, filterType: 'highpass', freq: 2900, Q: 1.5 });
  }

  function playLampChange(lit = true) {
    if (!ready()) return;
    if (lit) {
      // Radiant hearth swell + warm brass bell resonance
      const freqs = [392.0, 493.88, 587.33, 783.99];
      freqs.forEach((f, idx) => {
        tone({
          freq: f,
          type: 'sine',
          start: idx * 0.022,
          attack: 0.06,
          dur: 0.82,
          gain: 0.095 - idx * 0.012,
          filterType: 'lowpass',
          filterFreq: 2400,
        });
      });
      tone({ freq: 1174.66, start: 0.05, attack: 0.006, dur: 0.72, type: 'sine', gain: 0.06 });
      tone({ freq: 2349.32, start: 0.055, attack: 0.004, dur: 0.34, type: 'sine', gain: 0.025 });
      return;
    }
    // Cold glass-snuff shudder
    tone({ freq: 310, endFreq: 142, type: 'triangle', attack: 0.006, dur: 0.36, gain: 0.16, filterType: 'lowpass', filterFreq: 680 });
    tone({ freq: 164.81, endFreq: 110.0, type: 'sine', start: 0.03, attack: 0.02, dur: 0.48, gain: 0.14 });
    noiseBurst({ pink: true, dur: 0.28, attack: 0.012, gain: 0.12, filterType: 'bandpass', freq: 1350, endFreq: 340, Q: 1.8 });
  }

  function queueLatch() {
    // Paper scuffs under the stamp just before the iron foot seats.
    noiseBurst({ pink: false, dur: 0.055, attack: 0.004, gain: 0.088, freq: 1380, endFreq: 630, Q: 0.85 });
    ironKnock(0.038, 0.16, 128);
    noiseBurst({ pink: true, start: 0.04, dur: 0.048, attack: 0.001, gain: 0.12, filterType: 'lowpass', freq: 680, Q: 0.8 });
  }

  function resolveOrderKey(order) {
    if (typeof order === 'string') return order.trim().toLowerCase();
    if (order && typeof order === 'object') {
      const raw = order.kind ?? order.type ?? order.action ?? order.id;
      if (typeof raw === 'string') return raw.trim().toLowerCase();
    }
    return '';
  }

  function playQueue(order) {
    if (!ready()) return;
    const key = resolveOrderKey(order);
    // Coalesce rapid double-clicks on the same order so booking foley never stacks harshly.
    if (shouldCoalesce(`queue:${key || 'default'}`, COALESCE_MS)) return;
    if (key !== 'assault' && key !== 'barrage') queueLatch();

    if (key === 'assault' || key === 'barrage') {
      // Heavy Krupp brass breech-block lock + tight low sub-thump (<= 140 ms thump)
      const heavy = key === 'barrage';
      playLever(0);
      playBreech(0.055);
      tone({
        freq: heavy ? 78 : 92,
        endFreq: heavy ? 34 : 42,
        type: 'sine',
        start: 0.055,
        attack: 0.002,
        dur: 0.084,
        gain: heavy ? 0.25 : 0.2,
      });
      return;
    }

    if (key === 'bread' || key === 'feed') {
      // Wooden grain latch with a single dull brass overtone.
      tone({ freq: 296, endFreq: 215, type: 'triangle', dur: 0.085, attack: 0.002, gain: 0.16, filterType: 'lowpass', filterFreq: 720 });
      noiseBurst({ pink: true, dur: 0.035, attack: 0.001, gain: 0.13, freq: 820, Q: 1.5 });
      tone({ freq: 647, start: 0.014, type: 'sine', dur: 0.125, attack: 0.003, gain: 0.046 });
      return;
    }

    if (key === 'requisition') {
      // Heavy iron stamp + ominous dread thrum
      tone({ freq: 128, endFreq: 54, type: 'triangle', dur: 0.12, attack: 0.002, gain: 0.3 });
      noiseBurst({ pink: true, dur: 0.055, attack: 0.001, gain: 0.18, filterType: 'lowpass', freq: 640, Q: 1.2 });
      playRequisitionWarn();
      return;
    }

    if (key === 'build' || key === 'fortify' || key === 'works' || key === 'depot' || key === 'loop' || key === 'spur') {
      // Crisp steel-on-anvil forge ping + timber thud (<= 140 ms)
      const pitch =
        key === 'depot' ? 0.9
        : key === 'fortify' ? 0.94
        : key === 'works' ? 1.0
        : key === 'build' ? 1.03
        : key === 'spur' ? 1.08
        : 1.15;
      // Timber thud
      tone({
        freq: 175 * pitch,
        endFreq: 76,
        type: 'triangle',
        attack: 0.001,
        dur: 0.065,
        gain: 0.22,
        filterType: 'lowpass',
        filterFreq: 480,
      });
      noiseBurst({ pink: true, dur: 0.032, attack: 0.001, gain: 0.1, filterType: 'lowpass', freq: 520, Q: 1.1 });
      // Damped anvil partials, with the timber strike out in front.
      tone({ freq: 620 * pitch, start: 0.006, type: 'sine', attack: 0.002, dur: 0.132, gain: 0.068 });
      tone({ freq: 1080 * pitch, start: 0.006, type: 'sine', attack: 0.002, dur: 0.092, gain: 0.028 });
      noiseBurst({ pink: false, dur: 0.028, attack: 0.001, gain: 0.08, freq: 1750, endFreq: 930, Q: 1.5 });
      return;
    }

    if (key === 'march' || key === 'reinforce') {
      // Crisp double drum/boot-heel cadence tap (<= 140 ms)
      const pitch = key === 'reinforce' ? 1.07 : 1.0;
      const taps = [
        { start: 0, gain: 1.0, p: pitch },
        { start: 0.068, gain: 0.84, p: pitch * 0.96 },
      ];
      for (const tap of taps) {
        tone({
          freq: 148 * tap.p,
          endFreq: 68 * tap.p,
          type: 'triangle',
          start: tap.start,
          attack: 0.001,
          dur: 0.056,
          gain: 0.19 * tap.gain,
          filterType: 'lowpass',
          filterFreq: 540,
        });
        noiseBurst({
          pink: true,
          start: tap.start,
          dur: 0.026,
          attack: 0.001,
          gain: 0.11 * tap.gain,
          filterType: 'bandpass',
          freq: 1380 * tap.p,
          endFreq: 680,
          Q: 2.1,
        });
      }
      return;
    }

    if (key === 'tradegrain' || key === 'tradesteel' || key === 'trade') {
      // A brass seal presses and lifts off the manifest.
      tone({ freq: 337, endFreq: 252, type: 'triangle', dur: 0.062, attack: 0.002, gain: 0.13, filterType: 'lowpass', filterFreq: 840 });
      noiseBurst({ pink: true, start: 0.064, dur: 0.073, attack: 0.005, gain: 0.16, freq: 1030, endFreq: 1650, Q: 0.95 });
      tone({ freq: 794, start: 0.064, type: 'sine', dur: 0.074, attack: 0.002, gain: 0.043 });
      return;
    }

    const rate = Object.prototype.hasOwnProperty.call(QUEUE_TELEGRAPH_RATES, key)
      ? QUEUE_TELEGRAPH_RATES[key]
      : 0.98 + (Math.random() - 0.5) * 0.04;
    if (playSample('telegraph', { gain: 0.27, rate: rate * 0.85 })) return;

    if (key === 'bridge' || key === 'ford') {
      // Metallic iron bolt seating into rail sleeper.
      const base = key === 'bridge' ? 814 : 680;
      tone({ freq: 185, endFreq: 92, type: 'triangle', dur: 0.07, attack: 0.002, gain: 0.2 });
      tone({ freq: base, endFreq: base * 0.96, type: 'sine', dur: 0.15, attack: 0.002, gain: 0.075 });
      tone({ freq: base * 1.52, type: 'sine', dur: 0.09, attack: 0.002, gain: 0.027 });
      noiseBurst({ pink: false, dur: 0.024, gain: 0.085, freq: 1580, Q: 2.1 });
      return;
    }

    // Neutral warm stamp fallback.
    tone({ freq: 440, endFreq: 340, type: 'triangle', dur: 0.075, attack: 0.003, gain: 0.16 });
    noiseBurst({ pink: true, dur: 0.024, gain: 0.1, freq: 1400, Q: 2.2 });
  }

  function playUndo() {
    if (!ready()) return;
    // Soft descending brass click.
    tone({ freq: 560, endFreq: 390, type: 'triangle', dur: 0.068, attack: 0.003, gain: 0.13 });
    tone({ freq: 1320, endFreq: 920, type: 'sine', start: 0.015, dur: 0.06, attack: 0.002, gain: 0.032 });
    noiseBurst({ pink: true, dur: 0.026, gain: 0.075, freq: 1350, endFreq: 760, Q: 1.8 });
    // W8-A crisp pneumatic release hiss + brass spring click
    noiseBurst({ pink: false, start: 0.012, dur: 0.16, attack: 0.006, gain: 0.065, filterType: 'highpass', freq: 2900, endFreq: 1700, Q: 0.9 });
    tone({ freq: 1850, endFreq: 2450, type: 'triangle', start: 0.07, attack: 0.001, dur: 0.032, gain: 0.05 });
    tone({ freq: 3100, type: 'sine', start: 0.072, attack: 0.001, dur: 0.05, gain: 0.018 });
  }

  /**
   * W8-A super-subtle hover cue, coalesced (>= 450 ms) so rapid sweeps never spam.
   * Returns true only when the cue actually sounded.
   */
  function playHoverCue(kind) {
    if (!ready()) return false;
    const key = kind === 'requisition' ? 'requisition' : kind === 'bread' ? 'bread' : null;
    if (!key) return false;
    if (shouldCoalesce(`hover:${key}`, 450)) return false;
    if (key === 'bread') {
      // Soft warm chime
      tone({ freq: 1046.5, type: 'sine', attack: 0.008, dur: 0.24, gain: 0.032 });
      tone({ freq: 1567.98, type: 'sine', start: 0.012, attack: 0.008, dur: 0.18, gain: 0.014 });
    } else {
      // Muted metallic tick
      tone({ freq: 2150, endFreq: 1980, type: 'triangle', attack: 0.001, dur: 0.026, gain: 0.04, filterType: 'lowpass', filterFreq: 2600 });
      noiseBurst({ pink: false, dur: 0.014, attack: 0.001, gain: 0.035, filterType: 'bandpass', freq: 3200, Q: 2.4 });
    }
    return true;
  }

  /**
   * W8-A season micro-cinematic stingers (procedural only — zero new asset requests).
   * 'frost'  (~0.9 s): crystalline wind shimmer + muted low-brass D-minor chord.
   * 'freeze' (~1.4 s): iron chain rattle + padlock slam + 55 Hz river-ice crack.
   */
  function playSeasonStinger(seasonId) {
    if (!ready()) return;
    const id = seasonId === 'freeze' ? 'freeze' : seasonId === 'frost' ? 'frost' : null;
    if (!id) return;
    if (shouldCoalesce(`stinger:${id}`, 900)) return;

    if (id === 'frost') {
      noiseBurst({ pink: false, dur: 0.88, attack: 0.18, gain: 0.05, filterType: 'bandpass', freq: 3300, endFreq: 5400, Q: 1.6 });
      const sparkle = [
        { freq: 2637.02, start: 0.04, dur: 0.62, gain: 0.026 },
        { freq: 3135.96, start: 0.15, dur: 0.56, gain: 0.022 },
        { freq: 3951.07, start: 0.26, dur: 0.5, gain: 0.018 },
        { freq: 4698.63, start: 0.37, dur: 0.44, gain: 0.014 },
      ];
      for (const n of sparkle) {
        tone({ freq: n.freq, type: 'sine', start: n.start, attack: 0.004, dur: n.dur, gain: n.gain });
      }
      const chord = [146.83, 174.61, 220.0];
      chord.forEach((f, idx) => {
        tone({
          freq: f,
          endFreq: f * 0.996,
          type: 'sawtooth',
          start: 0.06 + idx * 0.02,
          attack: 0.14,
          dur: 0.86,
          gain: 0.055 - idx * 0.008,
          detune: idx % 2 === 0 ? -4 : 4,
          filterType: 'lowpass',
          filterFreq: 720,
          filterQ: 0.8,
        });
      });
      return;
    }

    // Deep Freeze: duck the music bed so the ice crack lands
    duckMusic();
    const links = [0, 0.045, 0.098, 0.14, 0.196, 0.252, 0.31];
    links.forEach((st, idx) => {
      const pitch = 1 + ((idx * 37) % 5) * 0.045;
      noiseBurst({ pink: false, start: st, dur: 0.028, attack: 0.001, gain: 0.07, filterType: 'bandpass', freq: 3600 * pitch, Q: 2.8 });
      tone({ freq: 2860 * pitch, type: 'sine', start: st, attack: 0.001, dur: 0.07, gain: 0.03 });
      tone({ freq: 4120 * pitch, type: 'triangle', start: st + 0.002, attack: 0.001, dur: 0.045, gain: 0.016 });
    });
    // Padlock slam
    noiseBurst({ pink: false, start: 0.42, dur: 0.05, attack: 0.001, gain: 0.12, filterType: 'bandpass', freq: 2500, endFreq: 1100, Q: 2.6 });
    tone({ freq: 270, endFreq: 82, type: 'triangle', start: 0.43, attack: 0.001, dur: 0.1, gain: 0.26 });
    tone({ freq: 1650, endFreq: 1610, type: 'sine', start: 0.43, attack: 0.001, dur: 0.26, gain: 0.06 });
    // 55 Hz river-ice crack + splintering tail
    tone({ freq: 55, endFreq: 34, type: 'sine', start: 0.47, attack: 0.004, dur: 0.92, gain: 0.34 });
    noiseBurst({ pink: false, start: 0.47, dur: 0.12, attack: 0.001, gain: 0.16, filterType: 'bandpass', freq: 1900, endFreq: 420, Q: 1.4 });
    noiseBurst({ pink: true, start: 0.56, dur: 0.82, attack: 0.02, gain: 0.07, filterType: 'lowpass', freq: 900, endFreq: 160, Q: 0.9 });
  }

  function playWhistle(side) {
    const c = ready();
    if (!c) return;
    const tag = typeof side === 'string' ? side.trim().toLowerCase() : '';
    const isEast = tag === 'east';
    const isWest = tag === 'west';

    // Backward-compatible zero-arg call keeps the existing whistle sample verbatim.
    if (!isEast && !isWest && playSample('whistle', { gain: 0.45 })) return;
    // The opening whistle sits over the score. Use an open fifth, without a major third.
    if (isWest && playSample('whistle', { gain: 0.19, rate: 0.77 })) {
      tone({ freq: 196, endFreq: 192, type: 'triangle', start: 0.04, attack: 0.08, dur: 0.76, gain: 0.065, filterType: 'lowpass', filterFreq: 790 });
      tone({ freq: 293.66, endFreq: 288, type: 'sine', start: 0.05, attack: 0.09, dur: 0.7, gain: 0.038 });
      return;
    }

    const now = c.currentTime;
    const dur = isEast ? 1.32 : 1.18;
    const tEnd = now + dur;

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    if (isEast) {
      // Darker resonant iron-works horn envelope so East's war trains read immediately.
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.linearRampToValueAtTime(820, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(520, tEnd);
      filter.Q.value = 2.3;
    } else {
      filter.frequency.setValueAtTime(isWest ? 760 : 1180, now);
      filter.frequency.linearRampToValueAtTime(isWest ? 1080 : 1750, now + 0.12);
      filter.frequency.exponentialRampToValueAtTime(isWest ? 720 : 1250, tEnd);
      filter.Q.value = 1.4;
    }

    const bus = c.createGain();
    bus.gain.setValueAtTime(EPS, now);
    if (isEast) {
      bus.gain.linearRampToValueAtTime(0.27, now + 0.11);
      bus.gain.setValueAtTime(0.25, now + 0.86);
      bus.gain.exponentialRampToValueAtTime(EPS, tEnd);
    } else {
      bus.gain.linearRampToValueAtTime(0.24, now + 0.09);
      bus.gain.setValueAtTime(0.21, now + 0.28);
      // Gentle two-tone breath dip evoking a short-to-long brass whistle pull.
      bus.gain.linearRampToValueAtTime(0.11, now + 0.36);
      bus.gain.linearRampToValueAtTime(0.25, now + 0.45);
      bus.gain.setValueAtTime(0.22, now + 0.88);
      bus.gain.exponentialRampToValueAtTime(EPS, tEnd);
    }

    filter.connect(bus);
    bus.connect(master);

    // Steam-pipe vibrato LFO (heavier/slower on East's iron-works horn).
    const vib = c.createOscillator();
    vib.type = 'sine';
    vib.frequency.value = isEast ? 3.6 : 5.1;
    const vibGain = c.createGain();
    vibGain.gain.setValueAtTime(isEast ? 1.1 : 0.8, now);
    vibGain.gain.linearRampToValueAtTime(isEast ? 4.2 : 3.2, now + 0.45);
    vib.connect(vibGain);
    vib.start(now);
    vib.stop(tEnd + 0.05);

    const pipes = isEast
      ? [
          // Deeper, grittier ominous fifth-interval iron-works steam horn (D2/D3/A3/D4).
          { freq: 73.42, detune: -4, type: 'sine', gain: 0.28 },     // D2 boiler rumble
          { freq: 146.83, detune: -8, type: 'sawtooth', gain: 0.42 }, // D3 iron horn root
          { freq: 220.0, detune: 7, type: 'sawtooth', gain: 0.34 },   // A3 ominous fifth
          { freq: 293.66, detune: -6, type: 'triangle', gain: 0.16 }, // D4 gritty upper edge
        ]
      : isWest
        ? [
            // Western twin pipes, higher and softer than the eastern boiler horn.
            { freq: 196.0, detune: -4, type: 'triangle', gain: 0.32 },
            { freq: 293.66, detune: 3, type: 'triangle', gain: 0.26 },
            { freq: 392.0, detune: -5, type: 'sine', gain: 0.12 },
          ]
        : [
            // Original zero-arg nostalgic minor-third + fifth European brass pipe chord.
            { freq: 392.0, detune: -5, type: 'triangle', gain: 0.42 }, // G4
            { freq: 466.16, detune: 4, type: 'triangle', gain: 0.31 }, // Bb4 (minor third)
            { freq: 587.33, detune: -6, type: 'sine', gain: 0.36 },    // D5 (fifth)
            { freq: 783.99, detune: 7, type: 'sine', gain: 0.12 },     // G5 air shimmer
          ];

    const releaseDrop = isEast ? 0.962 : 0.976;
    const cleanupNodes = [filter, bus, vib, vibGain];
    let lastOsc = null;
    for (const p of pipes) {
      const osc = c.createOscillator();
      osc.type = p.type;
      // Soft flat-to-pitch breath scoop on attack and slight fall on valve release.
      osc.frequency.setValueAtTime(p.freq * (isEast ? 0.97 : 0.982), now);
      osc.frequency.exponentialRampToValueAtTime(p.freq, now + (isEast ? 0.1 : 0.08));
      osc.frequency.setValueAtTime(p.freq, now + (isEast ? 0.96 : 0.92));
      osc.frequency.exponentialRampToValueAtTime(p.freq * releaseDrop, tEnd);
      osc.detune.setValueAtTime(p.detune, now);
      vibGain.connect(osc.frequency);

      const g = c.createGain();
      g.gain.value = p.gain;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(tEnd + 0.04);
      cleanupNodes.push(osc, g);
      lastOsc = osc;
    }
    if (lastOsc) autoDisconnect(lastOsc, cleanupNodes);

    // Breathy escaping steam hiss accompanying the whistle (rougher/lower for East).
    if (isEast) {
      noiseBurst({
        pink: true,
        dur: 1.24,
        attack: 0.08,
        gain: 0.095,
        filterType: 'bandpass',
        freq: 1350,
        endFreq: 820,
        Q: 1.4,
      });
    } else {
      noiseBurst({
        pink: true,
        dur: 0.34,
        attack: 0.05,
        gain: 0.075,
        filterType: 'bandpass',
        freq: 2050,
        endFreq: 1650,
        Q: 1.7,
      });
      noiseBurst({
        pink: true,
        start: 0.38,
        dur: 0.82,
        attack: 0.06,
        gain: 0.085,
        filterType: 'bandpass',
        freq: 1950,
        endFreq: 1450,
        Q: 1.6,
      });
    }
  }

  function playChug(duration = 1.8) {
    if (!ready()) return;
    const total = clamp(duration, 0.3, 12);
    if (
      playSample('chug', {
        gain: 0.3,
        loop: true,
        duration: total,
        fadeIn: 0.08,
        fadeOut: Math.min(0.65, total * 0.45),
      })
    ) {
      return;
    }
    let t = 0;
    let step = 0;

    // Accelerating miniature 2-cylinder locomotive chuff fading smoothly out.
    while (t < total - 0.06) {
      const progress = t / total;
      const interval = Math.max(0.115, 0.215 - progress * 0.075);
      const fadeIn = Math.min(1, t / 0.14 + 0.35);
      const fadeOut = progress > 0.5 ? Math.max(0, 1 - (progress - 0.5) / 0.5) : 1;
      const accent = step % 4 === 0 ? 1.0 : step % 2 === 0 ? 0.86 : 0.7;
      const amp = fadeIn * fadeOut * accent;

      noiseBurst({
        pink: true,
        start: t,
        dur: Math.min(0.13, interval * 0.78),
        attack: 0.012,
        gain: 0.14 * amp,
        filterType: 'bandpass',
        freq: 460 + (step % 2) * 95 + progress * 120,
        endFreq: 290,
        Q: 1.15,
      });

      // Tiny warm boiler piston thump so it feels like a miniature tabletop engine.
      tone({
        freq: 108 + (step % 2) * 14,
        endFreq: 62,
        type: 'sine',
        start: t,
        attack: 0.008,
        dur: 0.065,
        gain: 0.055 * amp,
      });

      t += interval;
      step++;
    }
  }

  function playBuild() {
    if (!ready()) return;
    if (playSample('anvil', { gain: 0.48 })) return;
    // Metallic anvil clang + double hammer tap for railway/mill construction.
    const strikes = [
      { start: 0, pitch: 1.0, vol: 0.82, ringDur: 0.4 },
      { start: 0.165, pitch: 1.08, vol: 1.0, ringDur: 0.56 },
    ];

    for (const s of strikes) {
      // Wooden mallet / hammer impact
      tone({
        freq: 220 * s.pitch,
        endFreq: 88,
        type: 'triangle',
        start: s.start,
        attack: 0.001,
        dur: 0.065,
        gain: 0.2 * s.vol,
      });
      // Inharmonic anvil partials
      tone({
        freq: 890 * s.pitch,
        type: 'sine',
        start: s.start,
        attack: 0.001,
        dur: s.ringDur,
        gain: 0.11 * s.vol,
      });
      tone({
        freq: 1365 * s.pitch,
        type: 'triangle',
        start: s.start,
        attack: 0.001,
        dur: s.ringDur * 0.72,
        gain: 0.055 * s.vol,
      });
      tone({
        freq: 2140 * s.pitch,
        type: 'sine',
        start: s.start,
        attack: 0.001,
        dur: s.ringDur * 0.42,
        gain: 0.032 * s.vol,
      });
      // Brief metallic spark transient
      noiseBurst({
        pink: false,
        start: s.start,
        dur: 0.03,
        attack: 0.001,
        gain: 0.095 * s.vol,
        filterType: 'highpass',
        freq: 3600,
        Q: 1.2,
      });
    }
  }

  function playArtillery() {
    if (!ready()) return;
    if (shouldCoalesce('artillery', 70)) return;
    // Duck music bed by ~5 dB through impact and recover smoothly before the home beat.
    duckMusic();
    // Always layer a visceral 50 Hz sub-bass chest thump + crackling rubble tail underneath ./sfx/artillery.mp3!
    tone({
      freq: 56,
      endFreq: 30,
      type: 'sine',
      attack: 0.004,
      dur: 0.56,
      gain: 0.44,
    });
    tone({
      freq: 50,
      endFreq: 26,
      type: 'triangle',
      attack: 0.006,
      dur: 0.48,
      gain: 0.22,
      filterType: 'lowpass',
      filterFreq: 160,
    });
    // Crackling rubble & shrapnel debris tail
    const rubbleOffsets = [0.09, 0.17, 0.26, 0.38, 0.51];
    rubbleOffsets.forEach((st, idx) => {
      noiseBurst({
        pink: idx % 2 === 0,
        start: st,
        dur: 0.085 + idx * 0.015,
        attack: 0.003,
        gain: 0.115 * (1 - idx * 0.14),
        filterType: 'bandpass',
        freq: 1650 - idx * 220,
        endFreq: 320,
        Q: 1.8,
      });
    });

    if (playSample('artillery', { gain: 0.64 })) return;

    // Procedural fallback main field-gun boom + valley echo when sample isn't decoded yet
    tone({
      freq: 118,
      endFreq: 35,
      type: 'sine',
      attack: 0.006,
      dur: 0.56,
      gain: 0.34,
    });
    noiseBurst({
      pink: true,
      dur: 0.78,
      attack: 0.008,
      gain: 0.3,
      filterType: 'lowpass',
      freq: 740,
      endFreq: 110,
      Q: 0.9,
    });
    // Distant Danube valley echo rolling back off the hills.
    noiseBurst({
      pink: true,
      start: 0.24,
      dur: 0.85,
      attack: 0.09,
      gain: 0.11,
      filterType: 'bandpass',
      freq: 260,
      endFreq: 115,
      Q: 1.1,
    });
  }

  function playBread() {
    if (!ready()) return;
    if (playSample('bakery_bell', { gain: 0.45 })) return;
    // Warm comforting brass bakery bell chord (C major add9).
    const notes = [
      { freq: 523.25, start: 0.0, dur: 1.05, gain: 0.13 },   // C5
      { freq: 659.25, start: 0.02, dur: 1.08, gain: 0.11 },  // E5
      { freq: 783.99, start: 0.042, dur: 1.15, gain: 0.095 },// G5
      { freq: 1174.66, start: 0.068, dur: 1.25, gain: 0.065 },// D6 warm shimmer
    ];
    for (const n of notes) {
      tone({
        freq: n.freq,
        type: 'sine',
        start: n.start,
        attack: 0.008,
        dur: n.dur,
        gain: n.gain,
        filterType: 'lowpass',
        filterFreq: 2600,
      });
      tone({
        freq: n.freq * 2.0,
        type: 'sine',
        start: n.start,
        attack: 0.006,
        dur: n.dur * 0.45,
        gain: n.gain * 0.22,
      });
    }
    // Gentle counter-bell tap
    noiseBurst({ pink: true, dur: 0.025, gain: 0.04, freq: 1850, Q: 2.0 });
  }

  function playTrade() {
    if (!ready()) return;
    if (playSample('telegraph', { gain: 0.27, rate: 0.9 })) return;
    // Delicate twin river-port brass bell chime.
    const bells = [
      { freq: 880.0, start: 0.0, dur: 0.78, gain: 0.12 },    // A5
      { freq: 1318.51, start: 0.14, dur: 0.92, gain: 0.105 }, // E6
    ];
    for (const b of bells) {
      tone({ freq: b.freq, type: 'sine', start: b.start, attack: 0.002, dur: b.dur, gain: b.gain });
      tone({ freq: b.freq * 2.0, type: 'sine', start: b.start, attack: 0.002, dur: b.dur * 0.48, gain: b.gain * 0.28 });
      tone({ freq: b.freq * 2.756, type: 'sine', start: b.start, attack: 0.002, dur: b.dur * 0.24, gain: b.gain * 0.14 });
    }
  }

  function playError() {
    if (!ready()) return;
    // Subtle dull wooden thunk — never a harsh digital beep.
    tone({ freq: 152, endFreq: 88, type: 'triangle', dur: 0.095, attack: 0.003, gain: 0.23, filterType: 'lowpass', filterFreq: 420 });
    tone({ freq: 235, endFreq: 132, type: 'sine', dur: 0.068, attack: 0.002, gain: 0.11 });
    noiseBurst({ pink: true, dur: 0.048, attack: 0.002, gain: 0.12, filterType: 'lowpass', freq: 380, Q: 0.9 });
  }

  /** Brass armature on a heavy desk, retaining the 210 ms dit-dah-dit. */
  function playTelegraphClick(scale = 1) {
    if (!ready()) return false;
    if (shouldCoalesce('telegraph_click', 140)) return false;
    const s = clamp(scale, 0.15, 1.25);
    const pulses = [
      { start: 0.0, dur: 0.036, freq: 1370, level: 0.92 * s },
      { start: 0.062, dur: 0.082, freq: 1420, level: s },
      { start: 0.172, dur: 0.038, freq: 1320, level: 0.86 * s },
    ];
    for (const p of pulses) {
      // Short brass attack, resonant desk, then the quieter return of the key.
      tone({ freq: p.freq, endFreq: p.freq * 0.94, type: 'sine', start: p.start, attack: 0.002, dur: 0.026, gain: 0.04 * p.level });
      noiseBurst({ pink: false, start: p.start, dur: 0.021, attack: 0.001, gain: 0.067 * p.level, freq: p.freq, Q: 1.9 });
      ironKnock(p.start + 0.001, 0.078 * p.level, p.freq * 0.18);
      noiseBurst({ pink: true, start: p.start + p.dur - 0.012, dur: 0.018, attack: 0.001, gain: 0.062 * p.level, freq: 1020, Q: 1.6 });
    }
    return true;
  }

  function playTurnStart() {
    if (!ready()) return;
    if (playSample('telegraph', { gain: 0.26, rate: 0.86 })) {
      playTelegraphClick(0.55);
      return;
    }
    // Authentic 1887 brass telegraph dit-dah-dit dawn relay.
    playTelegraphClick(0.9);
    // Very soft brass station bell whisper confirming the new dispatch window.
    tone({ freq: 368, endFreq: 362, start: 0.19, dur: 0.26, attack: 0.006, type: 'sine', gain: 0.025 });
  }

  function playVictory(won) {
    const c = ready();
    if (!c) return;

    const now = c.currentTime;
    const isDraw = won === 'draw';
    const isWin = won === true;

    let freqs;
    let dur;
    let filterStart;
    let filterPeak;
    let filterEnd;

    if (isWin) {
      // Warm triumphant brass/organ D-major triad.
      freqs = [293.66, 369.99, 440.0, 587.33, 880.0];
      dur = 2.6;
      filterStart = 680;
      filterPeak = 2400;
      filterEnd = 1400;
    } else if (isDraw) {
      // Poised open fifth — calm unresolved balance.
      freqs = [293.66, 440.0, 587.33];
      dur = 2.2;
      filterStart = 580;
      filterPeak = 1350;
      filterEnd = 820;
    } else {
      // Somber D-minor resolution.
      freqs = [146.83, 293.66, 349.23, 440.0];
      dur = 2.8;
      filterStart = 620;
      filterPeak = 1050;
      filterEnd = 420;
    }

    const tEnd = now + dur;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterStart, now);
    filter.frequency.linearRampToValueAtTime(filterPeak, now + (isWin ? 0.36 : 0.25));
    filter.frequency.exponentialRampToValueAtTime(filterEnd, tEnd);
    filter.Q.value = 0.85;

    const bus = c.createGain();
    bus.gain.setValueAtTime(EPS, now);
    bus.gain.linearRampToValueAtTime(isWin ? 0.28 : 0.22, now + (isWin ? 0.16 : 0.32));
    bus.gain.setValueAtTime(isWin ? 0.24 : 0.18, now + dur * 0.45);
    bus.gain.exponentialRampToValueAtTime(EPS, tEnd);

    filter.connect(bus);
    bus.connect(master);

    const cleanupNodes = [filter, bus];
    let lastOsc = null;
    freqs.forEach((freq, idx) => {
      const stagger = idx * (isWin ? 0.032 : 0.055);
      const t0 = now + stagger;
      const oscA = c.createOscillator();
      oscA.type = idx === freqs.length - 1 && isWin ? 'triangle' : 'sawtooth';
      oscA.frequency.setValueAtTime(freq, t0);
      oscA.detune.setValueAtTime(-3.5, t0);

      const oscB = c.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(freq, t0);
      oscB.detune.setValueAtTime(3.5, t0);

      const g = c.createGain();
      g.gain.value = (idx === 0 ? 0.28 : 0.19) * (isWin ? 1 : 0.9);

      oscA.connect(g);
      oscB.connect(g);
      g.connect(filter);

      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(tEnd + 0.05);
      oscB.stop(tEnd + 0.05);
      cleanupNodes.push(oscA, oscB, g);
      lastOsc = oscB;
    });
    if (lastOsc) autoDisconnect(lastOsc, cleanupNodes);

    if (isWin) {
      // Gentle celebratory brass chime accent atop the triad.
      tone({ freq: 1174.66, start: 0.18, dur: 1.5, attack: 0.008, type: 'sine', gain: 0.06 });
      tone({ freq: 1479.98, start: 0.28, dur: 1.6, attack: 0.008, type: 'sine', gain: 0.048 });
    }
  }

  /** setSeason(t, id?) — t in [0..1] drives the music crossfade; id ('autumn'|'frost'|'freeze') drives the ambient bed. */
  function setSeason(t, id) {
    const nextLevel = typeof t === 'string' ? (t === 'freeze' ? 1 : t === 'frost' ? 0.55 : 0) : clamp(t, 0, 1);
    const nextSeason = seasonIdFrom(t, id);
    if (nextLevel !== seasonLevel) {
      seasonLevel = nextLevel;
      applyMusicSeasonGains(false);
    }
    if (nextSeason !== ambienceSeason) {
      ambienceSeason = nextSeason;
      refreshAmbience(false);
    }
    return seasonLevel;
  }

  /**
   * W8-A2 hunger consequence cue (SFX — Master mute silences it; Music-only mute leaves it audible):
   * hollow cooling iron oven-door clink, then a soft low muted horn sigh (~0.45 s). Darker at <= 1 lamp.
   */
  function playHungerSigh(moraleAfter = 2) {
    if (!ready()) return false;
    if (shouldCoalesce('hunger_sigh', HUNGER_COALESCE_MS)) return false;
    try {
      const m = Number.isFinite(Number(moraleAfter)) ? Number(moraleAfter) : 2;
      const dark = m <= 1;
      const blackout = m <= 0;
      // Hollow cooling iron oven clink: inharmonic partials over a dull cast-iron knock
      tone({ freq: 1244.5, endFreq: 1226, type: 'sine', attack: 0.001, dur: 0.24, gain: 0.05 });
      tone({ freq: 1244.5 * 1.47, endFreq: 1790, type: 'sine', attack: 0.001, dur: 0.13, gain: 0.022 });
      tone({ freq: 196, endFreq: 142, type: 'triangle', attack: 0.002, dur: 0.17, gain: 0.12, filterType: 'lowpass', filterFreq: 620 });
      noiseBurst({ pink: false, dur: 0.028, attack: 0.001, gain: 0.05, filterType: 'bandpass', freq: 2400, Q: 2.4 });
      // A lone contracting-iron tick as the oven cools
      tone({ freq: 2093, type: 'sine', start: 0.2, attack: 0.001, dur: 0.05, gain: 0.016 });
      // Soft low muted horn sigh (falling minor third), darker and lower when the city is nearly dark
      const root = blackout ? 87.31 : dark ? 98.0 : 110.0;
      const cutoff = blackout ? 320 : dark ? 400 : 540;
      tone({ freq: root * 1.19, endFreq: root, type: 'sawtooth', start: 0.12, attack: 0.09, dur: 0.45, gain: 0.07, detune: -4, filterType: 'lowpass', filterFreq: cutoff, filterQ: 0.8 });
      tone({ freq: root * 1.19 * 1.5, endFreq: root * 1.5, type: 'triangle', start: 0.13, attack: 0.1, dur: 0.42, gain: 0.03, detune: 4, filterType: 'lowpass', filterFreq: cutoff + 160 });
      if (dark) {
        tone({ freq: root * 0.6, endFreq: root * 0.5, type: 'sine', start: 0.12, attack: 0.12, dur: 0.5, gain: blackout ? 0.09 : 0.06 });
      }
      // Breath of the sigh
      noiseBurst({ pink: true, start: 0.12, dur: 0.42, attack: 0.1, gain: 0.022, filterType: 'lowpass', freq: 520, endFreq: 260, Q: 0.7 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * W10 film-vignette cold-open swell (procedural only — zero new asset requests). SFX bus: Master mute
   * silences it; the music bed ducks underneath so the cinema plate reads as a cut, not a collision.
   * 'war'    (~1.6 s): low brass fifth swell + iron girder groan + distant boom.
   * 'hunger' (~1.7 s): muted minor horn swell + hollow cooling-oven iron tick.
   * 'freeze' (~1.8 s): cold steel-horn swell over a creaking ice/iron drone + strained metal.
   */
  function playVignetteCue(tone_ = 'war') {
    if (!ready()) return false;
    const id = tone_ === 'hunger' ? 'hunger' : tone_ === 'freeze' ? 'freeze' : 'war';
    if (shouldCoalesce(`vignette:${id}`, 1500)) return false;
    try {
      duckMusic();
      if (id === 'war') {
        // Low brass fifth (A1/E2/A2) swelling up under the cut
        [55.0, 82.41, 110.0].forEach((f, idx) => {
          tone({ freq: f, endFreq: f * 1.012, type: 'sawtooth', start: 0.02 + idx * 0.03, attack: 0.55, dur: 1.55, gain: 0.07 - idx * 0.012, detune: idx % 2 ? 5 : -5, filterType: 'lowpass', filterFreq: 340 + idx * 65, filterQ: 0.9 });
        });
        // Iron girder groan
        noiseBurst({ pink: true, start: 0.1, dur: 1.1, attack: 0.4, gain: 0.05, filterType: 'bandpass', freq: 240, endFreq: 150, Q: 3.2 });
        // The frame rattles with the distant boom.
        ironKnock(0.63, 0.082, 132);
        tone({ freq: 62, endFreq: 36, type: 'sine', start: 0.62, attack: 0.004, dur: 0.85, gain: 0.22 });
        noiseBurst({ pink: true, start: 0.62, dur: 0.5, attack: 0.002, gain: 0.08, filterType: 'lowpass', freq: 700, endFreq: 140, Q: 0.8 });
      } else if (id === 'hunger') {
        // Muted minor horn swell (D2 / F2 / A2) — soft, dark, closing
        [73.42, 87.31, 110.0].forEach((f, idx) => {
          tone({ freq: f * 1.02, endFreq: f, type: 'sawtooth', start: 0.04 + idx * 0.05, attack: 0.6, dur: 1.65, gain: 0.06 - idx * 0.01, detune: idx % 2 ? 4 : -4, filterType: 'lowpass', filterFreq: 360 + idx * 60, filterQ: 0.8 });
        });
        // Hollow cooling-oven iron tick + soft door clink
        ironKnock(0.9, 0.075, 179);
        tone({ freq: 876, endFreq: 854, type: 'sine', start: 0.9, attack: 0.002, dur: 0.22, gain: 0.023 });
        noiseBurst({ pink: true, start: 1.25, dur: 0.055, attack: 0.002, gain: 0.08, freq: 1210, Q: 1.7 });
        noiseBurst({ pink: true, start: 0.05, dur: 1.4, attack: 0.5, gain: 0.02, filterType: 'lowpass', freq: 480, endFreq: 220, Q: 0.7 });
      } else {
        // Cold steel horn (E2 / B2) swell over a low ice drone
        [82.41, 123.47].forEach((f, idx) => {
          tone({ freq: f, endFreq: f * 0.994, type: 'sawtooth', start: 0.03 + idx * 0.04, attack: 0.6, dur: 1.75, gain: 0.06 - idx * 0.015, detune: idx ? 6 : -6, filterType: 'lowpass', filterFreq: 520, filterQ: 1.1 });
        });
        tone({ freq: 41.2, endFreq: 38.9, type: 'sine', start: 0.02, attack: 0.5, dur: 1.8, gain: 0.12 });
        // Creaking ice / iron, bending downward rather than chiming.
        noiseBurst({ pink: true, start: 0.35, dur: 1.15, attack: 0.26, gain: 0.085, freq: 1720, endFreq: 580, Q: 2.3 });
        tone({ freq: 735, endFreq: 652, type: 'triangle', start: 0.5, attack: 0.15, dur: 0.79, gain: 0.023, filterType: 'lowpass', filterFreq: 940 });
      }
      return true;
    } catch {
      return false;
    }
  }

  /** Ambient bed on/off (e.g. off on the Title screen). Turning it on also hushes any in-flight ice groan. */
  function setAmbienceActive(on = true) {
    const next = Boolean(on);
    silenceIceGroans();
    ambienceActive = next;
    refreshAmbience(false);
    return ambienceActive;
  }

  /** Tear down the ambient bed + ice groans (context kept; the bed rebuilds on the next unlock()). */
  function stop() {
    silenceIceGroans();
    teardownAmbienceLayers();
  }

  /** Full teardown: ambience, music loops, pending timers and the AudioContext itself. Idempotent. */
  function dispose() {
    stop();
    for (const src of musicSources.values()) {
      try {
        src.stop();
      } catch {
        // Already stopped.
      }
      try {
        src.disconnect();
      } catch {
        // Already disconnected.
      }
    }
    musicSources.clear();
    musicGains.clear();
    const c = ctx;
    ctx = null;
    master = null;
    compressor = null;
    musicBus = null;
    ambienceBus = null;
    whiteNoise = null;
    pinkNoise = null;
    sfxLoadStarted = false;
    lastTriggerMs.clear();
    if (c && c.state !== 'closed' && typeof c.close === 'function') {
      try {
        const res = c.close();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore close errors.
      }
    }
  }

  /** QA-only introspection of the ambient bed (no nodes leaked). */
  function getAmbienceState() {
    const levels = ambienceTargets();
    return {
      ready: Boolean(ambienceLayers),
      active: ambienceActive,
      season: ambienceSeason,
      audible: ambienceAudible(),
      busGain: ambienceBus ? ambienceBus.gain.value : 0,
      targets: { ...levels },
      groanScheduled: iceGroanTimer !== null,
      activeGroans: activeGroans.size,
    };
  }

  return {
    unlock,
    setMuted,
    isMuted,
    setMusicMuted,
    isMusicMuted,
    playClick,
    playLever,
    playBreech,
    playRequisitionWarn,
    playThrottle,
    playShellWhistle,
    playVolley,
    playClash,
    playCapture,
    playRailSnap,
    playLampChange,
    playHungerSigh,
    playQueue,
    playUndo,
    playHoverCue,
    playSeasonStinger,
    playVignetteCue,
    playWhistle,
    playChug,
    playRailRumble,
    playBrakeScreech,
    playBuildHammer,
    playMarchCadence,
    playFlagPlant,
    playBuild,
    playArtillery,
    playBread,
    playTrade,
    playError,
    playTelegraphClick,
    playTurnStart,
    playVictory,
    setSeason,
    setAmbienceActive,
    getAmbienceState,
    stop,
    dispose,
  };
}

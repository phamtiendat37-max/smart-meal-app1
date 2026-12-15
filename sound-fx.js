(function () {
  'use strict';

  const rootGlobal = typeof window !== 'undefined' ? window : globalThis;
  const UI = (rootGlobal.UI = rootGlobal.UI || {});

  const STORAGE_KEY = 'bsv_sound_prefs';
  const MASTER_GAIN = 0.42;

  const PRESETS = Object.freeze({
    click: Object.freeze({
      kind: 'softDrop',
      cooldown: 55
    }),
    toggleOn: Object.freeze({
      cooldown: 65,
      cutoff: 2800,
      notes: Object.freeze([
        { type: 'sine', freq: 440, endFreq: 480, delay: 0, duration: 0.042, gain: 0.13 },
        { type: 'sine', freq: 620, endFreq: 660, delay: 0.035, duration: 0.055, gain: 0.14 }
      ])
    }),
    toggleOff: Object.freeze({
      cooldown: 65,
      cutoff: 2400,
      notes: Object.freeze([
        { type: 'sine', freq: 500, endFreq: 440, delay: 0, duration: 0.042, gain: 0.12 },
        { type: 'sine', freq: 340, endFreq: 310, delay: 0.035, duration: 0.052, gain: 0.12 }
      ])
    }),
    notify: Object.freeze({
      cooldown: 250,
      cutoff: 3000,
      notes: Object.freeze([
        { type: 'sine', freq: 659.25, endFreq: 659.25, delay: 0, duration: 0.13, gain: 0.16 },
        { type: 'sine', freq: 880, endFreq: 880, delay: 0.095, duration: 0.19, gain: 0.17 }
      ])
    }),
    success: Object.freeze({
      cooldown: 280,
      cutoff: 3200,
      notes: Object.freeze([
        { type: 'sine', freq: 523.25, endFreq: 523.25, delay: 0, duration: 0.11, gain: 0.14 },
        { type: 'sine', freq: 659.25, endFreq: 659.25, delay: 0.075, duration: 0.12, gain: 0.15 },
        { type: 'sine', freq: 783.99, endFreq: 783.99, delay: 0.15, duration: 0.21, gain: 0.17 }
      ])
    }),
    chatSend: Object.freeze({
      cooldown: 90,
      cutoff: 2600,
      notes: Object.freeze([
        { type: 'triangle', freq: 450, endFreq: 610, delay: 0, duration: 0.048, gain: 0.13 }
      ])
    }),
    chatReceive: Object.freeze({
      cooldown: 220,
      cutoff: 2900,
      notes: Object.freeze([
        { type: 'sine', freq: 587.33, endFreq: 600, delay: 0, duration: 0.075, gain: 0.14 },
        { type: 'sine', freq: 783.99, endFreq: 783.99, delay: 0.065, duration: 0.13, gain: 0.15 }
      ])
    })
  });

  const CLICK_SELECTOR = [
    '.btn',
    '.nav-item',
    '.icon-btn',
    '.account-button',
    '.pill-chip',
    '.chat-chip',
    '.profile-quick-btn',
    '.notif-action-link',
    '.notif-close-btn',
    '.notif-settings-btn'
  ].join(', ');

  let audioCtx = null;
  let noiseBuffer = null;
  let enabled = readStoredEnabled();
  const lastPlayed = Object.create(null);
  const boundDocs = new WeakSet();

  function readStoredEnabled() {
    try {
      if (typeof localStorage === 'undefined') return true;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return true;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.enabled === 'boolean') return parsed.enabled;
    } catch {}
    return true;
  }

  function writeStoredEnabled(value) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled: Boolean(value) }));
      }
    } catch {}
  }

  function getPrefs() {
    return { enabled };
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    writeStoredEnabled(enabled);
    return getPrefs();
  }

  function ensureContext() {
    const Ctor = rootGlobal.AudioContext || rootGlobal.webkitAudioContext;
    if (typeof Ctor !== 'function') return null;
    try {
      if (!audioCtx) audioCtx = new Ctor();
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        const res = audioCtx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function unlock() {
    if (!enabled) return false;
    return Boolean(ensureContext());
  }

  function getNoiseBuffer(audio) {
    if (noiseBuffer && noiseBuffer.sampleRate === audio.sampleRate) return noiseBuffer;
    const length = Math.max(1, Math.floor(audio.sampleRate * 0.05));
    const buf = audio.createBuffer(1, length, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.22));
    }
    noiseBuffer = buf;
    return buf;
  }

  function synthesizeSoftDrop(audio, master) {
    const t0 = audio.currentTime + 0.002;

    // Micro filtered noise burst (8ms)
    const src = audio.createBufferSource();
    src.buffer = getNoiseBuffer(audio);
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, t0);
    filter.Q.setValueAtTime(1.2, t0);
    const noiseGain = audio.createGain();
    noiseGain.gain.setValueAtTime(0.0001, t0);
    noiseGain.gain.linearRampToValueAtTime(0.14, t0 + 0.0015);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.008);
    src.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    src.start(t0);
    src.stop(t0 + 0.018);

    // Subtle low sine thud (16ms, zero game pitch)
    const osc = audio.createOscillator();
    const thudGain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t0);
    osc.frequency.exponentialRampToValueAtTime(135, t0 + 0.016);
    thudGain.gain.setValueAtTime(0.0001, t0);
    thudGain.gain.linearRampToValueAtTime(0.14, t0 + 0.002);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.016);
    osc.connect(thudGain);
    thudGain.connect(master);
    osc.start(t0);
    osc.stop(t0 + 0.026);
  }

  function play(name) {
    if (!enabled) return false;
    if (!Object.prototype.hasOwnProperty.call(PRESETS, name)) return false;
    const preset = PRESETS[name];

    const nowMs = Date.now();
    if (nowMs - (lastPlayed[name] || 0) < preset.cooldown) return false;

    const audio = ensureContext();
    if (!audio) return false;
    lastPlayed[name] = nowMs;

    try {
      const master = audio.createGain();
      master.gain.setValueAtTime(MASTER_GAIN, audio.currentTime);
      master.connect(audio.destination);

      if (preset.kind === 'softDrop') {
        synthesizeSoftDrop(audio, master);
        return true;
      }

      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(preset.cutoff || 2800, audio.currentTime);
      filter.connect(master);

      const baseTime = audio.currentTime + 0.004;
      for (const n of preset.notes) {
        const osc = audio.createOscillator();
        const g = audio.createGain();
        const t0 = baseTime + (n.delay || 0);
        const t1 = t0 + n.duration;
        osc.type = n.type || 'sine';
        osc.frequency.setValueAtTime(n.freq, t0);
        if (n.endFreq && n.endFreq !== n.freq) {
          osc.frequency.exponentialRampToValueAtTime(n.endFreq, t1);
        }
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(n.gain, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t1);
        osc.connect(g);
        g.connect(filter);
        osc.start(t0);
        osc.stop(t1 + 0.015);
      }
      return true;
    } catch {
      return false;
    }
  }

  function isElementDisabled(el) {
    if (!el) return true;
    if (el.disabled) return true;
    if (typeof el.getAttribute === 'function' && el.getAttribute('aria-disabled') === 'true') {
      return true;
    }
    return false;
  }

  function bindGlobalInteractions(doc) {
    const targetDoc = doc || (typeof document !== 'undefined' ? document : null);
    if (!targetDoc || typeof targetDoc.addEventListener !== 'function') return;
    if (boundDocs.has(targetDoc)) return;
    boundDocs.add(targetDoc);

    targetDoc.addEventListener('pointerdown', () => unlock(), { passive: true });

    targetDoc.addEventListener('click', event => {
      const target = event && event.target;
      if (!target || typeof target.closest !== 'function') return;

      const explicit = target.closest('[data-sound]');
      if (explicit) {
        if (isElementDisabled(explicit)) return;
        const soundName = typeof explicit.getAttribute === 'function'
          ? explicit.getAttribute('data-sound')
          : explicit.dataset?.sound;
        if (soundName && soundName !== 'none') play(soundName);
        return;
      }

      // Skip clicks on labels wrapping checkbox/radio controls (handled by change event)
      if (target.closest('.settings-switch-row, .settings-choice-card, #notifications-btn')) {
        return;
      }

      const clickable = target.closest(CLICK_SELECTOR);
      if (!clickable || isElementDisabled(clickable)) return;
      play('click');
    });

    targetDoc.addEventListener('change', event => {
      const target = event && event.target;
      if (!target || isElementDisabled(target)) return;
      if (typeof target.closest === 'function') {
        const explicit = target.closest('[data-sound]');
        if (explicit && typeof explicit.getAttribute === 'function' && explicit.getAttribute('data-sound') === 'none') {
          return;
        }
      }
      if (target.type === 'checkbox') {
        // Sound switch handles its own enable/disable audio cue
        if (typeof target.getAttribute === 'function' && target.getAttribute('data-sound-toggle') !== null) {
          return;
        }
        play(target.checked ? 'toggleOn' : 'toggleOff');
      } else if (target.type === 'radio' && typeof target.closest === 'function' && target.closest('.settings-choice-card')) {
        play('toggleOn');
      }
    });
  }

  UI.sound = {
    PRESETS,
    getPrefs,
    isEnabled,
    setEnabled,
    unlock,
    play,
    bindGlobalInteractions
  };
})();

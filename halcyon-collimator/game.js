/* ============================================================================
 * G1455: HALCYON COLLIMATOR — Complete 2D HTML5 Canvas Game
 * Pure 2D Canvas, CSS, and Vanilla JavaScript (Resource Management / Optics)
 * ========================================================================== */

(() => {
  'use strict';

  // Safe polyfill for CanvasRenderingContext2D.roundRect on older browsers
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(typeof r === 'number' ? r : (r && r[0]) || 0, Math.abs(w) / 2, Math.abs(h) / 2);
      this.beginPath();
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  // --------------------------------------------------------------------------
  // Constants & Virtual Coordinate Space
  // --------------------------------------------------------------------------
  const VIRTUAL_W = 1280;
  const VIRTUAL_H = 720;
  const PLAY_TOP = 84;
  const PLAY_BOTTOM = 642;
  const STORAGE_KEY = 'halcyon_collimator_save_v1';

  const STATES = {
    MAIN_MENU: 'MAIN_MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    INSTRUCTIONS: 'INSTRUCTIONS',
    SETTINGS: 'SETTINGS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETED: 'LEVEL_COMPLETED',
    GAME_OVER: 'GAME_OVER',
    FINAL_VICTORY: 'FINAL_VICTORY'
  };

  // Exactly 5 playable levels as specified
  const LEVELS = [
    {
      id: 1,
      name: 'First Light',
      difficulty: 'Very Easy',
      description: 'Learn beam narrowing and parallel ray alignment in a calm sheltered tidepool.',
      requiredPasses: 3,
      startTime: 90,
      maxTime: 115,
      passTimeBonus: 8,
      comboTimeBonus: 2,
      startReserve: 100,
      maxReserve: 100,
      machineMaxEnergy: 100,
      energyCostScale: 0.15, // Generous beginner energy
      passiveEnergyRegen: 4.5,
      passEnergyReward: 25,
      alignThreshold: 82,
      beamCount: 1,
      apertureCount: 1,
      eddySpecs: [],
      obstructionSpecs: [],
      palette: {
        waterTop: '#052744',
        waterBottom: '#021324',
        poolGlow: 'rgba(56, 189, 248, 0.16)',
        rockDark: '#0b1e2d',
        rockEdge: '#1b4965',
        accent: '#48cae4'
      },
      poolCount: 1
    },
    {
      id: 2,
      name: 'Shifting Currents',
      difficulty: 'Easy',
      description: 'Alternate between two target apertures while timing past a slow tidepool eddy.',
      requiredPasses: 5,
      startTime: 85,
      maxTime: 110,
      passTimeBonus: 7,
      comboTimeBonus: 2,
      startReserve: 100,
      maxReserve: 100,
      machineMaxEnergy: 100,
      energyCostScale: 1.75,
      passiveEnergyRegen: 0,
      passEnergyReward: 18,
      alignThreshold: 84,
      beamCount: 1,
      apertureCount: 2,
      eddySpecs: [
        { cx: 835, cy: 365, rx: 28, ry: 125, speed: 0.75, phase: 0.3, radius: 42 }
      ],
      obstructionSpecs: [],
      palette: {
        waterTop: '#06304c',
        waterBottom: '#021629',
        poolGlow: 'rgba(46, 196, 182, 0.16)',
        rockDark: '#0d2233',
        rockEdge: '#1d566e',
        accent: '#2ec4b6'
      },
      poolCount: 2
    },
    {
      id: 3,
      name: 'Dual Refraction',
      difficulty: 'Medium',
      description: 'Operate two independent collimator machines across dual channels with active eddies.',
      requiredPasses: 7,
      startTime: 90,
      maxTime: 115,
      passTimeBonus: 6,
      comboTimeBonus: 1.8,
      startReserve: 100,
      maxReserve: 100,
      machineMaxEnergy: 100,
      energyCostScale: 2.05,
      passiveEnergyRegen: 0,
      passEnergyReward: 18,
      alignThreshold: 85,
      beamCount: 2,
      apertureCount: 2,
      eddySpecs: [
        { cx: 820, cy: 245, rx: 40, ry: 78, speed: 1.05, phase: 0.2, radius: 40 },
        { cx: 885, cy: 485, rx: 64, ry: 68, speed: 1.25, phase: 2.1, radius: 38 }
      ],
      obstructionSpecs: [],
      palette: {
        waterTop: '#052c52',
        waterBottom: '#021226',
        poolGlow: 'rgba(0, 180, 216, 0.18)',
        rockDark: '#0c1f36',
        rockEdge: '#22577a',
        accent: '#00b4d8'
      },
      poolCount: 2
    },
    {
      id: 4,
      name: 'Moon-Tide Interference',
      difficulty: 'Hard',
      description: 'Navigate three apertures, fast moon-tide eddies, and periodic tidal route barriers.',
      requiredPasses: 9,
      startTime: 85,
      maxTime: 110,
      passTimeBonus: 5.5,
      comboTimeBonus: 1.6,
      startReserve: 88,
      maxReserve: 88,
      machineMaxEnergy: 88,
      energyCostScale: 2.25,
      passiveEnergyRegen: 0,
      passEnergyReward: 17,
      alignThreshold: 85,
      beamCount: 3,
      apertureCount: 3,
      eddySpecs: [
        { cx: 790, cy: 205, rx: 46, ry: 55, speed: 1.45, phase: 0.4, radius: 36 },
        { cx: 865, cy: 365, rx: 58, ry: 85, speed: 1.65, phase: 1.9, radius: 38 },
        { cx: 930, cy: 525, rx: 52, ry: 58, speed: 1.55, phase: 3.4, radius: 36 }
      ],
      obstructionSpecs: [
        { x: 735, y: 315, width: 28, height: 108, cycle: 9.5, activeDuration: 2.8, warnDuration: 1.6, phase: 2.0 }
      ],
      palette: {
        waterTop: '#07244d',
        waterBottom: '#020f24',
        poolGlow: 'rgba(100, 223, 223, 0.17)',
        rockDark: '#0f1b33',
        rockEdge: '#274c77',
        accent: '#64dfdf'
      },
      poolCount: 3
    },
    {
      id: 5,
      name: 'Halcyon Convergence',
      difficulty: 'Very Hard',
      description: 'Master all three interconnected laboratory collimators under intense receding moon-tides.',
      requiredPasses: 12,
      startTime: 85,
      maxTime: 108,
      passTimeBonus: 5,
      comboTimeBonus: 1.5,
      startReserve: 82,
      maxReserve: 82,
      machineMaxEnergy: 82,
      energyCostScale: 2.35,
      passiveEnergyRegen: 0,
      passEnergyReward: 16,
      alignThreshold: 87,
      beamCount: 3,
      apertureCount: 3,
      eddySpecs: [
        { cx: 785, cy: 195, rx: 55, ry: 54, speed: 1.75, phase: 0.0, radius: 36, compound: true },
        { cx: 860, cy: 365, rx: 72, ry: 94, speed: 1.9, phase: 1.5, radius: 38, compound: true },
        { cx: 935, cy: 530, rx: 58, ry: 55, speed: 1.82, phase: 3.1, radius: 35, compound: true },
        { cx: 690, cy: 365, rx: 35, ry: 170, speed: 1.15, phase: 4.5, radius: 32, compound: false }
      ],
      obstructionSpecs: [
        { x: 725, y: 150, width: 26, height: 96, cycle: 8.8, activeDuration: 2.5, warnDuration: 1.5, phase: 1.0 },
        { x: 725, y: 478, width: 26, height: 96, cycle: 8.8, activeDuration: 2.5, warnDuration: 1.5, phase: 5.4 }
      ],
      palette: {
        waterTop: '#081f4a',
        waterBottom: '#020b1e',
        poolGlow: 'rgba(144, 224, 239, 0.2)',
        rockDark: '#101935',
        rockEdge: '#3a6ea5',
        accent: '#ffd166'
      },
      poolCount: 3
    }
  ];

  // --------------------------------------------------------------------------
  // Persistence & Settings
  // --------------------------------------------------------------------------
  function loadSaveData() {
    const defaults = {
      unlockedLevel: 1,
      completedLevels: {},
      bestScores: {},
      settings: {
        sfxVolume: 0.8,
        musicVolume: 0.55,
        muted: false
      }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(5, Number(parsed.unlockedLevel) || 1)),
        completedLevels: parsed.completedLevels && typeof parsed.completedLevels === 'object' ? parsed.completedLevels : {},
        bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
        settings: {
          sfxVolume: typeof parsed.settings?.sfxVolume === 'number' ? parsed.settings.sfxVolume : 0.8,
          musicVolume: typeof parsed.settings?.musicVolume === 'number' ? parsed.settings.musicVolume : 0.55,
          muted: Boolean(parsed.settings?.muted)
        }
      };
    } catch {
      return defaults;
    }
  }

  function persistSaveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage unavailable (private browsing / sandbox) — fail gracefully
    }
  }

  // --------------------------------------------------------------------------
  // Procedural Web Audio Engine (Safe even if audio assets or WebAudio absent)
  // --------------------------------------------------------------------------
  class SoundEngine {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.ambientStarted = false;
      this.lastTickAt = 0;
      this.lastWarnAt = 0;
    }

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return true;
      }
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.ctx.destination);
        this.musicGain.connect(this.ctx.destination);
        this.syncVolumes();
        this.startAmbient();
        return true;
      } catch {
        return false;
      }
    }

    syncVolumes() {
      if (!this.ctx) return;
      const muteMul = this.settings.muted ? 0 : 1;
      this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * muteMul * 0.45, this.ctx.currentTime, 0.03);
      this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * muteMul * 0.16, this.ctx.currentTime, 0.05);
    }

    startAmbient() {
      if (!this.ctx || this.ambientStarted) return;
      this.ambientStarted = true;
      try {
        // Gentle oceanic pad (two detuned sine drones + slow LFO)
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.value = 110;
        osc2.type = 'triangle';
        osc2.frequency.value = 164.81;

        filter.type = 'lowpass';
        filter.frequency.value = 320;

        lfo.type = 'sine';
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 130;

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(this.musicGain);

        osc1.start();
        osc2.start();
        lfo.start();
      } catch {
        // Ignore audio setup errors
      }
    }

    playTone(freq, duration, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
      if (this.settings.muted || !this.ensureContext()) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch {
        // Ignore transient WebAudio errors
      }
    }

    playButton() {
      this.playTone(540, 0.07, 'sine', 0.22, 740);
    }

    playBeamActivate() {
      this.playTone(320, 0.18, 'triangle', 0.2, 640);
    }

    playNodeAdjust() {
      const now = performance.now();
      if (now - this.lastTickAt < 55) return;
      this.lastTickAt = now;
      this.playTone(430, 0.035, 'sine', 0.09, 460);
    }

    playSuccessPass(combo) {
      const base = 440 + Math.min(combo, 6) * 45;
      this.playTone(base, 0.18, 'sine', 0.28);
      this.playTone(base * 1.25, 0.22, 'triangle', 0.24, null, 0.06);
      this.playTone(base * 1.5, 0.28, 'sine', 0.22, null, 0.12);
    }

    playCombo(combo) {
      if (combo < 2) return;
      const root = 523.25 + Math.min(combo, 5) * 35;
      this.playTone(root, 0.16, 'triangle', 0.22, null, 0.16);
      this.playTone(root * 1.5, 0.24, 'sine', 0.22, null, 0.23);
    }

    playFail() {
      this.playTone(210, 0.22, 'sawtooth', 0.18, 130);
      this.playTone(155, 0.24, 'triangle', 0.18, 105, 0.07);
    }

    playEddyBlock() {
      const now = performance.now();
      if (now - this.lastWarnAt < 350) return;
      this.lastWarnAt = now;
      this.playTone(190, 0.2, 'sine', 0.22, 110);
    }

    playEnergyLow() {
      const now = performance.now();
      if (now - this.lastWarnAt < 1200) return;
      this.lastWarnAt = now;
      this.playTone(280, 0.12, 'square', 0.11, 240);
    }

    playLevelComplete() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone(f, 0.28, 'triangle', 0.24, null, idx * 0.09);
      });
    }

    playGameOver() {
      [340, 290, 220, 165].forEach((f, idx) => {
        this.playTone(f, 0.26, 'sawtooth', 0.14, f * 0.9, idx * 0.12);
      });
    }

    playVictory() {
      [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((f, idx) => {
        this.playTone(f, 0.45, 'triangle', 0.24, null, idx * 0.1);
      });
    }
  }

  // --------------------------------------------------------------------------
  // Geometry & Math Utilities
  // --------------------------------------------------------------------------
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  // Returns parameter t in [0, 1] of first intersection with circle, or null
  function segmentCircleHit(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const fx = x1 - cx;
    const fy = y1 - cy;
    const a = dx * dx + dy * dy;
    if (a < 1e-6) return null;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    let disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const t1 = (-b - disc) / (2 * a);
    const t2 = (-b + disc) / (2 * a);
    if (t1 >= 0 && t1 <= 1) return t1;
    if (t2 >= 0 && t2 <= 1) return t2;
    return null;
  }

  // Returns parameter t in [0, 1] of first intersection with AABB, or null
  function segmentRectHit(x1, y1, x2, y2, rx, ry, rw, rh) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (x1 < rx || x1 > rx + rw) return null;
    } else {
      const invD = 1 / dx;
      let t1 = (rx - x1) * invD;
      let t2 = (rx + rw - x1) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    if (Math.abs(dy) < 1e-6) {
      if (y1 < ry || y1 > ry + rh) return null;
    } else {
      const invD = 1 / dy;
      let t1 = (ry - y1) * invD;
      let t2 = (ry + rh - y1) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    return tmin;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // --------------------------------------------------------------------------
  // Main Game Controller
  // --------------------------------------------------------------------------
  class HalcyonGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.saveData = loadSaveData();
      this.sound = new SoundEngine(this.saveData.settings);

      this.state = STATES.MAIN_MENU;
      this.prevOverlayReturnState = STATES.MAIN_MENU;
      this.currentLevelIndex = 0;

      // Responsive canvas mapping
      this.view = { scale: 1, offsetX: 0, offsetY: 0, width: window.innerWidth, height: window.innerHeight };

      // Ambient background particles & sea plants (strictly 2D)
      this.bgParticles = [];
      this.causticRibbons = [];
      this.seaPlants = [];
      this.fxParticles = [];
      this.floatingLabels = [];
      this.toasts = [];

      // Active gameplay runtime state
      this.level = null;
      this.beams = [];
      this.eddies = [];
      this.obstructions = [];
      this.selectedNodeFlatIndex = 0;
      this.hoveredNode = null;
      this.draggingNode = null;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.dragStartVal = 0;
      this.keysDown = new Set();

      this.timeRemaining = 90;
      this.reserveEnergy = 100;
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.passesCompleted = 0;
      this.totalAttempts = 0;
      this.accuracySamples = [];
      this.zeroEnergyGraceTimer = 0;
      this.victoryCelebrationTimer = 0;
      this.globalTime = 0;
      this.lastFrameTime = performance.now();

      this.cacheDOM();
      this.initBackgroundDecor();
      this.bindEvents();
      this.resizeCanvas();
      this.syncAudioUI();
      this.updateMenuSummary();
      this.setState(STATES.MAIN_MENU);

      requestAnimationFrame((ts) => this.loop(ts));
    }

    cacheDOM() {
      this.dom = {
        hudTop: document.getElementById('hud-top'),
        hudBottom: document.getElementById('hud-bottom'),
        hudBanner: document.getElementById('hud-banner-layer'),
        hudLevelName: document.getElementById('hud-level-name'),
        hudPassesText: document.getElementById('hud-passes-text'),
        hudPassesFill: document.getElementById('hud-passes-fill'),
        hudTimerBox: document.getElementById('hud-timer-box'),
        hudTimer: document.getElementById('hud-timer'),
        hudEnergyBox: document.getElementById('hud-energy-box'),
        hudEnergyText: document.getElementById('hud-energy-text'),
        hudEnergyFill: document.getElementById('hud-energy-fill'),
        hudComboBox: document.getElementById('hud-combo-box'),
        hudCombo: document.getElementById('hud-combo'),
        hudScore: document.getElementById('hud-score'),
        hudSoundIcon: document.getElementById('hud-sound-icon'),
        hudAlignDot: document.getElementById('hud-align-dot'),
        hudAlignStatus: document.getElementById('hud-align-status'),
        hudAccuracy: document.getElementById('hud-accuracy'),
        hudApertureStatus: document.getElementById('hud-aperture-status'),
        btnPulse: document.getElementById('btn-pulse'),

        screens: {
          [STATES.MAIN_MENU]: document.getElementById('screen-menu'),
          [STATES.LEVEL_SELECT]: document.getElementById('screen-levels'),
          [STATES.INSTRUCTIONS]: document.getElementById('screen-instructions'),
          [STATES.SETTINGS]: document.getElementById('screen-settings'),
          [STATES.PAUSED]: document.getElementById('screen-pause'),
          [STATES.LEVEL_COMPLETED]: document.getElementById('screen-level-complete'),
          [STATES.GAME_OVER]: document.getElementById('screen-gameover'),
          [STATES.FINAL_VICTORY]: document.getElementById('screen-victory')
        },

        menuSoundLabel: document.getElementById('menu-sound-label'),
        menuProgressSummary: document.getElementById('menu-progress-summary'),
        levelGrid: document.getElementById('level-grid'),
        sliderSfx: document.getElementById('slider-sfx'),
        sliderMusic: document.getElementById('slider-music'),
        valSfx: document.getElementById('val-sfx'),
        valMusic: document.getElementById('val-music'),
        btnSettingsMute: document.getElementById('btn-settings-mute'),
        pauseSubtitle: document.getElementById('pause-level-subtitle'),
        completeLevelName: document.getElementById('complete-level-name'),
        completeStats: document.getElementById('complete-stats'),
        btnNextLevel: document.getElementById('btn-next-level'),
        gameoverReason: document.getElementById('gameover-reason'),
        gameoverStats: document.getElementById('gameover-stats'),
        victoryStats: document.getElementById('victory-stats')
      };
    }

    initBackgroundDecor() {
      this.bgParticles = [];
      for (let i = 0; i < 64; i++) {
        this.bgParticles.push({
          x: Math.random() * VIRTUAL_W,
          y: Math.random() * VIRTUAL_H,
          r: 1.2 + Math.random() * 2.8,
          vy: -6 - Math.random() * 14,
          vx: (Math.random() - 0.5) * 8,
          alpha: 0.2 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2
        });
      }

      this.causticRibbons = [];
      for (let i = 0; i < 7; i++) {
        this.causticRibbons.push({
          y: 95 + i * 85,
          amp: 10 + Math.random() * 12,
          freq: 0.004 + Math.random() * 0.003,
          speed: 0.35 + Math.random() * 0.3,
          phase: Math.random() * Math.PI * 2
        });
      }

      this.seaPlants = [];
      const plantAnchors = [
        { x: 48, y: 635 }, { x: 95, y: 642 }, { x: 185, y: 648 },
        { x: 340, y: 650 }, { x: 1050, y: 645 }, { x: 1175, y: 640 },
        { x: 1225, y: 634 }, { x: 64, y: 125 }, { x: 1210, y: 128 }
      ];
      plantAnchors.forEach((p, idx) => {
        this.seaPlants.push({
          x: p.x,
          y: p.y,
          blades: 3 + (idx % 3),
          height: 36 + (idx % 4) * 12,
          topAnchor: p.y < 200,
          phase: idx * 0.9
        });
      });
    }

    bindEvents() {
      window.addEventListener('resize', () => this.resizeCanvas());

      // Main Menu Buttons
      document.getElementById('btn-play').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(0);
      });
      document.getElementById('btn-level-select').addEventListener('click', () => {
        this.sound.playButton();
        this.renderLevelSelect();
        this.setState(STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-instructions').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.INSTRUCTIONS);
      });
      document.getElementById('btn-settings').addEventListener('click', () => {
        this.sound.playButton();
        this.prevOverlayReturnState = STATES.MAIN_MENU;
        this.setState(STATES.SETTINGS);
      });
      document.getElementById('btn-menu-sound').addEventListener('click', () => {
        this.toggleMute();
      });

      // Back Buttons
      document.getElementById('btn-levels-back').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.MAIN_MENU);
      });
      document.getElementById('btn-instructions-back').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.MAIN_MENU);
      });
      document.getElementById('btn-settings-back').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(this.prevOverlayReturnState);
      });

      // Settings Controls
      this.dom.sliderSfx.addEventListener('input', (e) => {
        this.saveData.settings.sfxVolume = Number(e.target.value) / 100;
        this.sound.syncVolumes();
        this.syncAudioUI();
        persistSaveData(this.saveData);
      });
      this.dom.sliderMusic.addEventListener('input', (e) => {
        this.saveData.settings.musicVolume = Number(e.target.value) / 100;
        this.sound.syncVolumes();
        this.syncAudioUI();
        persistSaveData(this.saveData);
      });
      this.dom.btnSettingsMute.addEventListener('click', () => this.toggleMute());
      document.getElementById('btn-reset-progress').addEventListener('click', () => {
        this.sound.playButton();
        this.saveData.unlockedLevel = 1;
        this.saveData.completedLevels = {};
        this.saveData.bestScores = {};
        persistSaveData(this.saveData);
        this.updateMenuSummary();
        this.renderLevelSelect();
        this.pushToast('Progress Reset', 'normal');
      });

      // HUD Buttons
      document.getElementById('btn-hud-sound').addEventListener('click', () => this.toggleMute());
      document.getElementById('btn-hud-pause').addEventListener('click', () => {
        if (this.state === STATES.PLAYING) {
          this.sound.playButton();
          this.pauseGame();
        }
      });
      this.dom.btnPulse.addEventListener('click', () => {
        if (this.state === STATES.PLAYING && this.victoryCelebrationTimer <= 0) {
          this.fireCollimationPulse();
        }
      });

      // Pause Overlay
      document.getElementById('btn-resume').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.PLAYING);
      });
      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(this.currentLevelIndex);
      });
      document.getElementById('btn-pause-settings').addEventListener('click', () => {
        this.sound.playButton();
        this.prevOverlayReturnState = STATES.PAUSED;
        this.setState(STATES.SETTINGS);
      });
      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.MAIN_MENU);
      });

      // Level Completed Overlay
      this.dom.btnNextLevel.addEventListener('click', () => {
        this.sound.playButton();
        if (this.currentLevelIndex + 1 < LEVELS.length) {
          this.startLevel(this.currentLevelIndex + 1);
        } else {
          this.setState(STATES.FINAL_VICTORY);
        }
      });
      document.getElementById('btn-complete-replay').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(this.currentLevelIndex);
      });
      document.getElementById('btn-complete-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.MAIN_MENU);
      });

      // Game Over Overlay
      document.getElementById('btn-gameover-restart').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(this.currentLevelIndex);
      });
      document.getElementById('btn-gameover-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.MAIN_MENU);
      });

      // Final Victory Overlay
      document.getElementById('btn-victory-levels').addEventListener('click', () => {
        this.sound.playButton();
        this.renderLevelSelect();
        this.setState(STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-victory-replay').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(4);
      });
      document.getElementById('btn-victory-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.setState(STATES.MAIN_MENU);
      });

      // Canvas Pointer Controls
      this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
      window.addEventListener('pointermove', (e) => this.onPointerMove(e));
      window.addEventListener('pointerup', () => this.onPointerUp());
      this.canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });

      // Keyboard Controls
      window.addEventListener('keydown', (e) => this.onKeyDown(e));
      window.addEventListener('keyup', (e) => this.keysDown.delete(e.code));
    }

    resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = Math.min(w / VIRTUAL_W, h / VIRTUAL_H);
      const offsetX = (w - VIRTUAL_W * scale) * 0.5;
      const offsetY = (h - VIRTUAL_H * scale) * 0.5;
      this.view = { scale, offsetX, offsetY, width: w, height: h };
    }

    clientToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = (clientX - rect.left - this.view.offsetX) / this.view.scale;
      const y = (clientY - rect.top - this.view.offsetY) / this.view.scale;
      return { x, y };
    }

    // ------------------------------------------------------------------------
    // State Management & Menus
    // ------------------------------------------------------------------------
    setState(nextState) {
      this.state = nextState;
      Object.values(this.dom.screens).forEach((el) => el.classList.add('hidden'));
      if (this.dom.screens[nextState]) {
        this.dom.screens[nextState].classList.remove('hidden');
      }

      const inPlay = nextState === STATES.PLAYING || nextState === STATES.PAUSED;
      this.dom.hudTop.classList.toggle('hidden', !inPlay);
      this.dom.hudBottom.classList.toggle('hidden', !inPlay);
      this.dom.hudBanner.classList.toggle('hidden', nextState !== STATES.PLAYING);

      if (nextState === STATES.MAIN_MENU) {
        this.updateMenuSummary();
      }
    }

    pauseGame() {
      if (this.state !== STATES.PLAYING || this.victoryCelebrationTimer > 0) return;
      this.dom.pauseSubtitle.textContent = `Level ${this.level.id} · ${this.level.name} (${this.level.difficulty})`;
      this.setState(STATES.PAUSED);
    }

    toggleMute() {
      this.saveData.settings.muted = !this.saveData.settings.muted;
      this.sound.ensureContext();
      this.sound.syncVolumes();
      if (!this.saveData.settings.muted) {
        this.sound.playButton();
      }
      persistSaveData(this.saveData);
      this.syncAudioUI();
    }

    syncAudioUI() {
      const s = this.saveData.settings;
      this.dom.sliderSfx.value = Math.round(s.sfxVolume * 100);
      this.dom.sliderMusic.value = Math.round(s.musicVolume * 100);
      this.dom.valSfx.textContent = `${Math.round(s.sfxVolume * 100)}%`;
      this.dom.valMusic.textContent = `${Math.round(s.musicVolume * 100)}%`;
      const label = s.muted ? 'SOUND: OFF' : 'SOUND: ON';
      this.dom.menuSoundLabel.textContent = `${s.muted ? '🔇' : '🔊'} ${label}`;
      this.dom.btnSettingsMute.textContent = label;
      this.dom.hudSoundIcon.textContent = s.muted ? '🔇' : '🔊';
    }

    updateMenuSummary() {
      const completedCount = Object.keys(this.saveData.completedLevels).filter((k) => this.saveData.completedLevels[k]).length;
      this.dom.menuProgressSummary.textContent = `${completedCount} / 5 Sectors Stabilized`;
    }

    renderLevelSelect() {
      const grid = this.dom.levelGrid;
      grid.innerHTML = '';

      LEVELS.forEach((lvl, idx) => {
        const unlocked = lvl.id <= this.saveData.unlockedLevel;
        const completed = Boolean(this.saveData.completedLevels[lvl.id]);
        const best = this.saveData.bestScores[lvl.id] || 0;

        const card = document.createElement('div');
        card.className = `level-card ${unlocked ? 'unlocked' : 'locked'}`;

        const badgeClass = completed ? 'completed' : unlocked ? '' : 'locked';
        const badgeText = completed ? '✓ COMPLETED' : unlocked ? 'UNLOCKED' : '🔒 LOCKED';

        card.innerHTML = `
          <div class="level-card-top">
            <span>SECTOR 0${lvl.id} · ${lvl.difficulty}</span>
            <span class="level-badge ${badgeClass}">${badgeText}</span>
          </div>
          <h3>${lvl.name}</h3>
          <p>${lvl.description}</p>
          <div class="level-meta">
            <span>Goal: ${lvl.requiredPasses} Passes</span>
            <span class="mono">Best: ${best.toLocaleString()}</span>
          </div>
        `;

        const btn = document.createElement('button');
        btn.className = `btn btn-sm ${unlocked ? 'btn-primary' : 'btn-ghost'}`;
        btn.disabled = !unlocked;
        btn.textContent = unlocked ? (completed ? 'Replay Sector' : 'Deploy Machine') : 'Locked';
        btn.addEventListener('click', () => {
          if (!unlocked) return;
          this.sound.playButton();
          this.startLevel(idx);
        });
        card.appendChild(btn);
        grid.appendChild(card);
      });
    }

    // ------------------------------------------------------------------------
    // Level Initialization & Reset
    // ------------------------------------------------------------------------
    startLevel(index) {
      this.sound.ensureContext();
      this.currentLevelIndex = clamp(index, 0, LEVELS.length - 1);
      const lvl = LEVELS[this.currentLevelIndex];
      this.level = lvl;

      this.timeRemaining = lvl.startTime;
      this.reserveEnergy = lvl.startReserve;
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.passesCompleted = 0;
      this.totalAttempts = 0;
      this.accuracySamples = [];
      this.zeroEnergyGraceTimer = 0;
      this.victoryCelebrationTimer = 0;
      this.selectedNodeFlatIndex = 0;
      this.hoveredNode = null;
      this.draggingNode = null;
      this.fxParticles = [];
      this.floatingLabels = [];
      this.dom.hudBanner.innerHTML = '';

      this.buildLevelEntities(lvl);
      this.evaluateBeams(0);
      this.updateHUD();
      this.setState(STATES.PLAYING);
      this.sound.playBeamActivate();
      this.pushToast(`SECTOR 0${lvl.id}: ${lvl.name.toUpperCase()}`, 'normal');
    }

    buildLevelEntities(lvl) {
      this.beams = [];
      this.eddies = [];
      this.obstructions = [];

      // Channel Y positions evenly spaced inside [PLAY_TOP, PLAY_BOTTOM]
      const layouts = {
        1: [360],
        2: [240, 480],
        3: [195, 362, 528]
      };
      const yChannels = layouts[lvl.beamCount];

      const systemLabels = ['α', 'β', 'γ'];
      for (let s = 0; s < lvl.beamCount; s++) {
        const baseY = yChannels[s];
        const emitterX = 148;
        const n1X = 335;
        const n2X = 560;
        const targetX = 1105;

        const targetFocus = 0.35 + ((s * 0.23 + lvl.id * 0.11) % 0.4);
        const startFocus = clamp(targetFocus + (s % 2 === 0 ? -0.26 : 0.28), 0.1, 0.9);

        // Apertures for this beam system
        const apertures = [];
        if (lvl.id === 2) {
          // Level 2 has 2 target alignment opportunities for 1 beam!
          apertures.push({
            id: 'A',
            x: targetX,
            y: 245,
            radius: 28,
            active: true,
            flash: 0
          });
          apertures.push({
            id: 'B',
            x: targetX,
            y: 475,
            radius: 28,
            active: false,
            flash: 0
          });
        } else {
          apertures.push({
            id: systemLabels[s],
            x: targetX,
            y: baseY,
            radius: lvl.id === 1 ? 30 : lvl.id >= 4 ? 25 : 27,
            active: true,
            flash: 0
          });
        }

        const activeAp = apertures.find((a) => a.active);
        const idealSteer = this.computeIdealSteerValue(n2X, baseY, activeAp.x, activeAp.y);
        const startSteer = clamp(idealSteer + (s % 2 === 0 ? 0.24 : -0.22), 0.1, 0.9);

        this.beams.push({
          index: s,
          label: systemLabels[s],
          emitter: { x: emitterX, y: baseY },
          energy: lvl.machineMaxEnergy,
          maxEnergy: lvl.machineMaxEnergy,
          node1: {
            systemIndex: s,
            kind: 'focus',
            name: `Node ${s * 2 + 1} (Focus)`,
            x: n1X,
            y: baseY,
            value: startFocus,
            target: targetFocus,
            radius: 24
          },
          node2: {
            systemIndex: s,
            kind: 'steer',
            name: `Node ${s * 2 + 2} (Steer)`,
            x: n2X,
            baseY: baseY,
            y: baseY + (startSteer - 0.5) * 34,
            value: startSteer,
            railSpan: 34,
            radius: 24
          },
          apertures,
          rays: [],
          parallelism: 0,
          aimAccuracy: 0,
          accuracy: 0,
          status: 'MISALIGNED',
          obstructed: false,
          eddyApproaching: false,
          chargeProgress: 0,
          pulseFlash: 0,
          passCooldown: 0
        });
      }

      lvl.eddySpecs.forEach((spec, idx) => {
        this.eddies.push({
          ...spec,
          id: idx,
          x: spec.cx,
          y: spec.cy,
          t: spec.phase,
          spin: 0,
          alertLevel: 0
        });
      });

      lvl.obstructionSpecs.forEach((spec) => {
        this.obstructions.push({
          ...spec,
          timer: spec.phase,
          state: 'OPEN', // OPEN | WARNING | BLOCKED
          intensity: 0
        });
      });
    }

    computeIdealSteerValue(n2X, baseY, targetX, targetY) {
      // Solve steerAngle so ray hits targetY cleanly
      const dx = targetX - n2X;
      // Approximate inverse of y2 + tan(steer)*dx = targetY where steer = (val - 0.5)*0.68
      let bestVal = 0.5;
      let bestErr = Infinity;
      for (let v = 0.05; v <= 0.95; v += 0.005) {
        const y2 = baseY + (v - 0.5) * 34;
        const steerAngle = (v - 0.5) * 0.68;
        const hitY = y2 + Math.tan(steerAngle) * dx;
        const err = Math.abs(hitY - targetY);
        if (err < bestErr) {
          bestErr = err;
          bestVal = v;
        }
      }
      return bestVal;
    }

    getFlatNodes() {
      const list = [];
      this.beams.forEach((b) => {
        list.push(b.node1, b.node2);
      });
      return list;
    }

    // ------------------------------------------------------------------------
    // Input Handling (Mouse Drag, Wheel, Keyboard)
    // ------------------------------------------------------------------------
    onPointerDown(e) {
      this.sound.ensureContext();
      if (this.state !== STATES.PLAYING || this.victoryCelebrationTimer > 0) return;
      const pt = this.clientToWorld(e.clientX, e.clientY);

      const nodes = this.getFlatNodes();
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const dist = Math.hypot(pt.x - n.x, pt.y - n.y);
        if (dist <= n.radius + 14) {
          this.selectedNodeFlatIndex = i;
          this.draggingNode = n;
          this.dragStartX = pt.x;
          this.dragStartY = pt.y;
          this.dragStartVal = n.value;
          this.canvas.style.cursor = 'grabbing';
          this.sound.playButton();
          return;
        }
      }
    }

    onPointerMove(e) {
      if (this.state !== STATES.PLAYING) return;
      const pt = this.clientToWorld(e.clientX, e.clientY);

      if (this.draggingNode) {
        const dx = pt.x - this.dragStartX;
        const dy = pt.y - this.dragStartY;
        const dragDelta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
        const nextVal = clamp(this.dragStartVal + dragDelta / 170, 0, 1);
        const delta = nextVal - this.draggingNode.value;
        this.applyNodeAdjustment(this.draggingNode, delta);
        return;
      }

      const nodes = this.getFlatNodes();
      let found = null;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (Math.hypot(pt.x - n.x, pt.y - n.y) <= n.radius + 12) {
          found = n;
          break;
        }
      }
      this.hoveredNode = found;
      this.canvas.style.cursor = found ? 'grab' : 'default';
    }

    onPointerUp() {
      if (this.draggingNode) {
        this.draggingNode = null;
        this.canvas.style.cursor = this.hoveredNode ? 'grab' : 'default';
      }
    }

    onWheel(e) {
      if (this.state !== STATES.PLAYING || this.victoryCelebrationTimer > 0) return;
      e.preventDefault();
      const nodes = this.getFlatNodes();
      const targetNode = this.hoveredNode || nodes[this.selectedNodeFlatIndex];
      if (!targetNode) return;
      const step = (e.deltaY > 0 ? 1 : -1) * (e.shiftKey ? 0.012 : 0.032);
      this.applyNodeAdjustment(targetNode, step);
    }

    onKeyDown(e) {
      this.sound.ensureContext();
      this.keysDown.add(e.code);

      if (e.code === 'KeyM') {
        this.toggleMute();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === STATES.PLAYING) {
          this.pauseGame();
        } else if (this.state === STATES.PAUSED) {
          this.sound.playButton();
          this.setState(STATES.PLAYING);
        }
        return;
      }

      if (this.state !== STATES.PLAYING || this.victoryCelebrationTimer > 0) return;

      const nodes = this.getFlatNodes();
      if (e.code === 'Tab' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this.selectedNodeFlatIndex = (this.selectedNodeFlatIndex + 1) % nodes.length;
        this.sound.playButton();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this.selectedNodeFlatIndex = (this.selectedNodeFlatIndex - 1 + nodes.length) % nodes.length;
        this.sound.playButton();
      } else if (e.code.startsWith('Digit')) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        if (idx >= 0 && idx < nodes.length) {
          this.selectedNodeFlatIndex = idx;
          this.sound.playButton();
        }
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.fireCollimationPulse();
      }
    }

    applyNodeAdjustment(node, delta) {
      if (Math.abs(delta) < 1e-5) return false;
      const beam = this.beams[node.systemIndex];
      const clampedNext = clamp(node.value + delta, 0, 1);
      const actualDelta = Math.abs(clampedNext - node.value);
      if (actualDelta < 1e-5) return false;

      // Energy cost proportional to movement distance
      const energyCost = actualDelta * 14 * this.level.energyCostScale;
      const availablePool = beam.energy + this.reserveEnergy * 0.5;
      if (this.level.id > 1 && availablePool < energyCost) {
        this.sound.playEnergyLow();
        this.pushToast('INSUFFICIENT ENERGY!', 'warn');
        return false;
      }

      node.value = clampedNext;
      if (node.kind === 'steer') {
        node.y = node.baseY + (node.value - 0.5) * node.railSpan;
      }

      // Deduct from machine capacitor first, then reserve
      if (beam.energy >= energyCost) {
        beam.energy -= energyCost;
      } else {
        const rem = energyCost - beam.energy;
        beam.energy = 0;
        this.reserveEnergy = Math.max(0, this.reserveEnergy - rem * 1.15);
      }
      this.reserveEnergy = Math.max(0, this.reserveEnergy - energyCost * 0.35);

      this.sound.playNodeAdjust();
      return true;
    }

    // ------------------------------------------------------------------------
    // Core Physics: Parallel Ray Tracing, Collision & Alignment Scoring
    // ------------------------------------------------------------------------
    evaluateBeams(dt) {
      for (const beam of this.beams) {
        if (beam.passCooldown > 0) {
          beam.passCooldown = Math.max(0, beam.passCooldown - dt);
        }
        beam.pulseFlash = Math.max(0, beam.pulseFlash - dt * 2.5);
        beam.apertures.forEach((ap) => {
          ap.flash = Math.max(0, ap.flash - dt * 2.2);
        });

        const activeAp = beam.apertures.find((a) => a.active) || beam.apertures[0];
        const focusError = beam.node1.value - beam.node1.target;
        const steerAngle = (beam.node2.value - 0.5) * 0.68;
        beam.node2.y = beam.node2.baseY + (beam.node2.value - 0.5) * beam.node2.railSpan;

        const rays = [];
        let raysInsideAperture = 0;
        let blockedInnerRays = 0;
        let eddyNear = false;

        for (let i = -2; i <= 2; i++) {
          const sx = beam.emitter.x + 28;
          const sy = beam.emitter.y + i * 3.5;

          const n1x = beam.node1.x;
          const n1y = beam.node1.y + i * 14;

          const n2x = beam.node2.x;
          const spreadFactor = 8.5 + Math.abs(focusError) * 14;
          const n2y = beam.node2.y + i * spreadFactor;

          const divSlope = i * (-focusError) * 0.38;
          const outSlope = Math.tan(steerAngle) + divSlope;
          const endX = activeAp.x;
          const endY = n2y + outSlope * (endX - n2x);

          // Check eddy proximity to corridor
          for (const eddy of this.eddies) {
            const d23 = pointToSegmentDist(eddy.x, eddy.y, n2x, n2y, endX, endY);
            const d12 = pointToSegmentDist(eddy.x, eddy.y, n1x, n1y, n2x, n2y);
            const minDist = Math.min(d12, d23);
            if (minDist < eddy.radius + 54) {
              eddyNear = true;
              eddy.alertLevel = Math.max(eddy.alertLevel, clamp(1 - (minDist - eddy.radius) / 54, 0, 1));
            }
          }

          // Segment collision tests (Emitter->N1, N1->N2, N2->Target)
          const seg1 = this.traceSegment(sx, sy, n1x, n1y);
          const seg2 = seg1.hit ? null : this.traceSegment(n1x, n1y, n2x, n2y);
          const seg3 = (seg1.hit || (seg2 && seg2.hit)) ? null : this.traceSegment(n2x, n2y, endX, endY);

          const blocked = Boolean(seg1.hit || (seg2 && seg2.hit) || (seg3 && seg3.hit));
          if (blocked && Math.abs(i) <= 1) {
            blockedInnerRays++;
          }

          // Check if ray reaches target aperture opening
          const hitAperture = !blocked && Math.abs(endY - activeAp.y) <= activeAp.radius;
          if (hitAperture) {
            raysInsideAperture++;
          }

          // If ray misses aperture (and isn't blocked earlier), let it extend to back wall
          let finalX = endX;
          let finalY = endY;
          if (!blocked && !hitAperture) {
            const wallX = 1190;
            finalX = wallX;
            finalY = n2y + outSlope * (wallX - n2x);
          }

          rays.push({
            index: i,
            sx, sy,
            n1x, n1y,
            n2x, n2y,
            endX: seg3 && seg3.hit ? seg3.x : seg2 && seg2.hit ? seg2.x : seg1.hit ? seg1.x : finalX,
            endY: seg3 && seg3.hit ? seg3.y : seg2 && seg2.hit ? seg2.y : seg1.hit ? seg1.y : finalY,
            seg1, seg2, seg3,
            blocked,
            hitAperture
          });
        }

        beam.rays = rays;
        beam.obstructed = blockedInnerRays > 0;
        beam.eddyApproaching = eddyNear;

        // Parallelism score (0..1)
        const parallelism = clamp(1 - Math.abs(focusError) / 0.14, 0, 1);
        // Center ray aim accuracy (0..1)
        const centerRay = rays[2];
        const centerTargetY = beam.node2.y + Math.tan(steerAngle) * (activeAp.x - beam.node2.x);
        const aimErr = Math.abs(centerTargetY - activeAp.y);
        const aimAccuracy = clamp(1 - aimErr / 95, 0, 1);

        const rayRatio = raysInsideAperture / 5;
        const rawAcc = (parallelism * 0.44 + aimAccuracy * 0.36 + rayRatio * 0.2) * 100;
        beam.parallelism = parallelism;
        beam.aimAccuracy = aimAccuracy;
        beam.accuracy = Math.round(rawAcc);

        if (beam.obstructed) {
          beam.status = 'OBSTRUCTED';
          if (beam.chargeProgress > 0.35) {
            this.sound.playEddyBlock();
            if (beam.chargeProgress > 0.6 && this.combo > 0) {
              this.combo = 0;
              this.pushToast('EDDY INTERFERENCE! COMBO LOST', 'warn');
            }
          }
          beam.chargeProgress = Math.max(0, beam.chargeProgress - dt * 1.8);
          // Spawn deflection sparks at hit point
          if (Math.random() < 0.45 && centerRay.blocked) {
            this.spawnSparks(centerRay.endX, centerRay.endY, '#ff9f1c', 2);
          }
        } else if (beam.accuracy >= this.level.alignThreshold && raysInsideAperture >= 4) {
          beam.status = 'PROPERLY ALIGNED';
          if (beam.passCooldown <= 0) {
            beam.chargeProgress = Math.min(1, beam.chargeProgress + dt * 0.85);
            if (beam.chargeProgress >= 1) {
              this.completeCleanPass(beam, activeAp, false);
            }
          }
        } else if (beam.accuracy >= 55 || raysInsideAperture >= 2) {
          beam.status = 'PARTIALLY ALIGNED';
          beam.chargeProgress = Math.max(0, beam.chargeProgress - dt * 0.9);
        } else {
          beam.status = 'MISALIGNED';
          beam.chargeProgress = Math.max(0, beam.chargeProgress - dt * 1.2);
        }
      }
    }

    traceSegment(x1, y1, x2, y2) {
      let bestT = Infinity;
      let hitKind = null;

      for (const eddy of this.eddies) {
        const t = segmentCircleHit(x1, y1, x2, y2, eddy.x, eddy.y, eddy.radius);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'eddy';
        }
      }

      for (const obs of this.obstructions) {
        if (obs.state !== 'BLOCKED') continue;
        const t = segmentRectHit(x1, y1, x2, y2, obs.x, obs.y, obs.width, obs.height);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'barrier';
        }
      }

      if (bestT <= 1) {
        return {
          hit: true,
          kind: hitKind,
          t: bestT,
          x: lerp(x1, x2, bestT),
          y: lerp(y1, y2, bestT)
        };
      }
      return { hit: false, t: 1, x: x2, y: y2 };
    }

    // ------------------------------------------------------------------------
    // Pulse Fire, Clean Pass, Combo & Timer Extension
    // ------------------------------------------------------------------------
    fireCollimationPulse() {
      const readyBeams = this.beams.filter(
        (b) => b.status === 'PROPERLY ALIGNED' && !b.obstructed && b.passCooldown <= 0
      );

      if (readyBeams.length > 0) {
        readyBeams.forEach((beam) => {
          const activeAp = beam.apertures.find((a) => a.active) || beam.apertures[0];
          this.completeCleanPass(beam, activeAp, true);
        });
        if (readyBeams.length >= 2) {
          const syncBonus = 200 * readyBeams.length;
          this.score += syncBonus;
          this.timeRemaining = Math.min(this.level.maxTime, this.timeRemaining + 1.5);
          this.pushToast(`SYNCHRONIZED CONVERGENCE! +${syncBonus}`, 'combo');
        }
      } else {
        // Missed pulse — break combo & penalize energy slightly
        this.totalAttempts++;
        const hadCombo = this.combo > 0;
        this.combo = 0;
        this.sound.playFail();
        const blockedAny = this.beams.some((b) => b.obstructed);
        this.pushToast(
          blockedAny ? 'PULSE BLOCKED BY EDDY!' : hadCombo ? 'MISALIGNED PULSE · COMBO RESET!' : 'BEAM MISALIGNED!',
          'warn'
        );
        if (this.level.id > 1) {
          this.reserveEnergy = Math.max(0, this.reserveEnergy - 4);
        }
        this.beams.forEach((b) => {
          b.chargeProgress = 0;
          b.pulseFlash = 0.6;
          const r = b.rays[2];
          if (r) this.spawnSparks(r.endX, r.endY, '#ff6b6b', 10);
        });
      }
    }

    completeCleanPass(beam, aperture, manualPulse) {
      if (this.passesCompleted >= this.level.requiredPasses) return;

      this.passesCompleted++;
      this.totalAttempts++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.accuracySamples.push(beam.accuracy);

      const isPerfect = beam.accuracy >= 95;
      const comboMult = 1 + (this.combo - 1) * 0.35;
      const pulseBonus = manualPulse ? 1.12 : 1.0;
      const perfectBonus = isPerfect ? 1.25 : 1.0;
      const gainedScore = Math.round(250 * comboMult * (beam.accuracy / 100) * pulseBonus * perfectBonus);
      this.score += gainedScore;

      // Timer extension (capped at level.maxTime so never unlimited)
      const timeGain = this.level.passTimeBonus + Math.min(this.combo - 1, 4) * this.level.comboTimeBonus;
      const prevTime = this.timeRemaining;
      this.timeRemaining = Math.min(this.level.maxTime, this.timeRemaining + timeGain);
      const actualTimeAdded = Math.max(0, this.timeRemaining - prevTime);

      // Energy reward
      beam.energy = Math.min(beam.maxEnergy, beam.energy + this.level.passEnergyReward);
      this.reserveEnergy = Math.min(this.level.maxReserve, this.reserveEnergy + this.level.passEnergyReward * 0.7);

      // Visual & audio celebration
      beam.chargeProgress = 0;
      beam.passCooldown = 0.75;
      beam.pulseFlash = 1.0;
      aperture.flash = 1.0;

      this.spawnSparks(aperture.x, aperture.y, isPerfect ? '#ffd166' : '#56cfe1', 26);
      this.floatingLabels.push({
        x: aperture.x - 40,
        y: aperture.y - 34,
        text: `+${gainedScore}  +${actualTimeAdded.toFixed(1)}s`,
        color: isPerfect ? '#ffd166' : '#90e0ef',
        life: 1.5
      });

      this.sound.playSuccessPass(this.combo);
      this.sound.playCombo(this.combo);

      // Combo Banner Messages
      let msg = isPerfect ? 'PERFECT ALIGNMENT!' : 'CLEAN PASS!';
      let style = 'normal';
      if (this.combo === 2) {
        msg = `DOUBLE COMBO! (+${actualTimeAdded.toFixed(1)}s)`;
        style = 'combo';
      } else if (this.combo === 3) {
        msg = `TRIPLE COMBO! (+${actualTimeAdded.toFixed(1)}s)`;
        style = 'combo';
      } else if (this.combo >= 4) {
        msg = `HALCYON x${this.combo} COMBO! (+${actualTimeAdded.toFixed(1)}s)`;
        style = 'combo';
      }
      this.pushToast(msg, style);

      // Check Level Win
      if (this.passesCompleted >= this.level.requiredPasses) {
        this.handleLevelWin();
        return;
      }

      // Shift calibration target for next pass so every pass stays engaging
      this.recalibrateSystemForNextPass(beam);
    }

    recalibrateSystemForNextPass(beam) {
      // Switch active aperture in Level 2
      if (beam.apertures.length > 1) {
        const currentIdx = beam.apertures.findIndex((a) => a.active);
        beam.apertures[currentIdx].active = false;
        const nextIdx = (currentIdx + 1) % beam.apertures.length;
        beam.apertures[nextIdx].active = true;
      } else if (this.level.id >= 4) {
        // Shift target aperture slightly in Levels 4 & 5
        const ap = beam.apertures[0];
        const baseChannelY = this.level.beamCount === 3
          ? [195, 362, 528][beam.index]
          : [240, 480][beam.index];
        const shift = ((this.passesCompleted * 37 + beam.index * 23) % 2 === 0 ? 1 : -1) * (24 + (this.passesCompleted % 3) * 12);
        ap.y = clamp(baseChannelY + shift, PLAY_TOP + 45, PLAY_BOTTOM - 45);
      }

      // Choose a fresh target focus & shift node1 slightly if unchanged
      const activeAp = beam.apertures.find((a) => a.active) || beam.apertures[0];
      const newTargetFocus = clamp(0.2 + ((beam.node1.target + 0.37) % 0.65), 0.18, 0.85);
      beam.node1.target = newTargetFocus;

      // Ensure steering target also differs when single aperture didn't move enough
      const idealSteer = this.computeIdealSteerValue(beam.node2.x, beam.node2.baseY, activeAp.x, activeAp.y);
      if (Math.abs(beam.node2.value - idealSteer) < 0.08 && this.level.id !== 2) {
        const nudge = beam.node2.value > 0.5 ? -0.18 : 0.18;
        beam.node2.value = clamp(beam.node2.value + nudge, 0.08, 0.92);
        beam.node2.y = beam.node2.baseY + (beam.node2.value - 0.5) * beam.node2.railSpan;
      }
    }

    handleLevelWin() {
      const timeBonusScore = Math.round(this.timeRemaining * 18);
      this.score += timeBonusScore;

      // Persist progression
      this.saveData.completedLevels[this.level.id] = true;
      if (this.level.id < 5 && this.saveData.unlockedLevel < this.level.id + 1) {
        this.saveData.unlockedLevel = this.level.id + 1;
      }
      const prevBest = this.saveData.bestScores[this.level.id] || 0;
      if (this.score > prevBest) {
        this.saveData.bestScores[this.level.id] = this.score;
      }
      persistSaveData(this.saveData);
      this.updateMenuSummary();

      if (this.level.id === 5) {
        // Trigger special Final Convergence animation before Victory screen
        this.victoryCelebrationTimer = 2.4;
        this.sound.playVictory();
        this.pushToast('HALCYON CONVERGENCE ACHIEVED!', 'combo');
        this.beams.forEach((b) => {
          const ap = b.apertures[0];
          this.spawnSparks(ap.x, ap.y, '#ffd166', 40);
        });
      } else {
        this.sound.playLevelComplete();
        this.showLevelCompletedModal(timeBonusScore);
      }
    }

    showLevelCompletedModal(timeBonusScore) {
      const avgAcc = this.accuracySamples.length
        ? Math.round(this.accuracySamples.reduce((a, b) => a + b, 0) / this.accuracySamples.length)
        : 100;
      this.dom.completeLevelName.textContent = `Sector 0${this.level.id} · ${this.level.name}`;
      this.dom.completeStats.innerHTML = `
        <div class="stat-box"><span>Final Score</span><strong>${this.score.toLocaleString()}</strong></div>
        <div class="stat-box"><span>Best Score</span><strong>${(this.saveData.bestScores[this.level.id] || this.score).toLocaleString()}</strong></div>
        <div class="stat-box"><span>Avg Accuracy</span><strong>${avgAcc}%</strong></div>
        <div class="stat-box"><span>Max Combo</span><strong>${this.maxCombo}x</strong></div>
        <div class="stat-box"><span>Time Remaining</span><strong>${formatTime(this.timeRemaining)}</strong></div>
        <div class="stat-box"><span>Time Bonus</span><strong>+${timeBonusScore}</strong></div>
      `;
      this.dom.btnNextLevel.classList.toggle('hidden', this.currentLevelIndex >= LEVELS.length - 1);
      this.setState(STATES.LEVEL_COMPLETED);
    }

    showFinalVictoryModal() {
      const totalBest = LEVELS.reduce((acc, l) => acc + (this.saveData.bestScores[l.id] || 0), 0);
      const avgAcc = this.accuracySamples.length
        ? Math.round(this.accuracySamples.reduce((a, b) => a + b, 0) / this.accuracySamples.length)
        : 100;
      const completedCount = Object.keys(this.saveData.completedLevels).filter((k) => this.saveData.completedLevels[k]).length;

      this.dom.victoryStats.innerHTML = `
        <div class="stat-box"><span>Level 5 Score</span><strong>${this.score.toLocaleString()}</strong></div>
        <div class="stat-box"><span>Campaign Total</span><strong>${totalBest.toLocaleString()}</strong></div>
        <div class="stat-box"><span>Sectors Stabilized</span><strong>${completedCount} / 5</strong></div>
        <div class="stat-box"><span>Convergence Accuracy</span><strong>${avgAcc}%</strong></div>
        <div class="stat-box"><span>Max Combo Chain</span><strong>${this.maxCombo}x</strong></div>
        <div class="stat-box"><span>Time Remaining</span><strong>${formatTime(this.timeRemaining)}</strong></div>
      `;
      this.setState(STATES.FINAL_VICTORY);
    }

    triggerGameOver(reason) {
      this.sound.playGameOver();
      this.dom.gameoverReason.textContent = reason;
      this.dom.gameoverStats.innerHTML = `
        <div class="stat-box"><span>Final Score</span><strong>${this.score.toLocaleString()}</strong></div>
        <div class="stat-box"><span>Clean Passes</span><strong>${this.passesCompleted} / ${this.level.requiredPasses}</strong></div>
        <div class="stat-box"><span>Max Combo</span><strong>${this.maxCombo}x</strong></div>
        <div class="stat-box"><span>Sector</span><strong>LVL ${this.level.id}</strong></div>
      `;
      this.setState(STATES.GAME_OVER);
    }

    pushToast(text, kind = 'normal') {
      const el = document.createElement('div');
      el.className = `hud-toast ${kind}`;
      el.textContent = text;
      this.dom.hudBanner.appendChild(el);
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 2100);
      while (this.dom.hudBanner.children.length > 2) {
        this.dom.hudBanner.removeChild(this.dom.hudBanner.firstChild);
      }
    }

    // ------------------------------------------------------------------------
    // Update Loop
    // ------------------------------------------------------------------------
    loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrameTime) / 1000));
      this.lastFrameTime = ts;
      this.globalTime += dt;

      this.updateBackground(dt);

      if (this.state === STATES.PLAYING) {
        this.updateGameplay(dt);
      }

      this.render();
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }

    updateBackground(dt) {
      for (const p of this.bgParticles) {
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(this.globalTime * 0.8 + p.phase) * 6) * dt;
        if (p.y < -10) {
          p.y = VIRTUAL_H + 10;
          p.x = Math.random() * VIRTUAL_W;
        }
        if (p.x < -10) p.x = VIRTUAL_W + 10;
        if (p.x > VIRTUAL_W + 10) p.x = -10;
      }

      for (let i = this.fxParticles.length - 1; i >= 0; i--) {
        const fp = this.fxParticles[i];
        fp.x += fp.vx * dt;
        fp.y += fp.vy * dt;
        fp.vx *= 0.96;
        fp.vy *= 0.96;
        fp.life -= dt;
        if (fp.life <= 0) this.fxParticles.splice(i, 1);
      }

      for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
        const fl = this.floatingLabels[i];
        fl.y -= 24 * dt;
        fl.life -= dt;
        if (fl.life <= 0) this.floatingLabels.splice(i, 1);
      }
    }

    updateGameplay(dt) {
      // Handle Victory Celebration sequence at end of Level 5
      if (this.victoryCelebrationTimer > 0) {
        this.victoryCelebrationTimer -= dt;
        if (Math.random() < 0.7) {
          this.spawnSparks(1105, 360 + (Math.random() - 0.5) * 280, '#ffd166', 4);
        }
        if (this.victoryCelebrationTimer <= 0) {
          this.showFinalVictoryModal();
        }
        return;
      }

      // Continuous keyboard node adjustment (Up/Down or W/S)
      const nodes = this.getFlatNodes();
      const activeNode = nodes[this.selectedNodeFlatIndex];
      if (activeNode) {
        const fine = this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') ? 0.34 : 1.0;
        const rate = 0.58 * fine * dt;
        if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) {
          this.applyNodeAdjustment(activeNode, -rate);
        }
        if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) {
          this.applyNodeAdjustment(activeNode, rate);
        }
      }

      // Passive beginner regen in Level 1
      if (this.level.passiveEnergyRegen > 0) {
        this.reserveEnergy = Math.min(this.level.maxReserve, this.reserveEnergy + this.level.passiveEnergyRegen * dt);
        this.beams.forEach((b) => {
          b.energy = Math.min(b.maxEnergy, b.energy + this.level.passiveEnergyRegen * dt);
        });
      }

      // Update Moving Moon-Tide Eddies
      for (const eddy of this.eddies) {
        eddy.t += eddy.speed * dt;
        eddy.spin += (1.9 + eddy.speed * 0.6) * dt;
        eddy.alertLevel = Math.max(0, eddy.alertLevel - dt * 2.5);
        if (eddy.compound) {
          eddy.x = eddy.cx + Math.cos(eddy.t) * eddy.rx + Math.sin(eddy.t * 1.7) * 18;
          eddy.y = eddy.cy + Math.sin(eddy.t * 1.25) * eddy.ry;
        } else {
          eddy.x = eddy.cx + Math.cos(eddy.t) * eddy.rx;
          eddy.y = eddy.cy + Math.sin(eddy.t) * eddy.ry;
        }
      }

      // Update Periodic Tidal Route Obstructions
      for (const obs of this.obstructions) {
        obs.timer = (obs.timer + dt) % obs.cycle;
        if (obs.timer < obs.warnDuration) {
          obs.state = 'WARNING';
          obs.intensity = obs.timer / obs.warnDuration;
        } else if (obs.timer < obs.warnDuration + obs.activeDuration) {
          obs.state = 'BLOCKED';
          obs.intensity = 1;
        } else {
          obs.state = 'OPEN';
          obs.intensity = 0;
        }
      }

      // Evaluate Ray Physics & Aperture Alignment
      this.evaluateBeams(dt);

      // Countdown Timer
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.updateHUD();
        this.triggerGameOver('Moon-tide countdown timer reached zero.');
        return;
      }

      // Energy Depletion Check (Level 2+)
      if (this.level.id > 1) {
        const minOpCost = 0.45;
        const canOperateAny = this.beams.some((b) => b.energy + this.reserveEnergy * 0.5 >= minOpCost);
        const anyCharging = this.beams.some((b) => b.status === 'PROPERLY ALIGNED' && !b.obstructed);

        if (!canOperateAny && !anyCharging) {
          this.zeroEnergyGraceTimer += dt;
          this.sound.playEnergyLow();
          if (this.zeroEnergyGraceTimer >= 1.25) {
            this.updateHUD();
            this.triggerGameOver('Machine and reserve energy depleted — unable to operate collimators.');
            return;
          }
        } else {
          this.zeroEnergyGraceTimer = 0;
        }
      }

      this.updateHUD();
    }

    spawnSparks(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 145;
        this.fxParticles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.6 + Math.random() * 2.6,
          color,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8
        });
      }
    }

    updateHUD() {
      if (!this.level) return;
      this.dom.hudLevelName.textContent = `LVL ${this.level.id} · ${this.level.name}`;
      this.dom.hudPassesText.textContent = `${this.passesCompleted} / ${this.level.requiredPasses}`;
      const passPct = clamp((this.passesCompleted / this.level.requiredPasses) * 100, 0, 100);
      this.dom.hudPassesFill.style.width = `${passPct}%`;

      this.dom.hudTimer.textContent = formatTime(this.timeRemaining);
      this.dom.hudTimerBox.classList.toggle('warning', this.timeRemaining <= 20 && this.timeRemaining > 10);
      this.dom.hudTimerBox.classList.toggle('danger', this.timeRemaining <= 10);

      const avgMachineEnergy = this.beams.reduce((sum, b) => sum + b.energy, 0) / this.beams.length;
      const combinedEnergy = this.reserveEnergy + avgMachineEnergy;
      const combinedMax = this.level.maxReserve + this.level.machineMaxEnergy;
      const energyPct = Math.round((combinedEnergy / combinedMax) * 100);
      this.dom.hudEnergyText.textContent = `${energyPct}%`;
      this.dom.hudEnergyFill.style.width = `${clamp(energyPct, 0, 100)}%`;
      this.dom.hudEnergyBox.classList.toggle('warning', energyPct <= 30 && energyPct > 15);
      this.dom.hudEnergyBox.classList.toggle('danger', energyPct <= 15);

      this.dom.hudCombo.textContent = `${this.combo}x`;
      this.dom.hudComboBox.classList.toggle('warning', this.combo >= 2);
      this.dom.hudScore.textContent = this.score.toLocaleString();

      // Aggregate alignment status across active beams
      const alignedBeam = this.beams.find((b) => b.status === 'PROPERLY ALIGNED' && !b.obstructed);
      const obstructedBeam = this.beams.find((b) => b.obstructed);
      const partialBeam = this.beams.find((b) => b.status === 'PARTIALLY ALIGNED');
      const bestBeam = this.beams.reduce((best, b) => (b.accuracy > best.accuracy ? b : best), this.beams[0]);

      this.dom.hudAccuracy.textContent = `${bestBeam.accuracy}%`;
      this.dom.hudAlignDot.className = 'status-dot';

      if (alignedBeam) {
        this.dom.hudAlignDot.classList.add('aligned');
        this.dom.hudAlignStatus.textContent = 'PROPERLY ALIGNED';
        this.dom.hudApertureStatus.textContent = `LOCKING (${Math.round(alignedBeam.chargeProgress * 100)}%)`;
        this.dom.btnPulse.classList.add('ready');
      } else if (obstructedBeam && !partialBeam) {
        this.dom.hudAlignDot.classList.add('blocked');
        this.dom.hudAlignStatus.textContent = 'EDDY OBSTRUCTION';
        this.dom.hudApertureStatus.textContent = 'BLOCKED';
        this.dom.btnPulse.classList.remove('ready');
      } else if (partialBeam) {
        this.dom.hudAlignDot.classList.add('partial');
        this.dom.hudAlignStatus.textContent = 'PARTIALLY ALIGNED';
        this.dom.hudApertureStatus.textContent = obstructedBeam ? 'PARTIAL / EDDY NEAR' : 'TUNING';
        this.dom.btnPulse.classList.remove('ready');
      } else {
        this.dom.hudAlignStatus.textContent = obstructedBeam ? 'OBSTRUCTED' : 'MISALIGNED';
        this.dom.hudApertureStatus.textContent = 'STANDBY';
        this.dom.btnPulse.classList.remove('ready');
      }
    }

    // ------------------------------------------------------------------------
    // Strict 2D Canvas Rendering
    // ------------------------------------------------------------------------
    render() {
      const ctx = this.ctx;
      const { width, height, scale, offsetX, offsetY } = this.view;

      // Full-screen abyss gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      const palette = this.level ? this.level.palette : LEVELS[0].palette;
      bgGrad.addColorStop(0, palette.waterTop);
      bgGrad.addColorStop(1, palette.waterBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      this.renderEnvironment(ctx, palette);

      if (this.state === STATES.PLAYING || this.state === STATES.PAUSED ||
          this.state === STATES.LEVEL_COMPLETED || this.state === STATES.GAME_OVER ||
          this.state === STATES.FINAL_VICTORY) {
        if (this.level) {
          this.renderTidepoolLaboratory(ctx, palette);
          this.renderObstructions(ctx);
          this.renderBeams(ctx);
          this.renderMachines(ctx);
          this.renderEddies(ctx);
          this.renderConvergenceCelebration(ctx);
          this.renderFX(ctx);
          this.renderTutorialTips(ctx);
        }
      } else {
        // Menu background animated tidepool vignette
        this.renderMenuTidepoolPreview(ctx);
      }

      ctx.restore();
    }

    renderEnvironment(ctx, palette) {
      // Underwater caustic light waves
      ctx.save();
      for (const rib of this.causticRibbons) {
        ctx.beginPath();
        for (let x = 0; x <= VIRTUAL_W; x += 28) {
          const y = rib.y + Math.sin(x * rib.freq + this.globalTime * rib.speed + rib.phase) * rib.amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(144, 224, 239, 0.06)';
        ctx.lineWidth = 14;
        ctx.stroke();
      }

      // Rocky coastal cove framing (top & bottom natural stone banks)
      ctx.fillStyle = palette.rockDark;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(VIRTUAL_W, 0);
      ctx.lineTo(VIRTUAL_W, 88);
      ctx.quadraticCurveTo(960, 108, 640, 84);
      ctx.quadraticCurveTo(320, 106, 0, 88);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, VIRTUAL_H);
      ctx.lineTo(VIRTUAL_W, VIRTUAL_H);
      ctx.lineTo(VIRTUAL_W, 636);
      ctx.quadraticCurveTo(940, 618, 640, 644);
      ctx.quadraticCurveTo(310, 616, 0, 638);
      ctx.closePath();
      ctx.fill();

      // Subtle glowing rim along rocky shelves
      ctx.strokeStyle = palette.rockEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 88);
      ctx.quadraticCurveTo(320, 106, 640, 84);
      ctx.quadraticCurveTo(960, 108, VIRTUAL_W, 88);
      ctx.stroke();

      // Swaying 2D sea plants
      for (const plant of this.seaPlants) {
        for (let b = 0; b < plant.blades; b++) {
          const sway = Math.sin(this.globalTime * 1.4 + plant.phase + b * 0.7) * 9;
          const dir = plant.topAnchor ? 1 : -1;
          const bx = plant.x + (b - 1) * 7;
          ctx.beginPath();
          ctx.moveTo(bx, plant.y);
          ctx.quadraticCurveTo(bx + sway * 0.6, plant.y + dir * plant.height * 0.5, bx + sway, plant.y + dir * plant.height);
          ctx.strokeStyle = 'rgba(46, 196, 182, 0.35)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      // Floating crystalline tidepool particles
      for (const p of this.bgParticles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(144, 224, 239, ${p.alpha})`;
        ctx.fill();
      }
      ctx.restore();
    }

    renderMenuTidepoolPreview(ctx) {
      // Decorative concentric tidepool rings on main menu canvas
      ctx.save();
      const cx = VIRTUAL_W * 0.5;
      const cy = VIRTUAL_H * 0.5;
      for (let i = 0; i < 4; i++) {
        const r = 180 + i * 95 + Math.sin(this.globalTime * 0.8 + i) * 8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(72, 202, 228, ${0.14 - i * 0.025})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 10]);
        ctx.lineDashOffset = -this.globalTime * (12 + i * 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    renderTidepoolLaboratory(ctx, palette) {
      ctx.save();
      // Draw recessed tidepool basins for each beam corridor
      const yChannels = this.beams.map((b) => b.emitter.y);
      yChannels.forEach((cy, idx) => {
        const poolH = this.beams.length === 1 ? 300 : this.beams.length === 2 ? 190 : 138;
        const poolY = cy - poolH * 0.5;
        const poolGrad = ctx.createRadialGradient(640, cy, 40, 640, cy, 560);
        poolGrad.addColorStop(0, palette.poolGlow);
        poolGrad.addColorStop(1, 'rgba(2, 18, 36, 0.05)');

        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.roundRect(70, poolY, 1140, poolH, 48);
        ctx.fill();

        ctx.strokeStyle = 'rgba(72, 202, 228, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Subtle laboratory calibration grid marks along corridor
        ctx.strokeStyle = 'rgba(144, 224, 239, 0.09)';
        ctx.beginPath();
        ctx.moveTo(180, cy);
        ctx.lineTo(1090, cy);
        ctx.setLineDash([6, 10]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Channel label on left rim
        ctx.fillStyle = 'rgba(144, 224, 239, 0.45)';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.fillText(`CORRIDOR ${this.beams[idx].label}`, 86, cy - poolH * 0.5 + 22);
      });
      ctx.restore();
    }

    renderObstructions(ctx) {
      for (const obs of this.obstructions) {
        if (obs.state === 'OPEN') continue;
        ctx.save();
        if (obs.state === 'WARNING') {
          const pulse = 0.35 + Math.sin(this.globalTime * 12) * 0.25;
          ctx.fillStyle = `rgba(255, 209, 102, ${pulse * 0.35})`;
          ctx.strokeStyle = `rgba(255, 209, 102, ${0.75})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
          ctx.strokeRect(obs.x, obs.y, obs.width, obs.height);
          ctx.setLineDash([]);
          ctx.fillStyle = '#ffd166';
          ctx.font = 'bold 10px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SURGE', obs.x + obs.width * 0.5, obs.y - 6);
        } else if (obs.state === 'BLOCKED') {
          const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.width, obs.y);
          grad.addColorStop(0, 'rgba(255, 107, 107, 0.25)');
          grad.addColorStop(0.5, 'rgba(255, 159, 28, 0.85)');
          grad.addColorStop(1, 'rgba(255, 107, 107, 0.25)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(obs.x, obs.y, obs.width, obs.height, 8);
          ctx.fill();
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#fff';
          ctx.font = 'bold 10px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('BLOCKED', obs.x + obs.width * 0.5, obs.y - 6);
        }
        ctx.restore();
      }
    }

    renderBeams(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (const beam of this.beams) {
        const isAligned = beam.status === 'PROPERLY ALIGNED';
        const isPartial = beam.status === 'PARTIALLY ALIGNED';
        const baseColor = beam.obstructed
          ? '#ff9f1c'
          : isAligned
            ? '#56cfe1'
            : isPartial
              ? '#ffd166'
              : '#48cae4';

        const outerAlpha = isAligned ? 0.85 : 0.45;
        const glowWidth = isAligned ? 7 + beam.pulseFlash * 6 : 4;

        for (const r of beam.rays) {
          const isCenter = r.index === 0;
          ctx.lineCap = 'round';

          // Soft outer glow
          ctx.beginPath();
          ctx.moveTo(r.sx, r.sy);
          if (r.seg1.hit) {
            ctx.lineTo(r.seg1.x, r.seg1.y);
          } else if (r.seg2 && r.seg2.hit) {
            ctx.lineTo(r.n1x, r.n1y);
            ctx.lineTo(r.seg2.x, r.seg2.y);
          } else {
            ctx.lineTo(r.n1x, r.n1y);
            ctx.lineTo(r.n2x, r.n2y);
            ctx.lineTo(r.endX, r.endY);
          }

          ctx.strokeStyle = baseColor;
          ctx.globalAlpha = isCenter ? outerAlpha : outerAlpha * 0.65;
          ctx.lineWidth = isCenter ? glowWidth : glowWidth * 0.65;
          ctx.stroke();

          // Crisp inner white core
          ctx.strokeStyle = r.hitAperture && isAligned ? '#ffffff' : '#caf0f8';
          ctx.globalAlpha = isCenter ? 0.92 : 0.62;
          ctx.lineWidth = isCenter ? 2.2 : 1.3;
          ctx.stroke();

          // Moving photon packets along clear rays
          if (!r.blocked) {
            const t = ((this.globalTime * (isAligned ? 2.4 : 1.4) + (r.index + 2) * 0.17) % 1);
            const px = lerp(r.n2x, r.endX, t);
            const py = lerp(r.n2y, r.endY, t);
            ctx.beginPath();
            ctx.arc(px, py, isCenter ? 3.2 : 2.1, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = 0.9;
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }

    renderMachines(ctx) {
      const nodes = this.getFlatNodes();
      const selectedNode = nodes[this.selectedNodeFlatIndex];

      for (const beam of this.beams) {
        // 1. Emitter Machine Housing
        const ex = beam.emitter.x;
        const ey = beam.emitter.y;
        ctx.save();
        ctx.fillStyle = '#0a2540';
        ctx.strokeStyle = '#48cae4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(ex - 42, ey - 32, 72, 64, 12);
        ctx.fill();
        ctx.stroke();

        // Emitter nozzle & glowing core
        ctx.fillStyle = '#00b4d8';
        ctx.beginPath();
        ctx.roundRect(ex + 22, ey - 14, 12, 28, 4);
        ctx.fill();

        const coreGlow = ctx.createRadialGradient(ex - 4, ey, 2, ex - 4, ey, 20);
        coreGlow.addColorStop(0, '#ffffff');
        coreGlow.addColorStop(0.5, '#48cae4');
        coreGlow.addColorStop(1, 'rgba(0, 180, 216, 0)');
        ctx.fillStyle = coreGlow;
        ctx.beginPath();
        ctx.arc(ex - 4, ey, 20, 0, Math.PI * 2);
        ctx.fill();

        // Machine Energy Indicator Bar right on Emitter
        const eRatio = clamp(beam.energy / beam.maxEnergy, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(ex - 32, ey + 21, 50, 6);
        ctx.fillStyle = eRatio > 0.3 ? '#2ec4b6' : '#ff6b6b';
        ctx.fillRect(ex - 32, ey + 21, 50 * eRatio, 6);

        ctx.fillStyle = '#caf0f8';
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`EMITTER ${beam.label}`, ex - 6, ey - 38);
        ctx.restore();

        // 2. Node 1 (Focus Collimator) & Node 2 (Steering Collimator)
        this.renderCollimatorNode(ctx, beam.node1, beam, beam.node1 === selectedNode, beam.node1 === this.hoveredNode);
        this.renderCollimatorNode(ctx, beam.node2, beam, beam.node2 === selectedNode, beam.node2 === this.hoveredNode);

        // 3. Target Aperture(s)
        for (const ap of beam.apertures) {
          this.renderTargetAperture(ctx, ap, beam);
        }
      }
    }

    renderCollimatorNode(ctx, node, beam, isSelected, isHovered) {
      ctx.save();

      // Draw rail track for Steering Node or focus gauge arc for Focus Node
      if (node.kind === 'steer') {
        ctx.strokeStyle = 'rgba(144, 224, 239, 0.25)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(node.x, node.baseY - node.railSpan * 0.55);
        ctx.lineTo(node.x, node.baseY + node.railSpan * 0.55);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(144, 224, 239, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 33, -Math.PI * 0.4, Math.PI * 0.4);
        ctx.stroke();
      }

      // Highlight halo when selected or hovered
      if (isSelected || isHovered) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius + 9, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? '#ffd166' : '#90e0ef';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const alignedFocus = node.kind === 'focus' && beam.parallelism >= 0.88;
      const alignedSteer = node.kind === 'steer' && beam.aimAccuracy >= 0.88;
      const nodeGood = alignedFocus || alignedSteer;

      // Outer collimator ring
      ctx.translate(node.x, node.y);
      if (node.kind === 'steer') {
        ctx.rotate((node.value - 0.5) * 0.68);
      } else {
        ctx.rotate((node.value - 0.5) * 1.2);
      }

      ctx.fillStyle = '#07223d';
      ctx.strokeStyle = nodeGood ? '#2ec4b6' : isSelected ? '#ffd166' : '#48cae4';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, node.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner lens / shutter blades
      if (node.kind === 'focus') {
        const gap = 4 + (1 - node.value) * 12;
        ctx.fillStyle = '#00b4d8';
        ctx.fillRect(-10, -node.radius + 4, 20, Math.max(3, node.radius - 4 - gap));
        ctx.fillRect(-10, gap, 20, Math.max(3, node.radius - 4 - gap));
      } else {
        // Steering prism diamond
        ctx.fillStyle = nodeGood ? '#2ec4b6' : '#48cae4';
        ctx.beginPath();
        ctx.moveTo(-7, -14);
        ctx.lineTo(10, 0);
        ctx.lineTo(-7, 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Node Label & Tuning Indicator
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
      ctx.fillStyle = isSelected ? '#ffd166' : 'rgba(202, 240, 248, 0.85)';
      const tag = node.kind === 'focus' ? 'FOCUS' : 'STEER';
      ctx.fillText(`${tag} ${Math.round(node.value * 100)}%`, node.x, node.y + node.radius + 17);
      ctx.restore();
    }

    renderTargetAperture(ctx, ap, beam) {
      ctx.save();
      const active = ap.active;
      const isAligned = active && beam.status === 'PROPERLY ALIGNED' && !beam.obstructed;

      // Receiver Housing
      ctx.fillStyle = active ? '#072747' : '#05172a';
      ctx.strokeStyle = isAligned ? '#2ec4b6' : active ? '#48cae4' : 'rgba(144, 224, 239, 0.25)';
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(ap.x - 10, ap.y - ap.radius - 10, 56, (ap.radius + 10) * 2, 12);
      ctx.fill();
      ctx.stroke();

      // Glowing mouth ring
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, ap.radius, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(ap.x, ap.y, 4, ap.x, ap.y, ap.radius);
      if (ap.flash > 0) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, 'rgba(255, 209, 102, 0.25)');
      } else if (isAligned) {
        grad.addColorStop(0, 'rgba(46, 196, 182, 0.85)');
        grad.addColorStop(1, 'rgba(46, 196, 182, 0.15)');
      } else if (active) {
        grad.addColorStop(0, 'rgba(72, 202, 228, 0.5)');
        grad.addColorStop(1, 'rgba(0, 119, 182, 0.08)');
      } else {
        grad.addColorStop(0, 'rgba(144, 224, 239, 0.1)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isAligned ? '#9bf6eb' : active ? '#90e0ef' : 'rgba(144, 224, 239, 0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Charge lock radial progress ring
      if (active && beam.chargeProgress > 0.02) {
        ctx.beginPath();
        ctx.arc(ap.x, ap.y, ap.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * beam.chargeProgress);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Label
      ctx.fillStyle = active ? '#caf0f8' : 'rgba(202, 240, 248, 0.4)';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`TARGET ${ap.id}`, ap.x + 18, ap.y - ap.radius - 16);
      ctx.restore();
    }

    renderEddies(ctx) {
      for (const eddy of this.eddies) {
        ctx.save();
        ctx.translate(eddy.x, eddy.y);

        // Warning outer halo when approaching beam route
        if (eddy.alertLevel > 0.05) {
          ctx.beginPath();
          ctx.arc(0, 0, eddy.radius + 14 + Math.sin(this.globalTime * 10) * 3, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 209, 102, ${0.4 + eddy.alertLevel * 0.5})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Swirling water current body
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, eddy.radius);
        grad.addColorStop(0, 'rgba(2, 22, 46, 0.92)');
        grad.addColorStop(0.6, 'rgba(0, 119, 182, 0.65)');
        grad.addColorStop(1, 'rgba(72, 202, 228, 0.25)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, eddy.radius, 0, Math.PI * 2);
        ctx.fill();

        // Counter-rotating spiral arcs
        for (let ring = 0; ring < 3; ring++) {
          ctx.save();
          ctx.rotate(eddy.spin * (ring % 2 === 0 ? 1 : -1.3) + ring * 1.1);
          const rr = eddy.radius * (0.38 + ring * 0.28);
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, Math.PI * 1.35);
          ctx.strokeStyle = ring === 2 ? '#90e0ef' : '#48cae4';
          ctx.lineWidth = 2.4 - ring * 0.4;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }

        // Moon-tide core dot
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#caf0f8';
        ctx.fill();

        ctx.restore();
      }
    }

    renderFX(ctx) {
      ctx.save();
      for (const fp of this.fxParticles) {
        const alpha = clamp(fp.life / fp.maxLife, 0, 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = fp.color;
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, fp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px "Cascadia Mono", monospace';
      for (const fl of this.floatingLabels) {
        ctx.globalAlpha = clamp(fl.life, 0, 1);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
      }
      ctx.restore();
    }

    renderConvergenceCelebration(ctx) {
      if (this.victoryCelebrationTimer <= 0) return;
      ctx.save();
      const progress = clamp(1 - this.victoryCelebrationTimer / 2.4, 0, 1);
      const coreX = 1175;
      const coreY = 362;

      ctx.globalCompositeOperation = 'lighter';
      for (const beam of this.beams) {
        const ap = beam.apertures[0];
        ctx.beginPath();
        ctx.moveTo(ap.x + 18, ap.y);
        ctx.lineTo(coreX, coreY);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4 + Math.sin(this.globalTime * 16) * 2;
        ctx.globalAlpha = 0.75 * progress + 0.25;
        ctx.stroke();
      }

      const ringR = 24 + progress * 46;
      const glow = ctx.createRadialGradient(coreX, coreY, 4, coreX, coreY, ringR);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.45, '#ffd166');
      glow.addColorStop(1, 'rgba(72, 202, 228, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(coreX, coreY, ringR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    renderTutorialTips(ctx) {
      if (this.level.id !== 1) return;
      const beam = this.beams[0];
      let tip = '1. Drag FOCUS node (or W/S) until the 5 rays become parallel.';
      if (beam.parallelism >= 0.86 && beam.aimAccuracy < 0.86) {
        tip = '2. Great focus! Now drag STEER node (or Tab -> W/S) into Target α.';
      } else if (beam.status === 'PROPERLY ALIGNED') {
        tip = '3. Rays aligned! Hold steady to lock pass, or press SPACE to Fire Pulse!';
      }

      ctx.save();
      ctx.fillStyle = 'rgba(4, 24, 46, 0.82)';
      ctx.strokeStyle = 'rgba(72, 202, 228, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(350, 98, 580, 32, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#caf0f8';
      ctx.font = '600 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tip, 640, 119);
      ctx.restore();
    }
  }

  // Bootstrap on DOMContentLoaded
  window.addEventListener('DOMContentLoaded', () => {
    window.__halcyonGame = new HalcyonGame();
  });
})();

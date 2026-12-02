/* ==========================================================================
   AMBER PANTOGRAPH — Complete Game Engine & 8 Playable Levels
   Pure HTML5 + CSS3 + Vanilla JavaScript + HTML5 Canvas API
   ========================================================================== */

(() => {
  'use strict';

  // ------------------------------------------------------------------------
  // CONSTANTS & LAYOUT GEOMETRY
  // ------------------------------------------------------------------------
  const CANVAS_W = 1200;
  const CANVAS_H = 660;

  const MINI_PAD = {
    cx: 225,
    cy: 330,
    halfW: 118,
    halfH: 118,
    x: 107,
    y: 212,
    w: 236,
    h: 236
  };

  const WALL_PAD = {
    cx: 810,
    cy: 330,
    halfW: 320,
    halfH: 270,
    x: 490,
    y: 60,
    w: 640,
    h: 540
  };

  const PIVOT_CENTER = { x: 416, y: 330 };
  const STORAGE_KEY = 'amber_pantograph_save_v1';

  // Helper: convert normalized [-1, 1] coords to Miniature Pad pixel coords
  function miniPt(nx, ny) {
    return {
      x: MINI_PAD.cx + nx * 102,
      y: MINI_PAD.cy + ny * 102
    };
  }

  // ------------------------------------------------------------------------
  // WEB AUDIO API SOUND ENGINE (Procedural, Zero External Dependencies)
  // ------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.musicEnabled = true;
      this.ambientNodes = null;
      this.lastTraceSound = 0;
      this.lastLinkSound = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.enabled && this.musicEnabled && !this.ambientNodes) {
        this.startAmbient();
      }
    }

    setEnabled(val) {
      this.enabled = val;
      if (!val) {
        this.stopAmbient();
      } else if (this.musicEnabled) {
        this.init();
        this.startAmbient();
      }
    }

    setMusicEnabled(val) {
      this.musicEnabled = val;
      if (!val) {
        this.stopAmbient();
      } else if (this.enabled) {
        this.init();
        this.startAmbient();
      }
    }

    startAmbient() {
      if (!this.ctx || !this.enabled || !this.musicEnabled || this.ambientNodes) return;
      try {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.value = 65.41; // C2 warm cavern drone
        osc2.type = 'triangle';
        osc2.frequency.value = 98.0; // G2 fifth

        filter.type = 'lowpass';
        filter.frequency.value = 220;

        gain.gain.value = 0.035;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start();
        osc2.start();
        this.ambientNodes = { osc1, osc2, gain };
      } catch (_) {
        // Ignore autoplay restrictions until user interacts
      }
    }

    stopAmbient() {
      if (this.ambientNodes) {
        try {
          this.ambientNodes.osc1.stop();
          this.ambientNodes.osc2.stop();
          this.ambientNodes.gain.disconnect();
        } catch (_) {}
        this.ambientNodes = null;
      }
    }

    playTone(freq, duration, type = 'sine', volume = 0.12, slideTo = null) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playLinkageMove() {
      const now = performance.now();
      if (now - this.lastLinkSound < 95) return;
      this.lastLinkSound = now;
      this.playTone(140 + Math.random() * 35, 0.04, 'triangle', 0.025, 110);
    }

    playTracePulse() {
      const now = performance.now();
      if (now - this.lastTraceSound < 65) return;
      this.lastTraceSound = now;
      this.playTone(520 + Math.random() * 140, 0.07, 'sine', 0.055, 680);
    }

    playSegmentComplete() {
      this.playTone(440, 0.12, 'triangle', 0.14, 660);
      setTimeout(() => this.playTone(660, 0.16, 'sine', 0.12, 880), 65);
    }

    playConveyorReverse() {
      this.playTone(180, 0.25, 'sawtooth', 0.12, 95);
      setTimeout(() => this.playTone(320, 0.22, 'square', 0.08, 480), 90);
    }

    playResinDrip() {
      this.playTone(380, 0.09, 'sine', 0.04, 190);
    }

    playDamage() {
      this.playTone(130, 0.28, 'sawtooth', 0.18, 55);
      setTimeout(() => this.playTone(95, 0.22, 'square', 0.12, 48), 50);
    }

    playMisfire() {
      const now = performance.now();
      if (now - this.lastTraceSound < 180) return;
      this.lastTraceSound = now;
      this.playTone(165, 0.08, 'sawtooth', 0.05, 130);
    }

    playVictory() {
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.26, 'triangle', 0.14), idx * 95);
      });
    }

    playGameOver() {
      const notes = [293.66, 261.63, 220, 164.81];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.28, 'sawtooth', 0.11), idx * 120);
      });
    }
  }

  const sound = new SoundEngine();

  // ------------------------------------------------------------------------
  // 8 COMPLETE LEVEL DEFINITIONS
  // ------------------------------------------------------------------------
  const LEVELS = [
    // LEVEL 1 – THE FIRST LINKAGE (Tutorial)
    {
      id: 1,
      title: 'THE FIRST LINKAGE',
      scale: 1.8,
      health: 5,
      nodesCount: 2,
      tutorial: 'Move with WASD/Arrows or Mouse Drag. Hold SPACE (or Activate) to trace the glowing blue line!',
      paths: [
        [[-0.7, 0.0], [0.0, 0.0], [0.7, 0.0]]
      ],
      conveyors: [],
      resinSpawners: [],
      obstacles: []
    },

    // LEVEL 2 – DOUBLE IMPRESSION
    {
      id: 2,
      title: 'DOUBLE IMPRESSION',
      scale: 2.0,
      health: 5,
      nodesCount: 2,
      tutorial: 'Trace both blueprint sections! Notice how the conveyor belt pushes your stylus.',
      paths: [
        [[-0.72, -0.45], [0.0, -0.75], [0.72, -0.45]],
        [[-0.55, 0.45], [0.55, 0.45]]
      ],
      conveyors: [
        { x: -0.82, y: 0.25, w: 1.64, h: 0.42, vx: 1, vy: 0, speed: 46 }
      ],
      resinSpawners: [],
      obstacles: []
    },

    // LEVEL 3 – THE SHIFTING TRACKS
    {
      id: 3,
      title: 'THE SHIFTING TRACKS',
      scale: 2.1,
      health: 5,
      nodesCount: 3,
      tutorial: 'Every 3rd completed segment REVERSES conveyor directions! Watch the moving platform.',
      paths: [
        [[-0.75, -0.6], [0.0, -0.6], [0.75, -0.6], [0.35, 0.1], [-0.35, 0.1], [-0.75, 0.65], [0.75, 0.65]]
      ],
      conveyors: [
        { x: -0.85, y: -0.78, w: 1.7, h: 0.36, vx: 1, vy: 0, speed: 58 },
        { x: -0.85, y: 0.46, w: 1.7, h: 0.36, vx: -1, vy: 0, speed: 58 }
      ],
      resinSpawners: [],
      obstacles: [
        { type: 'slider', x1: -0.5, y1: -0.18, x2: 0.5, y2: -0.18, r: 0.11, speed: 0.85 }
      ]
    },

    // LEVEL 4 – RESIN AWAKENING
    {
      id: 4,
      title: 'RESIN AWAKENING',
      scale: 2.2,
      health: 4,
      nodesCount: 4,
      tutorial: 'Avoid falling & hardening amber resin drips! Multi-node pantograph engaged.',
      paths: [
        [[0.0, -0.8], [0.72, 0.0], [0.0, 0.8], [-0.72, 0.0], [0.0, -0.8]]
      ],
      conveyors: [
        { x: -0.85, y: -0.18, w: 1.7, h: 0.36, vx: 1, vy: 0, speed: 62 }
      ],
      resinSpawners: [
        { x: -0.38, y: -0.98, targetY: 0.45, interval: 3.1, fallSpeed: 72, hardenTime: 2.0 },
        { x: 0.38, y: -0.98, targetY: 0.45, interval: 3.6, fallSpeed: 72, hardenTime: 2.0, offset: 1.6 }
      ],
      obstacles: []
    },

    // LEVEL 5 – THE AMBER MAZE
    {
      id: 5,
      title: 'THE AMBER MAZE',
      scale: 2.3,
      health: 4,
      nodesCount: 4,
      tutorial: 'Navigate interconnected blueprint circuits between opposing conveyors and resin drips.',
      paths: [
        [[-0.8, -0.7], [-0.2, -0.7], [-0.2, -0.1], [0.4, -0.1], [0.4, -0.7], [0.8, -0.7]],
        [[-0.8, 0.65], [-0.2, 0.65], [-0.2, 0.22], [0.8, 0.22], [0.8, 0.65]]
      ],
      conveyors: [
        { x: -0.88, y: -0.85, w: 1.76, h: 0.32, vx: 1, vy: 0, speed: 68 },
        { x: -0.88, y: 0.05, w: 1.76, h: 0.32, vx: -1, vy: 0, speed: 68 }
      ],
      resinSpawners: [
        { x: -0.5, y: -0.98, targetY: 0.65, interval: 2.8, fallSpeed: 88, hardenTime: 2.2 },
        { x: 0.1, y: -0.98, targetY: 0.22, interval: 3.0, fallSpeed: 88, hardenTime: 2.0, offset: 1.2 },
        { x: 0.62, y: -0.98, targetY: 0.65, interval: 3.3, fallSpeed: 88, hardenTime: 2.2, offset: 0.5 }
      ],
      obstacles: [
        { type: 'slider', x1: -0.6, y1: 0.44, x2: 0.6, y2: 0.44, r: 0.1, speed: 1.05 }
      ]
    },

    // LEVEL 6 – FRACTURED BLUEPRINTS
    {
      id: 6,
      title: 'FRACTURED BLUEPRINTS',
      scale: 2.4,
      health: 4,
      nodesCount: 5,
      tutorial: 'Three fractured blueprint relics! Precision tracing required through narrow safe zones.',
      paths: [
        [[-0.78, -0.75], [-0.25, -0.75], [-0.5, -0.25], [-0.78, -0.75]],
        [[0.25, -0.75], [0.78, -0.75], [0.5, -0.25], [0.25, -0.75]],
        [[-0.65, 0.32], [0.0, 0.78], [0.65, 0.32]]
      ],
      conveyors: [
        { x: -0.88, y: -0.55, w: 0.65, h: 0.38, vx: 0, vy: 1, speed: 70 },
        { x: 0.23, y: -0.55, w: 0.65, h: 0.38, vx: 0, vy: -1, speed: 70 },
        { x: -0.78, y: 0.22, w: 1.56, h: 0.32, vx: 1, vy: 0, speed: 75 }
      ],
      resinSpawners: [
        { x: -0.5, y: -0.98, targetY: 0.45, interval: 2.4, fallSpeed: 105, hardenTime: 2.2 },
        { x: 0.0, y: -0.98, targetY: 0.78, interval: 2.2, fallSpeed: 110, hardenTime: 2.2, offset: 0.9 },
        { x: 0.5, y: -0.98, targetY: 0.45, interval: 2.4, fallSpeed: 105, hardenTime: 2.2, offset: 1.5 }
      ],
      obstacles: [
        { type: 'slider', x1: -0.15, y1: -0.5, x2: 0.15, y2: 0.1, r: 0.1, speed: 1.3 }
      ]
    },

    // LEVEL 7 – THE RESIN STORM
    {
      id: 7,
      title: 'THE RESIN STORM',
      scale: 2.5,
      health: 3,
      nodesCount: 6,
      tutorial: 'High pressure! Only 3 mistakes allowed. Fast resin storm & 3 reversing conveyors.',
      paths: [
        [[-0.78, -0.75], [0.78, -0.75], [0.78, 0.0], [-0.78, 0.0], [-0.78, 0.75], [0.78, 0.75]]
      ],
      conveyors: [
        { x: -0.88, y: -0.88, w: 1.76, h: 0.28, vx: 1, vy: 0, speed: 84 },
        { x: -0.88, y: -0.14, w: 1.76, h: 0.28, vx: -1, vy: 0, speed: 84 },
        { x: -0.88, y: 0.6, w: 1.76, h: 0.28, vx: 1, vy: 0, speed: 84 }
      ],
      resinSpawners: [
        { x: -0.62, y: -0.98, targetY: 0.75, interval: 2.0, fallSpeed: 125, hardenTime: 2.1 },
        { x: -0.2, y: -0.98, targetY: 0.35, interval: 2.1, fallSpeed: 130, hardenTime: 2.0, offset: 0.6 },
        { x: 0.22, y: -0.98, targetY: 0.75, interval: 2.0, fallSpeed: 125, hardenTime: 2.1, offset: 1.1 },
        { x: 0.62, y: -0.98, targetY: 0.4, interval: 2.2, fallSpeed: 130, hardenTime: 2.0, offset: 1.6 }
      ],
      obstacles: [
        { type: 'slider', x1: -0.7, y1: -0.38, x2: 0.7, y2: -0.38, r: 0.1, speed: 1.55 },
        { type: 'slider', x1: 0.7, y1: 0.38, x2: -0.7, y2: 0.38, r: 0.1, speed: 1.55 }
      ]
    },

    // LEVEL 8 – THE FINAL IMPRESSION (Boss Puzzle)
    {
      id: 8,
      title: 'THE FINAL IMPRESSION',
      scale: 2.6,
      health: 3,
      nodesCount: 8,
      tutorial: 'FINAL CHAMBER: Engrave the Great Fossil Sigil on the Cavern Wall. Stay sharp!',
      paths: [
        // Outer Octagonal Sigil
        [[0.0, -0.82], [0.58, -0.58], [0.82, 0.0], [0.58, 0.58], [0.0, 0.82], [-0.58, 0.58], [-0.82, 0.0], [-0.58, -0.58], [0.0, -0.82]],
        // Inner Cross Linkage
        [[-0.45, 0.0], [0.0, -0.45], [0.45, 0.0], [0.0, 0.45], [-0.45, 0.0]]
      ],
      conveyors: [
        { x: -0.88, y: -0.72, w: 1.76, h: 0.26, vx: 1, vy: 0, speed: 92 },
        { x: -0.88, y: -0.13, w: 1.76, h: 0.26, vx: -1, vy: 0, speed: 92 },
        { x: -0.88, y: 0.46, w: 1.76, h: 0.26, vx: 1, vy: 0, speed: 92 }
      ],
      resinSpawners: [
        { x: -0.65, y: -0.98, targetY: 0.72, interval: 1.85, fallSpeed: 138, hardenTime: 2.2 },
        { x: -0.22, y: -0.98, targetY: 0.55, interval: 2.0, fallSpeed: 142, hardenTime: 2.2, offset: 0.5 },
        { x: 0.22, y: -0.98, targetY: 0.55, interval: 2.0, fallSpeed: 142, hardenTime: 2.2, offset: 1.0 },
        { x: 0.65, y: -0.98, targetY: 0.72, interval: 1.85, fallSpeed: 138, hardenTime: 2.2, offset: 1.5 }
      ],
      obstacles: [
        { type: 'slider', x1: -0.65, y1: -0.35, x2: 0.65, y2: -0.35, r: 0.095, speed: 1.75 },
        { type: 'slider', x1: 0.65, y1: 0.35, x2: -0.65, y2: 0.35, r: 0.095, speed: 1.75 }
      ]
    }
  ];

  // ------------------------------------------------------------------------
  // SAVE / PROGRESS STATE
  // ------------------------------------------------------------------------
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Math.min(8, parsed.unlockedLevel || 1)),
          bestScores: parsed.bestScores || {},
          completedLevels: parsed.completedLevels || {},
          totalScore: parsed.totalScore || 0
        };
      }
    } catch (_) {}
    return { unlockedLevel: 1, bestScores: {}, completedLevels: {}, totalScore: 0 };
  }

  function writeSave(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  let saveData = loadSave();

  // ------------------------------------------------------------------------
  // DOM REFERENCES
  // ------------------------------------------------------------------------
  const screens = {
    menu: document.getElementById('screen-menu'),
    levels: document.getElementById('screen-levels'),
    howto: document.getElementById('screen-howto'),
    settings: document.getElementById('screen-settings'),
    game: document.getElementById('screen-game')
  };

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const ui = {
    levelGrid: document.getElementById('level-grid'),
    hudLevelNum: document.getElementById('hud-level-num'),
    hudLevelTitle: document.getElementById('hud-level-title'),
    hudScaleBadge: document.getElementById('hud-scale-badge'),
    hudProgressFill: document.getElementById('hud-progress-fill'),
    hudProgressPct: document.getElementById('hud-progress-pct'),
    hudActivations: document.getElementById('hud-activations'),
    hudReversalPips: document.getElementById('hud-reversal-pips'),
    hudConveyorDir: document.getElementById('hud-conveyor-dir'),
    hudHealth: document.getElementById('hud-health'),
    hudTimer: document.getElementById('hud-timer'),
    hudScore: document.getElementById('hud-score'),
    tutorialBanner: document.getElementById('tutorial-banner'),
    eventToast: document.getElementById('event-toast'),
    overlayPause: document.getElementById('overlay-pause'),
    overlayComplete: document.getElementById('overlay-complete'),
    overlayGameover: document.getElementById('overlay-gameover'),
    overlayFinal: document.getElementById('overlay-final'),
    completeTitle: document.getElementById('complete-title'),
    completeScore: document.getElementById('complete-score'),
    completeAccuracy: document.getElementById('complete-accuracy'),
    completeTime: document.getElementById('complete-time'),
    gameoverReason: document.getElementById('gameover-reason'),
    finalScore: document.getElementById('final-score'),
    finalTime: document.getElementById('final-time'),
    btnActivate: document.getElementById('btn-activate'),
    btnLockTrace: document.getElementById('btn-lock-trace'),
    lockStateLabel: document.getElementById('lock-state-label'),
    menuSoundIcon: document.getElementById('menu-sound-icon'),
    menuSoundLabel: document.getElementById('menu-sound-label'),
    btnHudSound: document.getElementById('btn-hud-sound'),
    settingSound: document.getElementById('setting-sound'),
    settingMusic: document.getElementById('setting-music'),
    settingCoords: document.getElementById('setting-coords')
  };

  // ------------------------------------------------------------------------
  // GAME STATE
  // ------------------------------------------------------------------------
  const game = {
    state: 'menu', // 'menu', 'playing', 'paused', 'complete', 'gameover', 'final_anim', 'final'
    levelIdx: 0,
    level: null,
    stylus: { x: MINI_PAD.cx, y: MINI_PAD.cy },
    wallPoint: { x: WALL_PAD.cx, y: WALL_PAD.cy },
    keys: {},
    mouseDragging: false,
    mouseActivate: false,
    spaceActivate: false,
    traceLocked: false,
    segments: [],
    conveyors: [],
    conveyorDir: 1,
    resinDrops: [],
    spawnerTimers: [],
    obstacles: [],
    particles: [],
    crystals: [],
    fossils: [],
    activations: 0,
    health: 5,
    maxHealth: 5,
    invulnTimer: 0,
    shakeTimer: 0,
    accuracy: 100,
    score: 0,
    runTotalScore: 0,
    runTotalTime: 0,
    elapsed: 0,
    animTime: 0,
    finalAnimTimer: 0,
    showCoords: true,
    toastTimer: 0
  };

  // Generate decorative cavern crystals and fossils once
  function initCavernDecor() {
    game.crystals = [
      { x: 42, y: 80, s: 26, angle: 0.3, phase: 0.2 },
      { x: 74, y: 585, s: 32, angle: -0.4, phase: 1.5 },
      { x: 420, y: 48, s: 22, angle: 0.15, phase: 2.4 },
      { x: 432, y: 618, s: 24, angle: -0.25, phase: 3.1 },
      { x: 1158, y: 92, s: 34, angle: -0.35, phase: 0.8 },
      { x: 1152, y: 575, s: 30, angle: 0.42, phase: 2.0 }
    ];
    game.fossils = [
      { x: 560, y: 145, r: 34, rot: 0.2 },
      { x: 1055, y: 155, r: 28, rot: 1.1 },
      { x: 1030, y: 515, r: 38, rot: -0.5 },
      { x: 575, y: 525, r: 26, rot: 2.3 }
    ];
  }
  initCavernDecor();

  // ------------------------------------------------------------------------
  // SCREEN NAVIGATION & LEVEL SELECT
  // ------------------------------------------------------------------------
  function showScreen(name) {
    Object.keys(screens).forEach((k) => {
      screens[k].classList.toggle('active', k === name);
    });
  }

  function renderLevelGrid() {
    ui.levelGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const unlocked = idx + 1 <= saveData.unlockedLevel;
      const completed = !!saveData.completedLevels[lvl.id];
      const best = saveData.bestScores[lvl.id] || 0;

      const btn = document.createElement('button');
      btn.className = `level-tile${unlocked ? '' : ' locked'}${completed ? ' completed' : ''}`;
      btn.disabled = !unlocked;
      btn.innerHTML = `
        <div class="level-tile-top">
          <span>CHAMBER ${lvl.id}</span>
          <span>${completed ? '★ DONE' : unlocked ? 'OPEN' : '🔒 LOCKED'}</span>
        </div>
        <div class="level-tile-title">${lvl.title}</div>
        <div class="level-tile-meta">Scale ${lvl.scale.toFixed(1)}x • ${best > 0 ? `Best: ${best}` : 'Not engraved'}</div>
      `;
      if (unlocked) {
        btn.addEventListener('click', () => {
          sound.init();
          startLevel(idx);
        });
      }
      ui.levelGrid.appendChild(btn);
    });
  }

  // ------------------------------------------------------------------------
  // LEVEL INITIALIZATION
  // ------------------------------------------------------------------------
  function startLevel(idx) {
    game.levelIdx = idx;
    const cfg = LEVELS[idx];
    game.level = cfg;
    game.state = 'playing';

    // Build blueprint segments & sample points
    game.segments = [];
    cfg.paths.forEach((poly) => {
      for (let i = 0; i < poly.length - 1; i++) {
        const a = miniPt(poly[i][0], poly[i][1]);
        const b = miniPt(poly[i + 1][0], poly[i + 1][1]);
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const sampleCount = Math.max(8, Math.ceil(dist / 9));
        const samples = [];
        for (let s = 0; s <= sampleCount; s++) {
          const t = s / sampleCount;
          samples.push({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            traced: false
          });
        }
        game.segments.push({ a, b, samples, completed: false });
      }
    });

    // Place stylus at start of first blueprint segment
    const firstPt = game.segments[0].a;
    game.stylus.x = firstPt.x;
    game.stylus.y = firstPt.y;
    updateWallPoint();

    // Conveyors
    game.conveyors = cfg.conveyors.map((c) => ({
      x: MINI_PAD.cx + c.x * 102,
      y: MINI_PAD.cy + c.y * 102,
      w: c.w * 102,
      h: c.h * 102,
      vx: c.vx,
      vy: c.vy,
      speed: c.speed
    }));
    game.conveyorDir = 1;

    // Resin spawners
    game.resinDrops = [];
    game.spawnerTimers = cfg.resinSpawners.map((sp) => sp.offset || 0);

    // Moving obstacles
    game.obstacles = cfg.obstacles.map((ob) => ({
      ...ob,
      p1: miniPt(ob.x1, ob.y1),
      p2: miniPt(ob.x2, ob.y2),
      rPx: ob.r * 102,
      x: 0,
      y: 0,
      phase: 0
    }));

    game.particles = [];
    game.activations = 0;
    game.health = cfg.health;
    game.maxHealth = cfg.health;
    game.invulnTimer = 0;
    game.shakeTimer = 0;
    game.accuracy = 100;
    game.score = 0;
    game.elapsed = 0;
    game.traceLocked = false;
    game.spaceActivate = false;
    game.mouseActivate = false;

    // Hide overlays
    ui.overlayPause.classList.add('hidden');
    ui.overlayComplete.classList.add('hidden');
    ui.overlayGameover.classList.add('hidden');
    ui.overlayFinal.classList.add('hidden');

    // Tutorial banner
    if (cfg.tutorial) {
      ui.tutorialBanner.textContent = cfg.tutorial;
      ui.tutorialBanner.classList.remove('hidden');
    } else {
      ui.tutorialBanner.classList.add('hidden');
    }

    showScreen('game');
    syncHUD();
  }

  function updateWallPoint() {
    const s = game.level ? game.level.scale : 1.8;
    game.wallPoint.x = WALL_PAD.cx + (game.stylus.x - MINI_PAD.cx) * s;
    game.wallPoint.y = WALL_PAD.cy + (game.stylus.y - MINI_PAD.cy) * s;
  }

  function miniToWall(pt) {
    const s = game.level ? game.level.scale : 1.8;
    return {
      x: WALL_PAD.cx + (pt.x - MINI_PAD.cx) * s,
      y: WALL_PAD.cy + (pt.y - MINI_PAD.cy) * s
    };
  }

  // ------------------------------------------------------------------------
  // HUD UPDATES & TOASTS
  // ------------------------------------------------------------------------
  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function showToast(msg, duration = 2.0) {
    ui.eventToast.textContent = msg;
    ui.eventToast.classList.remove('hidden');
    game.toastTimer = duration;
  }

  function getCompletionPercent() {
    if (!game.segments.length) return 0;
    let total = 0;
    let traced = 0;
    for (const seg of game.segments) {
      total += seg.samples.length;
      for (const sm of seg.samples) {
        if (sm.traced) traced++;
      }
    }
    return total > 0 ? Math.round((traced / total) * 100) : 0;
  }

  function syncHUD() {
    if (!game.level) return;
    ui.hudLevelNum.textContent = `${game.level.id} / ${LEVELS.length}`;
    ui.hudLevelTitle.textContent = game.level.title;
    ui.hudScaleBadge.textContent = `SCALE ${game.level.scale.toFixed(1)}x`;

    const pct = getCompletionPercent();
    ui.hudProgressFill.style.width = `${pct}%`;
    ui.hudProgressPct.textContent = `${pct}%`;

    ui.hudActivations.textContent = game.activations;
    const mod = game.activations % 3;
    const pips = ui.hudReversalPips.querySelectorAll('.pip');
    pips.forEach((pip, i) => {
      pip.classList.toggle('filled', i < mod);
    });

    if (game.conveyors.length === 0) {
      ui.hudConveyorDir.textContent = 'NONE';
      ui.hudConveyorDir.classList.remove('reversed');
    } else if (game.conveyorDir === 1) {
      ui.hudConveyorDir.textContent = '▶ FWD';
      ui.hudConveyorDir.classList.remove('reversed');
    } else {
      ui.hudConveyorDir.textContent = '◀ REV';
      ui.hudConveyorDir.classList.add('reversed');
    }

    // Health pips
    ui.hudHealth.innerHTML = '';
    for (let i = 0; i < game.maxHealth; i++) {
      const pip = document.createElement('span');
      pip.className = `health-pip${i < game.health ? '' : ' lost'}`;
      ui.hudHealth.appendChild(pip);
    }

    ui.hudTimer.textContent = formatTime(game.elapsed);
    ui.hudScore.textContent = game.score;

    const active = isActivating();
    ui.btnActivate.classList.toggle('active', active);
    ui.lockStateLabel.textContent = game.traceLocked ? 'ON' : 'OFF';
  }

  function isActivating() {
    return game.spaceActivate || game.mouseActivate || game.traceLocked;
  }

  // ------------------------------------------------------------------------
  // PARTICLES & FEEDBACK
  // ------------------------------------------------------------------------
  function spawnParticles(x, y, color, count = 8, speed = 75) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      game.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 3,
        color
      });
    }
  }

  // ------------------------------------------------------------------------
  // GAMEPLAY UPDATE LOOP
  // ------------------------------------------------------------------------
  function update(dt) {
    game.animTime += dt;

    if (game.toastTimer > 0) {
      game.toastTimer -= dt;
      if (game.toastTimer <= 0) {
        ui.eventToast.classList.add('hidden');
      }
    }

    // Update particles even during victory animation
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) game.particles.splice(i, 1);
    }

    if (game.state === 'final_anim') {
      game.finalAnimTimer -= dt;
      if (Math.random() < 0.45) {
        spawnParticles(
          WALL_PAD.x + Math.random() * WALL_PAD.w,
          WALL_PAD.y + Math.random() * WALL_PAD.h,
          Math.random() < 0.5 ? '#ffd54f' : '#00e5ff',
          4,
          120
        );
      }
      if (game.finalAnimTimer <= 0) {
        showFinalMasteryScreen();
      }
      return;
    }

    if (game.state !== 'playing') return;

    game.elapsed += dt;
    if (game.invulnTimer > 0) game.invulnTimer -= dt;
    if (game.shakeTimer > 0) game.shakeTimer -= dt;

    // 1. Keyboard movement
    const moveSpeed = 165;
    let mx = 0;
    let my = 0;
    if (game.keys['ArrowLeft'] || game.keys['KeyA']) mx -= 1;
    if (game.keys['ArrowRight'] || game.keys['KeyD']) mx += 1;
    if (game.keys['ArrowUp'] || game.keys['KeyW']) my -= 1;
    if (game.keys['ArrowDown'] || game.keys['KeyS']) my += 1;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      game.stylus.x += (mx / len) * moveSpeed * dt;
      game.stylus.y += (my / len) * moveSpeed * dt;
      sound.playLinkageMove();
    }

    // 2. Conveyor push
    for (const c of game.conveyors) {
      if (
        game.stylus.x >= c.x &&
        game.stylus.x <= c.x + c.w &&
        game.stylus.y >= c.y &&
        game.stylus.y <= c.y + c.h
      ) {
        game.stylus.x += c.vx * c.speed * game.conveyorDir * dt;
        game.stylus.y += c.vy * c.speed * game.conveyorDir * dt;
      }
    }

    // Clamp stylus inside Miniature Blueprint Pad
    const padMargin = 8;
    game.stylus.x = Math.max(MINI_PAD.x + padMargin, Math.min(MINI_PAD.x + MINI_PAD.w - padMargin, game.stylus.x));
    game.stylus.y = Math.max(MINI_PAD.y + padMargin, Math.min(MINI_PAD.y + MINI_PAD.h - padMargin, game.stylus.y));
    updateWallPoint();

    // 3. Blueprint tracing when activated
    if (isActivating()) {
      const traceRadius = 17;
      let hitAny = false;

      for (const seg of game.segments) {
        if (seg.completed) continue;
        let tracedInSeg = 0;

        for (const sm of seg.samples) {
          if (!sm.traced) {
            const d = Math.hypot(game.stylus.x - sm.x, game.stylus.y - sm.y);
            if (d <= traceRadius) {
              sm.traced = true;
              hitAny = true;
              game.score += 10;
              sound.playTracePulse();
              spawnParticles(game.stylus.x, game.stylus.y, '#00e5ff', 2, 45);
              spawnParticles(game.wallPoint.x, game.wallPoint.y, '#ffd54f', 3, 75);
            }
          }
          if (sm.traced) tracedInSeg++;
        }

        // Check segment completion (>= 88% traced snaps to complete)
        if (!seg.completed && tracedInSeg / seg.samples.length >= 0.88) {
          seg.completed = true;
          seg.samples.forEach((s) => (s.traced = true));
          onSegmentActivated(seg);
        }
      }

      if (!hitAny && (mx !== 0 || my !== 0 || game.mouseDragging)) {
        // Off-track while actively tracing gently lowers accuracy
        game.accuracy = Math.max(10, game.accuracy - 6 * dt);
        sound.playMisfire();
      }
    }

    // 4. Update moving obstacles
    for (const ob of game.obstacles) {
      ob.phase += ob.speed * dt;
      const t = (Math.sin(ob.phase) + 1) * 0.5;
      ob.x = ob.p1.x + (ob.p2.x - ob.p1.x) * t;
      ob.y = ob.p1.y + (ob.p2.y - ob.p1.y) * t;

      if (game.invulnTimer <= 0) {
        const d = Math.hypot(game.stylus.x - ob.x, game.stylus.y - ob.y);
        if (d <= ob.rPx + 7) {
          takeDamage('Struck by mechanical cavern obstacle!');
        }
      }
    }

    // 5. Update resin spawners & drops
    game.level.resinSpawners.forEach((sp, i) => {
      game.spawnerTimers[i] -= dt;
      if (game.spawnerTimers[i] <= 0) {
        game.spawnerTimers[i] = sp.interval;
        const start = miniPt(sp.x, sp.y);
        const target = miniPt(sp.x, sp.targetY);
        game.resinDrops.push({
          x: start.x,
          y: start.y,
          targetY: target.y,
          fallSpeed: sp.fallSpeed,
          hardenTime: sp.hardenTime,
          state: 'falling', // 'falling' -> 'hardened'
          timer: 0,
          r: 8
        });
        sound.playResinDrip();
      }
    });

    for (let i = game.resinDrops.length - 1; i >= 0; i--) {
      const drop = game.resinDrops[i];
      if (drop.state === 'falling') {
        drop.y += drop.fallSpeed * dt;
        if (drop.y >= drop.targetY) {
          drop.y = drop.targetY;
          drop.state = 'hardened';
          drop.timer = drop.hardenTime;
          drop.r = 12;
          spawnParticles(drop.x, drop.y, '#ff9800', 5, 50);
        }
      } else {
        drop.timer -= dt;
        if (drop.timer <= 0) {
          game.resinDrops.splice(i, 1);
          continue;
        }
      }

      if (game.invulnTimer <= 0) {
        const d = Math.hypot(game.stylus.x - drop.x, game.stylus.y - drop.y);
        if (d <= drop.r + 6) {
          takeDamage('Engulfed by hardening amber resin!');
        }
      }
    }

    // 6. Check level completion
    if (game.segments.every((s) => s.completed)) {
      onLevelComplete();
    }

    syncHUD();
  }

  function onSegmentActivated(seg) {
    game.activations += 1;
    game.score += 150 * game.level.id;
    sound.playSegmentComplete();

    const mid = { x: (seg.a.x + seg.b.x) * 0.5, y: (seg.a.y + seg.b.y) * 0.5 };
    const wallMid = miniToWall(mid);
    spawnParticles(wallMid.x, wallMid.y, '#4ade80', 14, 110);

    // Every 3rd successful pantograph activation reverses adjacent conveyors!
    if (game.activations % 3 === 0 && game.conveyors.length > 0) {
      game.conveyorDir *= -1;
      sound.playConveyorReverse();
      showToast('⚡ 3RD ACTIVATION — CONVEYORS REVERSED!', 2.2);
    } else if (game.conveyors.length > 0) {
      const rem = 3 - (game.activations % 3);
      showToast(`Segment Engraved! (${rem} to conveyor flip)`, 1.2);
    }
  }

  function takeDamage(reason) {
    game.health -= 1;
    game.invulnTimer = 1.25;
    game.shakeTimer = 0.28;
    game.accuracy = Math.max(0, game.accuracy - 8);
    sound.playDamage();
    spawnParticles(game.stylus.x, game.stylus.y, '#ff4d4f', 12, 95);
    spawnParticles(game.wallPoint.x, game.wallPoint.y, '#ff4d4f', 16, 130);
    showToast('⚠ RESIN / HAZARD HIT!', 1.4);

    if (game.health <= 0) {
      game.state = 'gameover';
      sound.playGameOver();
      ui.gameoverReason.textContent = reason;
      ui.overlayGameover.classList.remove('hidden');
      syncHUD();
    }
  }

  function onLevelComplete() {
    const timeBonus = Math.max(0, Math.round(300 - game.elapsed * 3));
    const accBonus = Math.round(game.accuracy * 5);
    game.score += timeBonus + accBonus;
    game.runTotalScore += game.score;
    game.runTotalTime += game.elapsed;

    // Save progression
    saveData.completedLevels[game.level.id] = true;
    saveData.bestScores[game.level.id] = Math.max(saveData.bestScores[game.level.id] || 0, game.score);
    if (game.level.id >= saveData.unlockedLevel && game.level.id < LEVELS.length) {
      saveData.unlockedLevel = game.level.id + 1;
    }
    writeSave(saveData);

    sound.playVictory();
    syncHUD();

    if (game.level.id === LEVELS.length) {
      // Special victory animation for Level 8
      game.state = 'final_anim';
      game.finalAnimTimer = 2.4;
      showToast('✨ ANCIENT CAVERN SIGIL AWAKENED! ✨', 2.4);
    } else {
      game.state = 'complete';
      ui.completeTitle.textContent = `CHAMBER ${game.level.id} COMPLETE!`;
      ui.completeScore.textContent = game.score;
      ui.completeAccuracy.textContent = `${Math.round(game.accuracy)}%`;
      ui.completeTime.textContent = formatTime(game.elapsed);
      ui.overlayComplete.classList.remove('hidden');
    }
  }

  function showFinalMasteryScreen() {
    game.state = 'final';
    ui.finalScore.textContent = game.runTotalScore || game.score;
    ui.finalTime.textContent = formatTime(game.runTotalTime || game.elapsed);
    ui.overlayFinal.classList.remove('hidden');
  }

  // ------------------------------------------------------------------------
  // CANVAS RENDERING
  // ------------------------------------------------------------------------
  function draw() {
    ctx.save();

    // Screen shake on damage
    if (game.shakeTimer > 0) {
      const mag = game.shakeTimer * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawCavernBackground();
    drawMiniPad();
    drawGiantWall();
    drawPantographLinkage();
    drawParticles();

    ctx.restore();
  }

  function drawCavernBackground() {
    // Rich dark umber stone gradient
    const grad = ctx.createRadialGradient(CANVAS_W * 0.55, CANVAS_H * 0.45, 60, CANVAS_W * 0.5, CANVAS_H * 0.5, 760);
    grad.addColorStop(0, '#2c180b');
    grad.addColorStop(0.6, '#1a0e06');
    grad.addColorStop(1, '#0d0602');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle fossil ammonite spirals etched into cavern stone
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 183, 77, 0.06)';
    ctx.lineWidth = 2;
    for (const f of game.fossils) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.25) {
        const r = (a / (Math.PI * 5)) * f.r;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Glowing amber crystals around cavern perimeter
    for (const c of game.crystals) {
      const pulse = 0.72 + 0.28 * Math.sin(game.animTime * 2.2 + c.phase);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, c.s * 1.9);
      glow.addColorStop(0, `rgba(255, 179, 0, ${0.35 * pulse})`);
      glow.addColorStop(1, 'rgba(255, 111, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, c.s * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Crystal shard polygon
      ctx.fillStyle = `rgba(255, 160, 0, ${0.85 * pulse})`;
      ctx.strokeStyle = '#ffe082';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -c.s);
      ctx.lineTo(c.s * 0.42, -c.s * 0.2);
      ctx.lineTo(c.s * 0.3, c.s * 0.7);
      ctx.lineTo(-c.s * 0.3, c.s * 0.7);
      ctx.lineTo(-c.s * 0.42, -c.s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawMiniPad() {
    // Pad frame
    ctx.save();
    ctx.fillStyle = 'rgba(13, 19, 28, 0.9)';
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
    ctx.lineWidth = 2;
    roundRect(ctx, MINI_PAD.x, MINI_PAD.y, MINI_PAD.w, MINI_PAD.h, 12);
    ctx.fill();
    ctx.stroke();

    // Blueprint grid
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = MINI_PAD.x + 20; gx < MINI_PAD.x + MINI_PAD.w; gx += 20) {
      ctx.beginPath();
      ctx.moveTo(gx, MINI_PAD.y);
      ctx.lineTo(gx, MINI_PAD.y + MINI_PAD.h);
      ctx.stroke();
    }
    for (let gy = MINI_PAD.y + 20; gy < MINI_PAD.y + MINI_PAD.h; gy += 20) {
      ctx.beginPath();
      ctx.moveTo(MINI_PAD.x, gy);
      ctx.lineTo(MINI_PAD.x + MINI_PAD.w, gy);
      ctx.stroke();
    }

    // Label
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.fillText('MINIATURE BLUEPRINT PAD', MINI_PAD.x + 8, MINI_PAD.y - 10);

    // Clip interior
    ctx.beginPath();
    roundRect(ctx, MINI_PAD.x + 2, MINI_PAD.y + 2, MINI_PAD.w - 4, MINI_PAD.h - 4, 10);
    ctx.clip();

    // Draw Conveyors
    for (const c of game.conveyors) {
      drawConveyor(c.x, c.y, c.w, c.h, c.vx * game.conveyorDir, c.vy * game.conveyorDir);
    }

    // Draw Miniature Blueprint Segments
    drawBlueprintSegments(false);

    // Draw Moving Obstacles
    for (const ob of game.obstacles) {
      drawObstacle(ob.x, ob.y, ob.rPx);
    }

    // Draw Resin Drops
    for (const d of game.resinDrops) {
      drawResinDrop(d.x, d.y, d.r, d.state);
    }

    ctx.restore();

    // Stylus coordinates readout
    if (game.showCoords) {
      ctx.fillStyle = 'rgba(255, 224, 130, 0.7)';
      ctx.font = '11px Consolas, monospace';
      const nx = Math.round(game.stylus.x - MINI_PAD.cx);
      const ny = Math.round(game.stylus.y - MINI_PAD.cy);
      ctx.fillText(`STYLUS: (${nx}, ${ny})`, MINI_PAD.x + 8, MINI_PAD.y + MINI_PAD.h + 18);
    }
  }

  function drawGiantWall() {
    ctx.save();
    // Stone slab wall
    const wallGrad = ctx.createLinearGradient(WALL_PAD.x, WALL_PAD.y, WALL_PAD.x + WALL_PAD.w, WALL_PAD.y + WALL_PAD.h);
    wallGrad.addColorStop(0, 'rgba(38, 22, 11, 0.94)');
    wallGrad.addColorStop(1, 'rgba(22, 12, 5, 0.96)');
    ctx.fillStyle = wallGrad;
    ctx.strokeStyle = game.state === 'final_anim' ? '#ffd54f' : 'rgba(255, 168, 38, 0.5)';
    ctx.lineWidth = game.state === 'final_anim' ? 4 : 2.5;
    roundRect(ctx, WALL_PAD.x, WALL_PAD.y, WALL_PAD.w, WALL_PAD.h, 16);
    ctx.fill();
    ctx.stroke();

    // Subtle stone grid
    ctx.strokeStyle = 'rgba(255, 183, 77, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = WALL_PAD.x + 40; gx < WALL_PAD.x + WALL_PAD.w; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx, WALL_PAD.y);
      ctx.lineTo(gx, WALL_PAD.y + WALL_PAD.h);
      ctx.stroke();
    }
    for (let gy = WALL_PAD.y + 40; gy < WALL_PAD.y + WALL_PAD.h; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(WALL_PAD.x, gy);
      ctx.lineTo(WALL_PAD.x + WALL_PAD.w, gy);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffca28';
    ctx.font = '700 12px "Segoe UI", sans-serif';
    const scaleStr = game.level ? game.level.scale.toFixed(1) : '1.8';
    ctx.fillText(`GIANT CAVERN WALL (${scaleStr}x SCALED ENGRAVING)`, WALL_PAD.x + 12, WALL_PAD.y - 10);

    ctx.beginPath();
    roundRect(ctx, WALL_PAD.x + 2, WALL_PAD.y + 2, WALL_PAD.w - 4, WALL_PAD.h - 4, 14);
    ctx.clip();

    // Mirrored Giant Conveyors (visual indicator)
    const s = game.level ? game.level.scale : 1.8;
    for (const c of game.conveyors) {
      const tl = miniToWall({ x: c.x, y: c.y });
      drawConveyor(tl.x, tl.y, c.w * s, c.h * s, c.vx * game.conveyorDir, c.vy * game.conveyorDir, 0.38);
    }

    // Draw Giant Blueprint
    drawBlueprintSegments(true);

    // Mirrored Obstacles & Resin on Giant Wall
    for (const ob of game.obstacles) {
      const wPt = miniToWall(ob);
      drawObstacle(wPt.x, wPt.y, ob.rPx * s, 0.55);
    }
    for (const d of game.resinDrops) {
      const wPt = miniToWall(d);
      drawResinDrop(wPt.x, wPt.y, d.r * s * 0.7, d.state, 0.55);
    }

    ctx.restore();
  }

  function drawBlueprintSegments(isWall) {
    for (const seg of game.segments) {
      const a = isWall ? miniToWall(seg.a) : seg.a;
      const b = isWall ? miniToWall(seg.b) : seg.b;

      // Base un-traced electric blue guide
      ctx.save();
      ctx.strokeStyle = seg.completed ? 'rgba(74, 222, 128, 0.9)' : 'rgba(0, 229, 255, 0.38)';
      ctx.lineWidth = isWall ? 8 : 4;
      ctx.lineCap = 'round';
      if (!seg.completed) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();

      // Individual traced sample glow
      if (!seg.completed) {
        for (const sm of seg.samples) {
          if (!sm.traced) continue;
          const pt = isWall ? miniToWall(sm) : sm;
          ctx.fillStyle = isWall ? '#ffd54f' : '#00e5ff';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isWall ? 6 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Endpoint nodes
      [a, b].forEach((node) => {
        ctx.fillStyle = seg.completed ? '#4ade80' : '#00e5ff';
        ctx.beginPath();
        ctx.arc(node.x, node.y, isWall ? 8 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function drawConveyor(x, y, w, h, dvx, dvy, alpha = 0.85) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(20, 32, 42, 0.8)';
    ctx.strokeStyle = dvx + dvy > 0 ? 'rgba(0, 229, 255, 0.45)' : 'rgba(255, 152, 0, 0.55)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    // Animated chevrons
    ctx.strokeStyle = game.conveyorDir === 1 ? 'rgba(0, 229, 255, 0.65)' : 'rgba(255, 183, 77, 0.75)';
    ctx.lineWidth = 2;
    const offset = (game.animTime * 42) % 24;

    if (Math.abs(dvx) >= Math.abs(dvy)) {
      const dir = dvx >= 0 ? 1 : -1;
      for (let cx = x + 12; cx < x + w - 8; cx += 24) {
        const px = x + ((cx - x + dir * offset + w) % w);
        if (px < x + 6 || px > x + w - 6) continue;
        const cy = y + h * 0.5;
        ctx.beginPath();
        ctx.moveTo(px - 5 * dir, cy - 6);
        ctx.lineTo(px + 4 * dir, cy);
        ctx.lineTo(px - 5 * dir, cy + 6);
        ctx.stroke();
      }
    } else {
      const dir = dvy >= 0 ? 1 : -1;
      for (let cy = y + 12; cy < y + h - 8; cy += 24) {
        const py = y + ((cy - y + dir * offset + h) % h);
        if (py < y + 6 || py > y + h - 6) continue;
        const cx = x + w * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - 6, py - 5 * dir);
        ctx.lineTo(cx, py + 4 * dir);
        ctx.lineTo(cx + 6, py - 5 * dir);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawResinDrop(x, y, r, state, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 1, x, y, r);
    if (state === 'falling') {
      grad.addColorStop(0, '#fff59d');
      grad.addColorStop(0.5, '#ff9800');
      grad.addColorStop(1, '#bf360c');
    } else {
      grad.addColorStop(0, '#ffcc80');
      grad.addColorStop(0.6, '#e65100');
      grad.addColorStop(1, '#4e1d04');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffecb3';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawObstacle(x, y, r, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(game.animTime * 2.5);
    ctx.fillStyle = '#5d2e0d';
    ctx.strokeStyle = '#ff6d00';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.72;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ------------------------------------------------------------------------
  // ARTICULATED PANTOGRAPH LINKAGE RENDERING
  // ------------------------------------------------------------------------
  function solve2LinkIK(ax, ay, bx, by, L1, L2, flip = 1) {
    const dx = bx - ax;
    const dy = by - ay;
    const d = Math.max(10, Math.min(L1 + L2 - 2, Math.hypot(dx, dy)));
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const mx = ax + (a * dx) / d;
    const my = ay + (a * dy) / d;
    return {
      x: mx + flip * ((h * -dy) / d),
      y: my + flip * ((h * dx) / d)
    };
  }

  function drawPantographLinkage() {
    const pMini = game.stylus;
    const pWall = game.wallPoint;
    const O = PIVOT_CENTER;

    // Articulated elbow joints on both sides
    const jMini = solve2LinkIK(O.x, O.y, pMini.x, pMini.y, 175, 175, -1);
    const jWall = solve2LinkIK(O.x, O.y, pWall.x, pWall.y, 340, 340, -1);

    // Draw mechanical linkage beams
    drawBeam(O, jMini, 8);
    drawBeam(jMini, pMini, 7);
    drawBeam(O, jWall, 10);
    drawBeam(jWall, pWall, 9);

    // Cross-stabilizer bar connecting mini & wall arms
    const stabA = { x: (O.x + jMini.x) * 0.5, y: (O.y + jMini.y) * 0.5 };
    const stabB = { x: (O.x + jWall.x) * 0.5, y: (O.y + jWall.y) * 0.5 };
    drawBeam(stabA, stabB, 5);

    // Extra multi-node stabilizer rods for higher levels (nodesCount > 2)
    const nodesCount = game.level ? game.level.nodesCount : 2;
    if (nodesCount >= 3) {
      drawJoint(stabA.x, stabA.y, 6);
      drawJoint(stabB.x, stabB.y, 7);
    }
    if (nodesCount >= 4) {
      const midLink = { x: (jMini.x + jWall.x) * 0.5, y: (jMini.y + jWall.y) * 0.5 };
      drawBeam(jMini, midLink, 4);
      drawBeam(midLink, jWall, 4);
      drawJoint(midLink.x, midLink.y, 7);
    }

    // Central Synchronizer Gear at Pivot O
    drawGear(O.x, O.y, 24, 10, game.animTime * 0.8);
    drawJoint(jMini.x, jMini.y, 8);
    drawJoint(jWall.x, jWall.y, 10);

    // Active tracing laser/energy glow when activated
    const active = isActivating();
    const blink = game.invulnTimer > 0 && Math.floor(game.invulnTimer * 14) % 2 === 0;

    if (!blink) {
      // Miniature Stylus Head
      ctx.save();
      ctx.fillStyle = active ? '#00e5ff' : '#ffb300';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.shadowColor = active ? '#00e5ff' : '#ff9800';
      ctx.shadowBlur = active ? 18 : 8;
      ctx.beginPath();
      ctx.arc(pMini.x, pMini.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Giant Wall Engraving Head
      ctx.save();
      ctx.fillStyle = active ? '#ffd54f' : '#ff9800';
      ctx.strokeStyle = active ? '#00e5ff' : '#fff3b0';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = active ? '#ffd54f' : '#ff6d00';
      ctx.shadowBlur = active ? 24 : 10;
      ctx.beginPath();
      ctx.arc(pWall.x, pWall.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBeam(a, b, width) {
    ctx.save();
    ctx.strokeStyle = '#3e200b';
    ctx.lineWidth = width + 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(0, '#d97706');
    grad.addColorStop(0.5, '#ffb300');
    grad.addColorStop(1, '#b45309');
    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawJoint(x, y, r) {
    ctx.save();
    ctx.fillStyle = '#ffd54f';
    ctx.strokeStyle = '#4e2708';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGear(x, y, r, teeth, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i / (teeth * 2)) * Math.PI * 2;
      const rad = i % 2 === 0 ? r + 5 : r - 3;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    for (const p of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  // ------------------------------------------------------------------------
  // INPUT HANDLING (KEYBOARD + MOUSE)
  // ------------------------------------------------------------------------
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  window.addEventListener('keydown', (e) => {
    if (game.state === 'playing' || game.state === 'paused') {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
    }

    game.keys[e.code] = true;

    if (e.code === 'Space' && game.state === 'playing') {
      sound.init();
      game.spaceActivate = true;
      syncHUD();
    } else if (e.code === 'KeyE' && !e.repeat && game.state === 'playing') {
      sound.init();
      game.traceLocked = !game.traceLocked;
      showToast(game.traceLocked ? '🔒 Trace Lock ON' : '🔓 Trace Lock OFF', 1.0);
      syncHUD();
    } else if (e.code === 'KeyR' && !e.repeat && (game.state === 'playing' || game.state === 'paused' || game.state === 'gameover')) {
      sound.init();
      startLevel(game.levelIdx);
    } else if (e.code === 'Escape' && !e.repeat) {
      if (game.state === 'playing') togglePause(true);
      else if (game.state === 'paused') togglePause(false);
    }
  });

  window.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
    if (e.code === 'Space') {
      game.spaceActivate = false;
      syncHUD();
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (game.state !== 'playing') return;
    sound.init();
    const pt = getCanvasCoords(e.clientX, e.clientY);

    if (e.button === 2) {
      game.mouseActivate = true;
      syncHUD();
      return;
    }

    // Check if clicking inside or near the Miniature Pad
    if (
      pt.x >= MINI_PAD.x - 20 &&
      pt.x <= MINI_PAD.x + MINI_PAD.w + 20 &&
      pt.y >= MINI_PAD.y - 20 &&
      pt.y <= MINI_PAD.y + MINI_PAD.h + 20
    ) {
      game.mouseDragging = true;
      game.stylus.x = Math.max(MINI_PAD.x + 8, Math.min(MINI_PAD.x + MINI_PAD.w - 8, pt.x));
      game.stylus.y = Math.max(MINI_PAD.y + 8, Math.min(MINI_PAD.y + MINI_PAD.h - 8, pt.y));
      updateWallPoint();
      sound.playLinkageMove();
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!game.mouseDragging || game.state !== 'playing') return;
    const pt = getCanvasCoords(e.clientX, e.clientY);
    game.stylus.x = Math.max(MINI_PAD.x + 8, Math.min(MINI_PAD.x + MINI_PAD.w - 8, pt.x));
    game.stylus.y = Math.max(MINI_PAD.y + 8, Math.min(MINI_PAD.y + MINI_PAD.h - 8, pt.y));
    updateWallPoint();
    sound.playLinkageMove();
  });

  window.addEventListener('mouseup', () => {
    game.mouseDragging = false;
    game.mouseActivate = false;
    syncHUD();
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------------
  // BUTTON WIRING
  // ------------------------------------------------------------------------
  function togglePause(pause) {
    if (pause && game.state === 'playing') {
      game.state = 'paused';
      ui.overlayPause.classList.remove('hidden');
    } else if (!pause && game.state === 'paused') {
      game.state = 'playing';
      ui.overlayPause.classList.add('hidden');
    }
  }

  function toggleSoundAll() {
    sound.init();
    const next = !sound.enabled;
    sound.setEnabled(next);
    ui.settingSound.checked = next;
    ui.menuSoundIcon.textContent = next ? '🔊' : '🔇';
    ui.menuSoundLabel.textContent = next ? 'ON' : 'OFF';
    ui.btnHudSound.textContent = next ? '🔊' : '🔇';
  }

  document.getElementById('btn-play').addEventListener('click', () => {
    sound.init();
    game.runTotalScore = 0;
    game.runTotalTime = 0;
    startLevel(0);
  });

  document.getElementById('btn-levels').addEventListener('click', () => {
    sound.init();
    renderLevelGrid();
    showScreen('levels');
  });

  document.getElementById('btn-howto').addEventListener('click', () => {
    sound.init();
    showScreen('howto');
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    sound.init();
    showScreen('settings');
  });

  document.getElementById('btn-levels-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-howto-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-settings-back').addEventListener('click', () => showScreen('menu'));

  document.getElementById('btn-menu-sound').addEventListener('click', toggleSoundAll);
  ui.btnHudSound.addEventListener('click', toggleSoundAll);

  ui.settingSound.addEventListener('change', (e) => {
    sound.setEnabled(e.target.checked);
    ui.menuSoundIcon.textContent = e.target.checked ? '🔊' : '🔇';
    ui.menuSoundLabel.textContent = e.target.checked ? 'ON' : 'OFF';
    ui.btnHudSound.textContent = e.target.checked ? '🔊' : '🔇';
  });

  ui.settingMusic.addEventListener('change', (e) => sound.setMusicEnabled(e.target.checked));
  ui.settingCoords.addEventListener('change', (e) => {
    game.showCoords = e.target.checked;
  });

  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    saveData = { unlockedLevel: 1, bestScores: {}, completedLevels: {}, totalScore: 0 };
    writeSave(saveData);
    renderLevelGrid();
    showToast('Progress Reset!', 1.5);
  });

  document.getElementById('btn-hud-restart').addEventListener('click', () => startLevel(game.levelIdx));
  document.getElementById('btn-hud-pause').addEventListener('click', () => togglePause(game.state === 'playing'));

  document.getElementById('btn-resume').addEventListener('click', () => togglePause(false));
  document.getElementById('btn-pause-restart').addEventListener('click', () => startLevel(game.levelIdx));
  document.getElementById('btn-pause-menu').addEventListener('click', () => {
    game.state = 'menu';
    showScreen('menu');
  });

  document.getElementById('btn-next-level').addEventListener('click', () => {
    if (game.levelIdx + 1 < LEVELS.length) {
      startLevel(game.levelIdx + 1);
    }
  });
  document.getElementById('btn-replay-level').addEventListener('click', () => startLevel(game.levelIdx));
  document.getElementById('btn-complete-menu').addEventListener('click', () => {
    game.state = 'menu';
    showScreen('menu');
  });

  document.getElementById('btn-retry').addEventListener('click', () => startLevel(game.levelIdx));
  document.getElementById('btn-gameover-menu').addEventListener('click', () => {
    game.state = 'menu';
    showScreen('menu');
  });

  document.getElementById('btn-play-again').addEventListener('click', () => {
    game.runTotalScore = 0;
    game.runTotalTime = 0;
    startLevel(0);
  });
  document.getElementById('btn-final-menu').addEventListener('click', () => {
    game.state = 'menu';
    showScreen('menu');
  });

  // Interactive Activate & Lock buttons on bottom bar
  ui.btnActivate.addEventListener('mousedown', () => {
    sound.init();
    game.mouseActivate = true;
    syncHUD();
  });
  ui.btnActivate.addEventListener('touchstart', (e) => {
    e.preventDefault();
    sound.init();
    game.mouseActivate = true;
    syncHUD();
  });
  window.addEventListener('touchend', () => {
    game.mouseActivate = false;
    syncHUD();
  });

  ui.btnLockTrace.addEventListener('click', () => {
    sound.init();
    game.traceLocked = !game.traceLocked;
    syncHUD();
  });

  // ------------------------------------------------------------------------
  // MAIN ANIMATION LOOP (requestAnimationFrame + Delta Time)
  // ------------------------------------------------------------------------
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (screens.game.classList.contains('active')) {
      update(dt);
      draw();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();

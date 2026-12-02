# AMBER PANTOGRAPH

An interactive 2D mechanical puzzle game featuring amber-resin pantograph mechanisms, blueprint tracing, conveyor reversals, and challenging physics-based gameplay.

---

## Game Concept & Objective

Set inside mysterious fossilized amber caverns, **AMBER PANTOGRAPH** puts you in control of an ancient amber-resin pantograph linkage. Your objective is to guide the miniature stylus across the **Miniature Blueprint Pad** so the connected mechanical linkage scales and engraves the **Electric Blue** blueprint patterns onto the **Giant Cavern Wall**, while managing reversing conveyor belts, falling and hardening amber resin drips, and moving mechanical obstacles.

---

## Core Mechanics

- **Scaled Pantograph Linkage:** Movement of the miniature stylus on the left Blueprint Pad is scaled onto the Giant Cavern Wall by the level's scaling factor (`1.8x` in Level 1 up to `2.6x` in Level 8), rendered with an articulated multi-bar mechanical linkage and central synchronizer gear.
- **Blueprint Tracing & Activation:** Hold **Space**, right-click, hold the **ACTIVATE PANTOGRAPH** button, or toggle **Trace Lock (`E`)** while moving along the blueprint segments to engrave them. Completing `88%` or more of a segment snaps it to `100%` complete and counts as a successful pantograph activation. Tracing off-track while activated lowers accuracy.
- **Every-3rd-Activation Conveyor Reversal:** Conveyor belts push your stylus in their active direction when you cross them. Every **3rd successful pantograph activation** automatically reverses all conveyor directions (`▶ FWD` ↔ `◀ REV`).
- **Hardening Resin Drips & Moving Obstacles:** Starting in Level 3–4+, sliding mechanical obstacles and dripping amber resin hazards (which fall and temporarily harden into puddles) damage your health/mistakes remaining and reduce accuracy on contact.

---

## Implemented Levels

All **8 chambers** are playable and unlock sequentially (saved via `localStorage`):

1. **Level 1 – THE FIRST LINKAGE** (`1.8x` scale, 5 health): Tutorial chamber with a straight-line blueprint and interactive instructions; no conveyors or resin hazards.
2. **Level 2 – DOUBLE IMPRESSION** (`2.0x` scale, 5 health): Two separate blueprint sections with a basic horizontal conveyor belt.
3. **Level 3 – THE SHIFTING TRACKS** (`2.1x` scale, 5 health): Introduces every-3rd-activation conveyor reversals with two opposing conveyors and a moving mechanical obstacle.
4. **Level 4 – RESIN AWAKENING** (`2.2x` scale, 4 health): Introduces slow falling and hardening amber resin drips, a diamond blueprint, and a 4-node pantograph linkage.
5. **Level 5 – THE AMBER MAZE** (`2.3x` scale, 4 health): Interconnected blueprint circuits with opposing conveyors, multiple resin spawners, and a moving obstacle.
6. **Level 6 – FRACTURED BLUEPRINTS** (`2.4x` scale, 4 health): Three fractured blueprint relics with vertical and horizontal conveyors, faster resin drips, and a diagonal obstacle.
7. **Level 7 – THE RESIN STORM** (`2.5x` scale, 3 health): High-pressure zigzag blueprint with 3 reversing conveyors, 4 fast resin spawners, dual obstacles, and limited mistakes.
8. **Level 8 – THE FINAL IMPRESSION** (`2.6x` scale, 3 health): Boss-style chamber featuring an octagonal outer sigil and inner cross linkage, fast resin hazards, 3 reversing conveyors, dual obstacles, and a special cavern awakening animation upon completion.

---

## Gameplay Instructions & Controls

### Keyboard
- **`WASD` / `Arrow Keys`**: Move miniature stylus
- **`Space`** (hold): Activate pantograph & trace blueprint
- **`E`**: Toggle Trace Lock (continuous tracing)
- **`R`**: Restart current level
- **`Esc`**: Pause / Resume game

### Mouse & UI
- **Click & Drag** inside the Miniature Blueprint Pad: Move miniature stylus
- **Right-Click** (hold) or hold **ACTIVATE PANTOGRAPH** button: Activate & trace
- **Trace Lock** button: Toggle continuous tracing
- **HUD Buttons**: Sound toggle, Restart, Pause

---

## Features

- Main Menu with **Play Game**, **Level Selection**, **How to Play**, **Settings**, and **Sound Toggle**
- Real-time HUD displaying Level, Scale Ratio, Blueprint %, Activation Counter & 3-pip Reversal Meter, Conveyor Direction (`▶ FWD` / `◀ REV` / `NONE`), Health Pips, Timer, and Score
- Level Complete, Game Over (with failure reason), Pause, and **AMBER PANTOGRAPH MASTERED!** final victory screens
- Procedural HTML5 Canvas artwork (cavern glow, pulsing amber crystals, fossil spirals, conveyors, resin drips, particles, and articulated linkage)
- Procedural Web Audio API sound effects and ambient cavern drone (no external audio files required)
- `localStorage` persistence for unlocked levels, completed chambers, and best scores

---

## Technologies Used

- **HTML5** (structure & `<canvas>` stage)
- **CSS3** (responsive layout, arcade UI, overlays)
- **Vanilla JavaScript** (`requestAnimationFrame` delta-time loop, Web Audio API, `localStorage`, Canvas 2D API)

---

## Project Folder Structure

```text
Amber Pantograph/
├── index.html
├── style.css
├── script.js
├── README.md
└── assets/
    ├── images/
    │   └── .gitkeep
    └── audio/
        └── .gitkeep
```

---

## How to Run the Game Locally

1. Clone or download this repository.
2. Open `index.html` directly in any modern browser (Chrome, Edge, Firefox), **or** serve the folder with a local static server:
   ```bash
   npx serve .
   ```
   and open the displayed `localhost` URL.

---

## Credits

- **Game Design & Development:** Sangamithra (`sangamithra03`)
- Built with pure HTML5, CSS3, Vanilla JavaScript, and the HTML5 Canvas API.

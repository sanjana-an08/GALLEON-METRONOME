# GALLEON METRONOME — The Sunken Ship Challenge

A 2D HTML5 Canvas rhythm-platformer set inside a drowned 17th-century Spanish galleon kept alive by a colossal cursed brass metronome.

## How to Run
Open `index.html` directly in any modern browser (classic ordered scripts are used so it works over both `file://` and local HTTP servers with zero build step).

## Controls
| Action | Keyboard | Mouse |
| :--- | :--- | :--- |
| Move Left / Right | `A` / `D` or `←` / `→` | — |
| Jump (coyote time, jump buffer, variable height) | `W`, `↑`, or `Space` | — |
| Beat Dash (sync with tick for **PERFECT** boost & invulnerability!) | `Shift`, `J`, or `K` | **Right-Click** (aims toward cursor side) |
| Slide Pendulum Weight Up / Down along rigging | Hold `Q` (Up) / `E` (Down) | **Left-Drag** weight/track or **Scroll Wheel** |
| Switch Focused Pendulum Rigging | `Tab` | Hover or click target rigging |
| Toggle Audio Mute | `M` | Click top-right HUD audio panel |
| Pause / Resume | `P` or `Esc` | — |
| Restart Current Deck | `R` | — |

## Two-Level Progression
1. **Deck I — The Flooded Gun Deck (`84 BPM`)**: Introduces beat-phasing oak planks (odd beats `1·3` vs even beats `2·4`), telegraphing steam vents, a swinging anchor pendulum, and a mid-ship Checkpoint Bell. Collect **3 Chronometer Relics** to open the Extraction Hatch.
2. **Deck II — The Chronometer Core (`112 BPM`)**: Raises the tempo with beat-driven sliding brass bulkheads, twin opposite-phase pendulums, tighter phasing gauntlets, and the Grand Extraction Bell finale.

## Project Structure
```text
├── index.html          # Game shell, canvas, and nautical UI overlays
├── styles.css          # Deep abyssal brass theme & responsive 16:9 stage
├── src/
│   ├── config.js       # Logical resolution, physics tuning, timing windows, states
│   ├── utils.js        # Math, collision (AABB / circle-rect), PRNG, ranking
│   ├── audio.js        # Procedural Web Audio metronome tick/tock & SFX synthesizer
│   ├── input.js        # Keyboard input manager with pressed/released edge tracking
│   ├── metronome.js    # BPM clock, 4/4 beat phase, timing evaluator, pendulum angle
│   ├── levels.js       # Level 1 & Level 2 factory definitions with checkpoints & relics
│   ├── entities.js     # Player, ParticleSystem, and Camera
│   ├── renderer.js     # Layered Canvas renderer, colossal metronome, diver, HUD & rhythm bar
│   ├── game.js         # Fixed-timestep game loop, state machine, collisions & progression
│   └── main.js         # App bootstrap & UI button wiring
└── README.md
```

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
| Activate Target Platform (Level 1 Victory) | Stand on plate or press `F` / `Enter` | — |
| Toggle Audio Mute | `M` | Click top-right HUD audio panel |
| Pause / Resume | `P` or `Esc` | — |
| Restart Current Deck | `R` | — |

## Rigging-Ballast Metronome System
- Every swinging pendulum acts as a **Ballast Rig** linked via a pulsing rigging cable to a **moving carriage platform**.
- Slide the brass ballast weight **UP** (`Q` / drag up) to **speed up BPM** or **DOWN** (`E` / drag down) to **slow down BPM**, locking it into the glowing golden target notch (`±6 BPM` tolerance with gentle magnetic detent snap).
- Synchronized rigs phase-lock their coupled platforms to the ship's required tempo, turn seafoam-emerald, and award a `+200` `TEMPO SYNCED!` bonus.
- **Special Rule — Every 3rd Activation:** On activation `2`, `5`, `8`, … a flashing warning alerts you (`⚠ REV IN 1!`). On the **3rd activation** (`3`, `6`, `9`, …), adjacent conveyor lanes smoothly reverse direction (`FORWARD ›››` ↔ `REVERSE ‹‹‹`).
- Both **all 3 Chronometer Relics** and **all Ballast Rigs synchronized** are required to unlock each deck's Extraction Bell Hatch.

## Two-Level Progression
1. **Level 1 — Sunlit Ship Deck (`84 BPM`, beginner-friendly)**: A bright single-screen wooden ship deck with **1 pendulum mechanism** (`65 → 84 BPM`), **1 coupled conveyor lane**, and **1 Target Platform** with the Extraction Bell (zero hazards!).
2. **Level 2 — Damaged Engine Deck (`112 BPM`)**: A darker, battered lower galleon engine hold with **2 independent conveyor lanes** (`LANE A · PORT` & `LANE B · STARBOARD`), **2 separate target platforms** (`TARGET A` & `TARGET B`), `3` pendulum ballast rigs, rusty gears, broken ropes & chains, glowing energy cores, arcing spark coils, multiple catwalks, bulkheads, steam vents, and `3` Core Relics to unlock the Grand Chronometer Altar.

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

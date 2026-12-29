# GALLEON METRONOME — The Sunken Ship Challenge

A polished 2D HTML5 Canvas rhythm-platformer set inside a sunken 17th-century Spanish galleon powered by a colossal brass metronome. Works out of the box with zero build step — open `index.html` directly over `file://` or any static HTTP server.

## Controls
| Action | Keyboard | Mouse |
| :--- | :--- | :--- |
| Move Left / Right | `A` / `D` or `←` / `→` | — |
| Jump (coyote time, jump buffer, variable height) | `W`, `↑`, or `Space` | — |
| Beat Dash (sync with tick for **PERFECT** boost & invulnerability) | `Shift`, `J`, or `K` | **Right-Click** (aims toward cursor side) |
| Slide Pendulum Weight Up / Down | Hold `Q` (Up) / `E` (Down) | **Left-Drag** weight/track or **Scroll Wheel** |
| Switch Focused Pendulum Rig | `Tab` | Hover or click target rigging |
| Activate Target Platform | Stand on plate or `F` / `Enter` | — |
| Pause / Resume | `P` or `Esc` | Click top-right `II` button |
| Restart Screen / Instant Restart | `R` (options) / `Shift+R` (instant) | Click top-right `↻` button |
| Quick Start / Advance / Retry (Menus) | `Enter` | Overlay buttons |
| Toggle Audio Mute | `M` | Click top-right `♪` button |

## Two Playable Levels
1. **Level 1 — Sunlit Ship Deck (`84 BPM`, beginner-friendly)**: Bright single-screen honey-oak wooden ship deck bathed in sunlit turquoise water with **1 pendulum mechanism**, **1 coupled conveyor lane**, **2 stationary cannon ballast obstacles**, outer platform **boundary bumpers**, and **1 Target Platform** with a semicircular brass Synchronization Meter. Fill the meter to `100%` and activate the Target Platform to complete Level 1.
2. **Level 2 — Damaged Engine Deck (`112 BPM` dynamic)**: A darker, battered lower engine hold featuring:
   - **Dynamic Tempo Shifts** every `14 s` (`112 → 96 → 128 → 104 BPM`) with `4 s` warnings and ghost target notches.
   - **Two Independent Conveyor Lanes** (`LANE A · PORT` & `LANE B · STARBOARD`) and **Two Separate Target Platforms** (`TARGET A` & `TARGET B`).
   - **Timed Dual-Target Sync Window (`22 s`)** once the first target is activated.
   - **Every-3rd-Activation Reversal Rule:** Reverses adjacent conveyor lanes, flips hazard saw-gear spin directions, toggles the `bh_rev_1` bulkhead gate, and reverses `m_l2_upper` — preceded by clear pulsing warning banners & audio signals.
   - **Obstacles & Atmosphere:** `4` beat-surging moving cannon ballast carts, `3` rotating hazard saw-gears, `3` hydraulic bulkheads, `2` steam vents, `2` narrow precision calibration zones (`1.85×` faster sync lock), rusty gears, broken ropes/chains, glowing energy cores, arcing spark coils, and `3` Core Relics unlocking the Grand Chronometer Altar.

## Polish & Features
- **Smooth Transitions & Feedback:** Abyssal fade-in curtain between levels/restarts, crimson hurt & seafoam sync vignette pulses, beat-driven camera thump, and screen shake.
- **Full Telemetry HUD:** Displays game title, current level, synchronization meter (`%`, bar, & rigs synced), live timer (`MM:SS`), activation count with reversal countdown (`REV IN X`), remaining attempts, score/combo, and clickable `II` / `↻` / `♪` buttons.
- **Screens:** Start (Title), Pause (live snapshot), Restart Options (deck or full voyage reset), Level Complete (Level 1 sunburst/bubble victory animation), Game Over, and Victory (Level 2 celestial astrolabe beam victory animation).
- **Procedural Web Audio:** Deep ocean-current wash, submerged drone, ambient bubble pops, clockwork tick/tock, oiled ratchet clicks, bulkhead thuds, reversal warnings, sonar countdown pings, and distinct victory fanfares for both levels.
- **Persistent Best Score** stored via `localStorage`.

## Project Structure
```text
├── index.html          # Game shell, 16:9 stage canvas, and all screen overlays
├── styles.css          # Deep abyssal brass styling & smooth overlay transitions
├── src/
│   ├── config.js       # Resolution, fixed-timestep rate, physics, pendulum & timing config
│   ├── utils.js        # Math, AABB, circle-rect MTV, world bounds, BPM conversion, time format
│   ├── audio.js        # Procedural Web Audio ambience, clockwork & warning synthesizer
│   ├── input.js        # Unified keyboard & pointer input (drag, wheel, right-click dash)
│   ├── metronome.js    # BPM clock with continuous beat-phase preservation across shifts
│   ├── levels.js       # Level 1 & Level 2 handcrafted factories
│   ├── entities.js     # Player, ParticleSystem, and Camera
│   ├── renderer.js     # Layered Canvas renderer, distinct biomes, HUD & victory animations
│   ├── game.js         # Fixed-timestep loop, collisions, state machine & progression
│   └── main.js         # App bootstrap, overlay binding & Enter quick-action shortcuts
└── README.md
```

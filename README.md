# THE LAST JOURNEY

> **Play Live:** https://gouthambb.github.io/THE_LAST_JOURNEY/

A story-driven **2D top-down zombie survival shooter** built with HTML5 Canvas and vanilla JavaScript — featuring a **50-stage single-player campaign** and a **PvPvE Ruined City Arena** mode.

---

## Game Modes

### 1. Story Campaign (50 Stages)
- Travel across **10 distinct territories** (5 stages each), from the *Abandoned Railway Station* to the *Final Safe-Zone Territory*, fighting to reunite a father with his son.
- **Companions:**
  - **Ramon** (Combat Support, joins Stage 7)
  - **Elena** (Dedicated Healer, joins Stage 18 — heals both Father and Ramon with a green healing beam, no weapon)
- **Unique Boss Encounters:** 5 boss archetypes (`brute`, `phantom`, `plague`, `stalker`, `harbinger`) that start disguised as a fleeing injured human leaving a blood trail before transforming once ≥ 50% of the stage's zombies are hunted.
- **Dynamic Story:** Animated intro sequence, ruined-city skyline cutscenes with rain/embers/sunrise lighting, voice-over clips, clues, and dead-companion-aware stage notes.
- **Guaranteed Economy:** Starting ammo of `50` bullets, guaranteed ammo boxes on every stage (`2×` on boss stages), and an emergency `+12` ammo drop if you run dry.

### 2. PvPvE Arena — Ruined City (`2560×1920`)
- Large dusk intersection arena with a **smooth Follow Camera**, world-bounds clamping, and viewport spatial culling.
- **Exact Swept Bullet Collision:** Segment-vs-AABB & segment-vs-circle intersection so fast bullets stop cleanly on buildings, thin concrete barricades, and wrecked vehicles with impact sparks.
- **3 Zombie Classes:** `Sprinter` (fast flanker), `Brute` (armored hulk with telegraphed charge), and `Toxic Spitter` (lobs AoE acid pools).
- **3 AI Rival Squads:** `BRAVO-1`, `CHARLIE-1`, and `DELTA-1` contest the **3 red-flare Supply Drops** (`ALPHA`, `WEST`, `EAST`). First squad to `100` points wins!
- **6-Skill Tactical Hotbar (`Q`, `E`, `3`, `4`, `5`, `6`):**
  - `Q` — Adrenaline Dash
  - `E` — Field Medkit
  - `3` — Frag Grenade
  - `4` — Sentry Turret
  - `5` — Thermal Scan
  - `6` — Ballistic Shield
- **Respawning Pickups:** Health (`+5 HP / +10 AP`), Ammo (`+30`), Shield, and Crusher crates (`14s` respawn).
- **Tactical HUD:** Scoreboard, HP/AP bars, ammo & power-up counts, live minimap/radar, and kill feed.

---

## Controls

| Action | Desktop | Mobile (Landscape) |
|---|---|---|
| Move | `W` `A` `S` `D` / Arrow Keys | On-screen D-pad |
| Aim & Shoot | Mouse + Left Click | Touch & drag on canvas, release to fire |
| Shield / Crusher (Campaign) | `Q` / `E` | `SHIELD` / `CRUSHER` buttons |
| Arena Skills | `Q`, `E`, `3`, `4`, `5`, `6` | — |
| Rematch (Arena) | `R` | — |
| Pause / Map | `Esc` or `P` / `M` | Top-right Pause button |

> On mobile devices in portrait mode, a prompt asks you to rotate to landscape for the best experience.

---

## Project Structure

```
THE_LAST_JOURNEY/
├── index.html              # App shell, HUD, mobile controls, script tags (?v=XX cache-busting)
├── style.css               # Desktop & mobile responsive styling
├── AGENT.md                # Detailed developer & AI agent handoff guide
├── ASSET_CREDITS.md        # CC0 1.0 attribution for audio & prop assets
├── data/arenas/
│   └── ruined_city.json    # Data-driven 2560x1920 PvP Arena layout
├── assets/
│   ├── audio/              # Music, SFX, and 75 Kokoro voice-over clips
│   └── props/              # CC0 .webp environmental sprites
└── src/
    ├── audio.js            # Web Audio & HTMLAudio mixer
    ├── save.js             # LocalStorage save/load
    ├── story.js            # Stages, clues, notes & dialogue scripts
    ├── maps.js             # 50-stage procedural map generator & collision
    ├── camera.js           # Follow camera & viewport spatial culling
    ├── arena.js            # Ruined City Arena loader & renderer
    ├── arena_entities.js   # Object-pooled Sprinter/Brute/Spitter zombies & video hook
    ├── arena_pvp.js        # AI rival squads, 6 skills, pickups, minimap & scoreboard
    ├── environments.js     # 10 campaign territory themes & lighting
    ├── weapons.js          # Swept bullet collision & particles
    ├── art.js              # Hand-drawn 2D canvas renderer
    ├── player.js           # Father controller & abilities
    ├── companions.js       # Ramon (combat) & Elena (healer)
    ├── enemies.js          # Campaign zombie AI, boss disguise & unstuck logic
    ├── bosses.js           # 5 boss archetypes & AoE mechanics
    ├── waves.js            # Enemy & pickup spawning
    ├── ui.js               # Menus, intro/cutscene animations & Journey Map
    └── game.js             # Main loop, input & mode switching
```

---

## Running Locally

No build step or dependencies required. Serve the folder with any static HTTP server:

```bash
python3 -m http.server 8766
```

Then open **http://localhost:8766** in your browser.

---

## Credits & License

Licensed under the [MIT License](LICENSE). All bundled external audio and `.webp` prop sprites are credited in [ASSET_CREDITS.md](ASSET_CREDITS.md).

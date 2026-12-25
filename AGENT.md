# AGENT.md — THE LAST JOURNEY

Developer & AI agent handoff guide for **THE LAST JOURNEY**, a 50-stage, story-driven 2D top-down zombie survival shooter built with HTML5 Canvas and vanilla JavaScript (`window.TLJ` namespace).

---

## 1. Project Architecture & File Structure

```
THE_LAST_JOURNEY/
├── index.html              # App shell, HUD, mobile controls, overlay modals, cache-busted script tags
├── style.css               # Desktop & mobile responsive styles, HUD, overlays, portrait-lock screen
├── ASSET_CREDITS.md        # CC0 1.0 attribution for bundled audio & prop sprites
├── AGENT.md                # This handoff guide
├── README.md               # Public project overview, controls & GitHub Pages link
├── LICENSE                 # MIT License
├── .github/workflows/
│   └── ci-deploy.yml       # JS/JSON/asset validation CI + GitHub Pages auto-deploy
├── data/arenas/
│   └── ruined_city.json    # Data-driven 2560x1920 PvPvE Ruined City Arena config
├── assets/
│   ├── audio/              # Background music (.m4a/.mp3), SFX (.wav), and 75 Kokoro voice clips (voices/)
│   └── props/              # CC0 .webp environmental prop sprites (oak-autumn, pine-summer, handcart, truck, bus, rubble, streetlamp)
└── src/
    ├── audio.js            # Web Audio API + HTMLAudio music/SFX/voice mixer & channel controls
    ├── save.js             # LocalStorage save/load (stage, HP, ammo, inventory, companion state)
    ├── story.js            # 50 stage names, clues, story notes, intro/cutscene/boss/reunion scripts
    ├── maps.js             # 1280x720 (16x9 @ 80px) procedural map generator, rigid walls, solid props, BFS flowfield
    ├── camera.js           # Follow camera with smooth lerp, clamping, screenToWorld() & spatial culling
    ├── arena.js            # Data-driven PvP Arena loader & dusk renderer (file:// fallback included)
    ├── arena_entities.js   # Object-pooled Sprinter/Brute/Spitter zombies, acid pools & video overlay hook
    ├── arena_pvp.js        # AI rival squads, 6 skills (Q/E/3/4/5/6), pickups, scoreboard, minimap & kill feed
    ├── environments.js     # 10 territory themes (5 stages each), continuous ground/track/road rendering
    ├── weapons.js          # Swept segment-vs-AABB & segment-vs-circle bullet collisions, impact particles
    ├── art.js              # Hand-drawn 2D canvas renderer (Father, Ramon, Elena, zombies, bosses, buildings, props, exits)
    ├── player.js           # Father movement, aiming, shooting, 50-bullet start, Shield (Q) & Crusher (E)
    ├── companions.js       # Ramon (combat support) & Elena (dedicated healer — no weapon)
    ├── enemies.js          # Zombie AI, boss stuck recovery, 50%-kill boss transform trigger, fleeing human disguise
    ├── bosses.js           # 5 boss archetypes (brute, phantom, plague, stalker, harbinger) & AoE/phase logic
    ├── waves.js            # Stage enemy/pickup spawning (guaranteed ammo boxes, 2x on boss stages, rare Shield/Crusher)
    ├── ui.js               # Menus, intro animation, cutscenes, Journey Map, stage-complete notes, audio mixer
    └── game.js             # Main loop, input (desktop + mobile touch-drag aim), collisions, stage transitions
```

---

## 2. Key Systems & Implemented Progress

### Gameplay & Progression
- **50-Stage Campaign:** 10 distinct territories (5 stages each), progressing from Railway Station & Surroundings (Stages 1–5) to Final Safe-Zone Territory (Stages 46–50).
- **Enemy-Elimination Exit:** Exit remains `LOCKED` (red) until all enemies in the stage are eliminated, then unlocks (`EXIT: UNLOCKED`, green) to advance.
- **Ammo & Economy (`src/player.js`, `src/waves.js`, `src/game.js`):**
  - Player starts with `50` bullets.
  - Every stage spawns at least 1 ammo box (`12 → 26` bullets); boss stages (`stage % 5 === 0`) spawn `2` ammo boxes.
  - If ammo hits `0` with no uncollected ammo box on the map, an emergency `+12` ammo crate spawns on a reachable floor tile.
- **Companions (`src/companions.js`, `src/art.js`):**
  - **Ramon** (joins Stage 7): Combat support with `10 HP`.
  - **Elena** (joins Stage 18): **Dedicated healer** (`bulletDamage: 0`, no gun). Independently heals both Father and Ramon when injured (`+1 HP`, green healing beam + floating `+1 HP`), respecting cooldown and `maxHp`.
  - **Dead-Companion-Aware Story (`src/ui.js`, `src/game.js`):** Stage completion notes rewrite references to fallen companions, and the `ACT 4 — THE TRUTH` mother reveal only triggers if Ramon joined and died.

### Maps, Collision & Visuals
- **Rigid Walls & Solid Props (`src/maps.js`, `src/weapons.js`):**
  - `1280×720` logical arena (`16×9` grid of `80px` cells), guaranteed solvable via BFS.
  - Environmental props (`tree`, `car`, `crate`, `rubble`) have physical collision footprints (`colRadius`) enforced in `resolveCircleWalls()` for both characters and bullets.
  - Props are centered inside their `80×80` floor cell (`±4px` jitter) to prevent vehicles from overlapping adjacent building edges.
  - Clear corridors: Tier 0 keeps the railway track (`r === 4`) and connecting road (`c === 10..11`, `r === 1..3`) clear of buildings; Tiers 1 & 2 keep `r === 4` clear.
- **Unified Hand-Illustrated Buildings & Continuous Terrain (`src/art.js`, `src/environments.js`):**
  - Adjacent wall cells merge via `adjN`/`adjS`/`adjW`/`adjE` into continuous roofs (shingles, skylights, chimneys, drop shadows) and south facades (windows, doorways, awnings).
  - Continuous terrain replaces grid-editor tiles (crushed gravel ballast, timber sleepers, twin steel rails, concrete platforms, asphalt parking & crosswalks).
- **Boss Disguise & Unstuck AI (`src/art.js`, `src/enemies.js`, `src/bosses.js`):**
  - Disguised bosses initially appear as an injured fleeing human leaving a blood trail, never attacking until ≥ 50% of stage zombies are hunted (or hero closes within `95px`), then transform into their boss archetype.
  - Active bosses detect corner/obstacle stalls (`< 4px` movement over `0.55s`) and steer away cleanly.
  - Stage 50 final boss triggers the Phase 2 revival cutscene once boss HP drops to `≤ 32%`.

### Mobile & Desktop UI
- **Desktop:** Full HUD (`.hud-top-left`, `.journey-map`, `.player-health-panel`, `.abilities-panel` with `Q`/`E`, map & pause buttons).
- **Mobile (`@media (pointer: coarse), (max-width: 900px)`):**
  - Portrait orientation (`@media (max-width: 900px) and (orientation: portrait)`) shows `#rotate-overlay` prompting landscape mode.
  - Landscape hides desktop HUD cards and shows only: compact top-left HP/ammo bar, top-right Pause button, bottom-left D-pad, bottom-right `SHIELD` / `CRUSHER` buttons, and **touch-drag aim-and-shoot** on the canvas (dashed trajectory line + single shot on release).
- **Dev Flags (`src/game.js`, `src/ui.js`):**
  - `ENABLE_DEV_STAGE_SKIP` is `false` for release (`P` pauses, Journey Map locks undiscovered future stages).

---

## 3. Guidelines for Future Agents

1. **No build step:** All scripts load directly in `index.html` in dependency order. Always bump the `?v=XX` query string on modified `.js` / `.css` files in `index.html` so browsers don't serve cached versions.
2. **Syntax check:** Validate JS edits quickly with JavaScriptCore before testing:
   ```zsh
   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -e "var window = {}; var TLJ = {}; function Image() {}" src/maps.js src/art.js
   ```
3. **CSS cascade:** Keep mobile landscape overrides at the **bottom** of `style.css` and verify balanced braces (`{` / `}`).
4. **Local preview:** Serve with `python3 -m http.server 8765 --directory /Users/user/Downloads/Projects/Portfolio/THE_LAST_JOURNEY`.

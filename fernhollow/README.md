# Fernhollow

A fast side-scrolling forest game where you play a cat of the Mossbank clan.
This is the **foundation build**: movement, terrain, camera, menus and the
plumbing that hunting and clan life will plug into.

Everything here is original: the world (the Hollow), the four clans (Mossbank,
Reedwater, Cinderfell, Galecrest), the ranks and all the art, which is drawn
in code at start-up (no image files).

## Run it

- **Windows app:** download `Fernhollow-portable.exe` from the repo's
  [latest release](https://github.com/Jayan-Singha/games/releases/latest).
- **Develop:** `npm install`, then `npm run dev` and open http://localhost:8080
  (rebuilds when you save). `npm run typecheck` checks types, `npm run build`
  makes `dist/`.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move | ← → or A D | Left stick / d-pad |
| Sprint | Shift or X | X, RB, RT |
| Jump (hold for higher) | Space or Z | A |
| Crouch / stalk | ↓ or S | Down |
| Pounce | Crouch, then Jump | Down + A |
| Drop off a branch | Tap ↓ twice | Tap down twice |
| Pause | Esc or P | Start |
| Fullscreen / debug view | F11 / F3 | |

## How the code is laid out

```
src/
  main.ts                 Phaser game setup and scene list
  config.ts               ALL tuning numbers (speeds, jump, camera...)
  scenes/                 Boot (makes art) -> Menu -> Play (+ Hud, Pause)
  entities/PlayerCat.ts   Cat movement and custom tile physics
  input/Controls.ts       Keyboard + gamepad -> actions ("jump", "sprint")
  core/
    events.ts             Typed event bus ("player:pounce", "territory:enter"...)
    GameSystem.ts         Plug-in interface for big features + SystemManager
    GameState.ts          Save data (profile, checkpoints, hunting, clan)
    CameraRig.ts          Look-ahead side-scroller camera
  world/
    tiles.ts              Tile types and slope shapes
    Level.ts              Collision queries on a level
    LevelBuilder.ts       Short "pen" API for drawing levels
    levels/forestTest.ts  The test level
    TerrainRenderer.ts    Paints terrain into canvas chunks
    Parallax.ts Props.ts Ambience.ts   Background, decorations, light motes
  ui/Menu.ts              Menus and the controls panel
  art/                    Procedural cat sprite sheet and forest art
  data/clans.ts prey.ts   Clans, ranks, prey species (data only for now)
  systems/
    hunting/HuntingSystem.ts   Placeholder: knows prey spawns, hears stalk/pounce
    clan/ClanSystem.ts         Placeholder: player's clan, territory tracking
```

### Adding the next big features

- **Hunting:** fill in `HuntingSystem` (prey entities at `prey-spawn` markers,
  senses, chases). It already receives `player:stalk` and `player:pounce`.
- **Clan life:** grow `ClanSystem` (camp at the `camp` marker, clanmates, ranks,
  duties). Territory changes already fire `territory:enter`.
- **New system:** implement `GameSystem` and register it in
  `PlayScene.createSystems()`. Use the event bus rather than reaching into
  other systems.
- **New levels:** write a function with `LevelBuilder` like `forestTest.ts`.

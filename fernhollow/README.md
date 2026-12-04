# Fernhollow

A fast side-scrolling forest game where you play a cat of the Mossbank clan.
This is the **foundation build**: movement, terrain, camera, menus and the
plumbing that hunting and clan life will plug into.

Everything here is original: the world (the Hollow), the four clans (Mossbank,
Reedwater, Cinderfell, Galecrest), the ranks and all the art, which is drawn
in code at start-up (no image files) and turned into crisp pixel art.

The game runs at 640x360 and scales up with square pixels. The title screen is
a living forest scene: 4 locations x 4 seasons x day/night, with weather and
wildlife. The season and time follow the real date and clock (southern
hemisphere aware); the gameplay level uses the same season and time.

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
| Title screen: scene / season / day-night | Q E / R / T | |

## How the code is laid out

```
src/
  main.ts                 Phaser game setup and scene list
  config.ts               ALL tuning numbers (speeds, jump, camera...)
  scenes/                 Boot (makes art) -> Menu -> Play (+ Hud, Pause)
  entities/PlayerCat.ts   Cat movement, climbing and custom pixel physics
  entities/CatRig.ts      Procedural cat body: IK legs that plant paws on the ground or bark, springy tail
  data/catLook.ts         Cat build sliders, coat colours, patterns, eye colours -> rig sizes and colours
  scenes/CustomizeScene.ts  "Your cat" menu with a live preview
  input/Controls.ts       Keyboard + gamepad -> actions ("jump", "sprint")
  core/
    events.ts             Typed event bus ("player:pounce", "territory:enter"...)
    GameSystem.ts         Plug-in interface for big features + SystemManager
    GameState.ts          Save data (profile, checkpoints, hunting, clan)
    CameraRig.ts          Look-ahead side-scroller camera
  world/
    tiles.ts              Tile types used by the level plan
    trees.ts              Tree sizes and their climbable trunks
    Level.ts              Turns the tile plan into an uneven per-pixel terrain mask; collision queries
    LevelBuilder.ts       Short "pen" API for drawing levels
    levels/forestTest.ts  The test level
    TerrainRenderer.ts    Paints the natural pixel terrain into canvas chunks
    Backdrop.ts Props.ts  Parallax background and decorations (seasonal)
  ui/Menu.ts              Menus and the controls panel
  art/                    Pixelizer, cat sprite sheet
  scenery/                Title scenes: palettes (season x time), painting
                          primitives, 4 scene layouts, critter sprites,
                          Ambience (weather + wildlife), SceneryView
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

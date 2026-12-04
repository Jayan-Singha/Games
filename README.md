# Fun Games

Small original games. Each one is a single HTML file, and each one is also built into a Windows app automatically.

## Download for Windows

Go to **[Releases → Latest games](https://github.com/Jayan-Singha/games/releases/latest)** and pick a game:

- `Name-portable.exe` runs straight away, nothing to install.
- `Name-Setup.exe` installs it with Start menu and desktop shortcuts.

Windows may say "Windows protected your PC" because the games aren't code-signed. Click **More info**, then **Run anyway**.

## Play in the browser

[jayan-singha.github.io/games](https://jayan-singha.github.io/games/)

| Game | What it is |
| --- | --- |
| [Vinecrawl](vinecrawl/) | Snake-style: grow a vine through a garden bed and eat berries without tangling. Arrow keys / WASD, or the on-screen pad on touch screens. |
| [Crossfield](crossfield/) | Noughts and crosses: twigs against berries. Play the computer on Easy, Medium or Hard (unbeatable), or a friend on the same device. |
| [Fernhollow](fernhollow/) | Side-scrolling forest adventure as a clan cat. Early foundation build: running, sprinting, slopes, jumping, stalking and pouncing through a test forest. Hunting and clan life are coming. Keyboard or gamepad. |

## How it works

- Each small game lives in its own folder as `index.html`.
- Bigger games (like Fernhollow) are TypeScript projects with their own `package.json`; `npm run build` makes a `dist/` folder.
- `desktop/` wraps a game in an [Electron](https://www.electronjs.org/) window. `node build.js <game>` packages it.
- On every push to `main`, GitHub Actions builds the `.exe` files and updates the release (`.github/workflows/windows-apps.yml`) and republishes the website (`.github/workflows/pages.yml`).

To add a game: put it in a new folder, add it to `GAMES` in `desktop/build.js` (with `build: true` if it has its own build step), to the `matrix` in `windows-apps.yml`, to the `cp` line in `pages.yml`, and to the table above.

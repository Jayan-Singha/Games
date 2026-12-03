// Usage: node build.js <game-folder> [--dir]
// Copies the game into this app and packages it with electron-builder.
// Simple games are a single ../<game>/index.html. Games with `build: true` have
// their own package.json: we install and build them, then copy their dist/ folder.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const GAMES = {
  vinecrawl: { title: 'Vinecrawl', appId: 'com.jayansingha.vinecrawl', width: 680, height: 900 },
  crossfield: { title: 'Crossfield', appId: 'com.jayansingha.crossfield', width: 600, height: 900 },
  fernhollow: { title: 'Fernhollow', appId: 'com.jayansingha.fernhollow', width: 1280, height: 760, build: true, background: '#0b1410' },
};

const name = process.argv[2];
const game = GAMES[name];
if (!game) { console.error(`Unknown game "${name}". Known: ${Object.keys(GAMES).join(', ')}`); process.exit(1); }

const here = __dirname;
fs.rmSync(path.join(here, 'game'), { recursive: true, force: true });
fs.mkdirSync(path.join(here, 'game'));
const gameDir = path.join(here, '..', name);
if (game.build) {
  execSync('npm ci', { stdio: 'inherit', cwd: gameDir });
  execSync('npm run build', { stdio: 'inherit', cwd: gameDir });
  fs.cpSync(path.join(gameDir, 'dist'), path.join(here, 'game'), { recursive: true });
} else {
  fs.copyFileSync(path.join(gameDir, 'index.html'), path.join(here, 'game', 'index.html'));
}
fs.writeFileSync(path.join(here, 'game.json'), JSON.stringify(game, null, 2));

const config = {
  appId: game.appId,
  productName: game.title,
  executableName: game.title,
  directories: { output: path.join('dist', name) },
  files: ['main.js', 'game.json', 'game/**'],
  win: { target: [{ target: 'portable', arch: ['x64'] }, { target: 'nsis', arch: ['x64'] }] },
  portable: { artifactName: `${game.title}-portable.exe` },
  nsis: { artifactName: `${game.title}-Setup.exe`, oneClick: true, createDesktopShortcut: true },
  linux: { target: ['dir'] },
};
fs.writeFileSync(path.join(here, 'builder.json'), JSON.stringify(config, null, 2));

const extra = process.argv.slice(3).join(' ');
execSync(`npx electron-builder --config builder.json --publish never ${extra}`, { stdio: 'inherit', cwd: here });

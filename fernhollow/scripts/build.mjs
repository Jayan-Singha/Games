// Bundles the game into dist/ (index.html + game.js).
//   node scripts/build.mjs          -> production build
//   node scripts/build.mjs --serve  -> dev server with rebuild on save (http://localhost:8080)
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const serve = process.argv.includes('--serve');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'public'), dist, { recursive: true });

const options = {
  entryPoints: [join(root, 'src', 'main.ts')],
  bundle: true,
  // A classic (non-module) script so the game also runs from file:// inside the desktop app.
  format: 'iife',
  target: 'es2022',
  outfile: join(dist, 'game.js'),
  minify: !serve,
  sourcemap: serve ? 'inline' : false,
  define: { 'process.env.NODE_ENV': serve ? '"development"' : '"production"' },
  // Fonts are embedded so the game works offline and from file://.
  loader: { '.woff2': 'dataurl' },
  logLevel: 'info',
};

if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: dist, port: 8080 });
  console.log(`Fernhollow dev server: http://localhost:${port}`);
} else {
  await esbuild.build(options);
}

import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const file = path => new URL(path, import.meta.url);
const read = path => readFile(file(path), 'utf8');
const [shell, styles, license, threeLicense, bundle] = await Promise.all([
  read('src/shell.html'),
  read('src/style.css'),
  read('LICENSE'),
  read('node_modules/three/LICENSE'),
  build({
    absWorkingDir: import.meta.dirname,
    entryPoints: ['src/app.mjs'],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    write: false,
    charset: 'utf8',
    minify: true,
    legalComments: 'inline'
  })
]);

const script = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = shell.replace('/* styles */', () => styles)
  .replace('/* application */', () => `/* Studio Mixer\n${license} */\n/* Three.js\n${threeLicense} */\n${script}`);
if (!page.includes(styles) || !page.includes(script)) throw new Error('Missing inline resources.');
await mkdir(file('docs'), { recursive: true });
await writeFile(file('docs/index.html'), page);
await writeFile(file('docs/.nojekyll'), '');
console.log(`Built docs/index.html (${Math.round(Buffer.byteLength(page) / 1024)} KiB)`);

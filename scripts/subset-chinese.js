// Optional maintenance tool. Pass the folder containing the two unzipped
// Glow Sans SC v0.93 faces. The checked-in web fonts need no build step.
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { collection } from '../src/i18n/collection.js';
import { halls } from '../src/i18n/locale.js';
import { words } from '../src/i18n/words.js';
import { chapters } from '../src/world/decks.js';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node scripts/subset-chinese.js <folder-with-otf-files>');

function subset(face, output, text) {
  const characters = [...new Set(text.match(/[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/gu))].sort().join('');
  execFileSync('pyftsubset', [
    join(dir, 'GlowSansSC-' + face + '.otf'), '--text=' + characters,
    '--flavor=woff2', '--desubroutinize', '--no-hinting', '--no-recalc-timestamp',
    '--name-IDs=0,1,2,3,4,5,6,13,14,16,17', '--layout-features=',
    '--output-file=assets/glow-sans/' + output + '.woff2',
  ], { stdio: 'inherit' });
  console.log(face, characters.length, 'characters');
}

const files = (await readdir('src', { recursive: true })).filter(path => path.endsWith('.js'));
const sources = await Promise.all(['index.html', ...files.map(path => join('src', path))]
  .map(path => readFile(path, 'utf8')));
subset('Normal-Regular', 'regular', sources.join(''));
subset('Normal-Medium', 'medium', [
  ...Object.values(halls).map(([title]) => title),
  ...Object.values(collection).map(entry => entry.title),
  ...chapters.map(chapter => words[chapter.title]),
  ...['Museum of Ancient Software Engineering', 'Controls', 'Museum guide', 'Could not open the museum',
    'THE CORE', 'MARS OBSERVATION LOUNGE', 'THE GLASS WALK', 'Lift to the Glass Bridge', 'Lift to Hall XI', 'North galleries']
    .map(key => words[key]),
].join(''));

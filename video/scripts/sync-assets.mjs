import {cpSync, mkdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(root, 'public', 'story');
mkdirSync(dest, {recursive: true});
for (const f of ['01-work.svg', '02-slips.svg', '03-registers.svg', '04-voice.svg', 'avatar.svg']) {
  cpSync(join(root, '..', 'design', 'story', f), join(dest, f));
}
console.log('synced design/story -> public/story');

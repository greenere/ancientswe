import { rm } from 'node:fs/promises';
import { bookEnabled, buildSite } from './site.js';

await rm('dist', { recursive: true, force: true });
const guestbook = process.env.VERCEL === '1' && bookEnabled;
await buildSite('dist', { guestbook });
console.log('Built dist/. Shared guestbook ' + (guestbook ? 'enabled.' : 'disabled.'));

import { cp, lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

export const bookEnabled = Boolean(process.env.MASE_DATABASE_URL && process.env.MASE_RATE_SECRET);
export const siteFiles = ['index.html', 'style.css', 'src', 'assets', 'vendor'];

export function page(html, enabled = bookEnabled, apiOrigin = '') {
  if (!enabled) return html;
  if (apiOrigin && !/^https:\/\/[a-z0-9-]+\.fly\.dev$/.test(apiOrigin)) {
    throw new Error('Expected an HTTPS Fly app origin');
  }
  const flag = apiOrigin ? 'data-guestbook="' + apiOrigin + '"' : 'data-guestbook';
  return html.replace('<html lang="en">', '<html lang="en" ' + flag + '>');
}

// Only browser code, display assets and their licenses belong in a release.
// The caller always builds into an empty directory, never on top of an old site.
export async function buildSite(dir, { guestbook = false, apiOrigin = '' } = {}) {
  await mkdir(dir, { recursive: true });
  for (const path of siteFiles) {
    const dest = join(dir, path);
    if (path === 'index.html') {
      await writeFile(dest, page(await readFile(path, 'utf8'), guestbook, apiOrigin));
    } else {
      await cp(path, dest, {
        recursive: true,
        filter: async src => {
          const name = basename(src);
          if (name.startsWith('.') || src === join('assets', 'orbit.jpg')) return false;
          const stat = await lstat(src);
          return stat.isDirectory() || (stat.isFile() && (/\.(js|css|jpg|png|svg|woff2)$/.test(name)
            || name === 'LICENSE' || name === 'Chakra-Petch-OFL.txt'));
        },
      });
    }
  }
}

import { cp, lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

const { MASE_DATABASE_URL, MASE_SQLITE_PATH, MASE_RATE_SECRET } = process.env;
if (MASE_DATABASE_URL && MASE_SQLITE_PATH) throw new Error('Choose one guestbook database');
export const bookEnabled = Boolean((MASE_DATABASE_URL || MASE_SQLITE_PATH) && MASE_RATE_SECRET);
export const siteFiles = ['index.html', 'style.css', 'src', 'assets', 'vendor'];

export function page(html, enabled = bookEnabled, apiOrigin = '', attendance = !!apiOrigin) {
  if (!enabled) return html;
  if (apiOrigin && !/^https:\/\/[a-z0-9-]+\.fly\.dev$/.test(apiOrigin)) {
    throw new Error('Expected an HTTPS Fly app origin');
  }
  const flag = apiOrigin ? 'data-guestbook="' + apiOrigin + '"' : 'data-guestbook';
  return html.replace('<html lang="en">', '<html lang="en" ' + flag + (attendance ? ' data-attendance' : '') + '>');
}

// Only browser code, display assets and their licenses belong in a release.
// The caller always builds into an empty directory, never on top of an old site.
export async function buildSite(dir, { guestbook = false, apiOrigin = '', root = '.', revision } = {}) {
  await mkdir(dir, { recursive: true });
  for (const path of siteFiles) {
    const source = join(root,path);
    const dest = join(dir, path);
    if (path === 'index.html') {
      let html = page(await readFile(source, 'utf8'), guestbook, apiOrigin);
      if (revision) {
        if (!/^[a-f0-9]{40,64}$/.test(revision)) throw Error('Expected a full Git revision');
        html=html.replace('<head>', '<head>\n  <meta name="source-revision" content="'+revision+'">');
      }
      await writeFile(dest, html);
    } else {
      await cp(source, dest, {
        recursive: true,
        filter: async src => {
          const name = basename(src);
          if (name.startsWith('.') || src === join(root, 'assets', 'orbit.jpg')) return false;
          const stat = await lstat(src);
          return stat.isDirectory() || (stat.isFile() && (/\.(js|css|jpg|png|svg|woff2)$/.test(name)
            || name === 'LICENSE' || name === 'Chakra-Petch-OFL.txt'));
        },
      });
    }
  }
}

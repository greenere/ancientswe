import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { siteFiles, page, buildSite } from '../scripts/site.js';
import { views } from '../src/photo.js';
import { buildTours } from '../src/tours.js';
import { stations } from '../src/shift.js';

test('the static entry only opts into the book when enabled', async () => {
  const html = await readFile('index.html','utf8');
  assert.doesNotMatch(page(html, false), /data-guestbook/);
  assert.match(page(html, true), /<html [^>]*data-guestbook>/);
  assert.equal(page(html, true).replace(' data-guestbook',''), html);
  assert.match(page(html, true, 'https://demo.fly.dev'), /data-guestbook="https:\/\/demo.fly.dev"/);
  assert.match(page(html, true, 'https://demo.fly.dev'), / data-attendance>/);
  assert.doesNotMatch(page(html, true), /data-attendance/);
  assert.throws(() => page(html, true, 'https://demo.fly.dev/"onload="bad'));
  assert.deepEqual(siteFiles,['index.html','style.css','src','assets','vendor']);
});

test('Pages release includes guide photographs, fonts and licenses without a backend', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'mase-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await buildSite(dir);
  assert.deepEqual((await readdir(dir)).sort(), [...siteFiles].sort());
  const html = await readFile(join(dir, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /data-guestbook|data-attendance|\.fly\.dev/);
  assert.match(html, /src="src\/start\.js"/);
  for (const entry of ['start.js', 'main.js', 'world/quality.js']) await access(join(dir, 'src', entry));
  const images = [...views.map(view => view.id), ...buildTours([]).map(tour => tour.image), 'sunday'];
  for (const id of new Set(images)) await access(join(dir, 'assets/views', id + '.jpg'));
  const css = await readFile(join(dir, 'style.css'), 'utf8');
  const fonts = Array.from(css.matchAll(/url\((assets\/[^)]+\.woff2)\)/g), match => match[1]);
  assert.ok(fonts.includes('assets/glow-sans/regular.woff2'));
  assert.ok(fonts.includes('assets/glow-sans/medium.woff2'));
  for (const font of fonts) {
    const data = await readFile(join(dir, font));
    assert.equal(data.toString('ascii', 0, 4), 'wOF2', font);
  }
  await access(join(dir, 'assets/arrival.jpg'));
  await access(join(dir, 'vendor/three/LICENSE'));
  await access(join(dir, 'assets/Chakra-Petch-OFL.txt'));
  await access(join(dir, 'assets/glow-sans/LICENSE'));
});

test('night shift follows the three seals to the ticket desk', async () => {
  const ids = [...stations.map(s=>s.id), 'ticket-for-two'];
  const tour = buildTours(ids.map(id=>({id}))).find(t=>t.shift);
  assert.deepEqual(tour.stops.map(s=>s.work.id), ids);
  await access('assets/views/'+tour.image+'.jpg');
});

test('a publication is pinned to a commit even with staged or untracked files',async t=>{
  const { withRevision }=await import('../scripts/revision.js');
  const { execFileSync }=await import('node:child_process');
  const { writeFile,mkdir }=await import('node:fs/promises');
  const repo=await mkdtemp(join(tmpdir(),'mase-revision-'));
  t.after(()=>rm(repo,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim();
  git('init','-q');
  for (const dir of ['assets','src','vendor']) {
    await mkdir(join(repo,dir));
    await writeFile(join(repo,dir,'old.js'),'old');
  }
  await writeFile(join(repo,'style.css'),'original');
  await writeFile(join(repo,'index.html'),'<html lang="en"><head></head></html>');
  git('add','.');
  git('-c','user.name=Visitor','-c','user.email=local@example.invalid','commit','-qm','First');
  const commit=git('rev-parse','HEAD');
  await writeFile(join(repo,'style.css'),'edited');
  git('add','style.css');
  await writeFile(join(repo,'src','new.js'),'not ready');
  await withRevision('HEAD',async(root,revision)=>{
    const output=join(repo,'out');
    await buildSite(output,{root,revision});
    assert.equal(revision,commit);
    assert.equal(await readFile(join(output,'style.css'),'utf8'),'original');
    await assert.rejects(access(join(output,'src','new.js')));
    assert.ok((await readFile(join(output,'index.html'),'utf8')).includes(commit));
  },repo);
  assert.equal(git('show',':style.css'),'edited');
});

// Run in a fresh local visit. Rendering through the real reader catches
// temporary inspection maps retained by a shared shadow pass on mobile.
import { viewingSpot } from '../src/inspection.js';
import { isChinese, switchLanguage } from '../src/i18n/locale.js';

export async function checkReaders(ctx = window.__museum) {
  const { player, museum, renderer, openPanel } = ctx;
  const gl = renderer.getContext();
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const start = player.rig.position.clone();
  const { yaw, pitch } = player;
  const zh = isChinese();
  if (!document.getElementById('panel').classList.contains('hidden') || player.seated) {
    throw new Error('Start from the gallery floor with the reader closed.');
  }
  const check = id => {
    const error = gl.getError();
    if (error) throw new Error(id + ' WebGL error ' + error);
  };
  check('before inspection');
  try {
    for (const [i, work] of museum.exhibits.entries()) {
      const pose = viewingSpot(work, ctx);
      if (!pose) throw new Error('Missing viewing position for ' + work.id);
      openPanel(work, pose);
      if (i % 8 === 0) switchLanguage();
      if (!document.getElementById('p-title').textContent.trim()) throw new Error('Blank title for ' + work.id);
      await nextFrame();
      check(work.id);
    }
  } finally {
    if (zh !== isChinese()) switchLanguage();
    if (!document.getElementById('panel').classList.contains('hidden')) document.getElementById('panel-close').click();
    player.place(start.x, start.z, yaw, start.y);
    player.look(0, -pitch);
  }
  await nextFrame();
  check('after inspection');
  return { readers: museum.exhibits.length };
}

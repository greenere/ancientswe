// HTML overlays: curator panel, hall banner, prompt and the floor-plan minimap.

const $ = (id) => document.getElementById(id);
const MAP_W = 212, MAP_H = 226;

export class UI {
  constructor(museum) {
    this.museum = museum;
    this.panelOpen = false;
    this.current = null;
    this.widgetCleanup = null;
    this.mapMode = 1; // 0 off, 1 small, 2 big
    this.mapBase = null;
    $('panel-close').addEventListener('click', () => this.onClose?.());
    this.fit();
    window.addEventListener('resize', () => this.fit());
  }

  // Scale the interface with the window, so it keeps the same share of the screen at any
  // window size or browser zoom (sizes in style.css are multiplied by --ui). Reading text
  // in the curator panel shrinks less; phones keep the full size.
  fit() {
    const w = window.innerWidth, h = window.innerHeight;
    const k = w < 760 ? 1 : Math.min(w / 2016, h / 1150);
    const root = document.documentElement.style;
    root.setProperty('--ui', Math.min(1.15, Math.max(0.7, k)).toFixed(3));
    root.setProperty('--ui-read', Math.min(1.1, Math.max(0.84, k)).toFixed(3));
    this.mapBase = null; // redraw the minimap at its new size
  }

  setPrompt(ex, touch = false) {
    const p = $('prompt'), c = $('crosshair'), tap = $('tap-examine');
    if (ex && !this.panelOpen) {
      $('prompt-text').textContent = ex.title;
      p.classList.toggle('hidden', touch);
      tap.classList.toggle('hidden', !touch);
      c.classList.add('on');
    } else {
      p.classList.add('hidden');
      tap.classList.add('hidden');
      c.classList.remove('on');
    }
  }

  openPanel(ex, ctx) {
    this.closeWidget();
    this.current = ex;
    this.panelOpen = true;
    const h = ex.hall;
    $('p-hall').textContent = h.num ? `Hall ${h.roman} · ${h.title}` : ex.series ? `${h.title} · ${ex.series}` : h.title;
    $('panel').style.setProperty('--hall', ex.accent || h.accent || '#7fe3ff');
    $('p-title').textContent = ex.title;
    $('p-date').textContent = ex.date;
    $('p-cat').textContent = ex.cat;
    $('p-prov').textContent = ex.provenance || 'Recovered from the Late Silicon strata';
    const body = $('p-body');
    body.innerHTML = '';
    for (const para of ex.long || [ex.short]) {
      const p = document.createElement('p');
      if (para.startsWith('NOTE:')) { p.className = 'note'; p.innerHTML = para.slice(5).trim(); }
      else p.innerHTML = para;
      body.appendChild(p);
    }
    const w = $('p-widget');
    w.innerHTML = '';
    if (ex.widget) this.widgetCleanup = ex.widget(w, ctx) || null;
    $('panel').classList.remove('hidden');
    $('panel').scrollTop = 0;
    this.setPrompt(null);
  }

  closeWidget() {
    if (this.widgetCleanup) { try { this.widgetCleanup(); } catch { /* ignore */ } }
    this.widgetCleanup = null;
  }

  closePanel() {
    this.closeWidget();
    this.panelOpen = false;
    this.current = null;
    $('panel').classList.add('hidden');
    $('p-widget').innerHTML = '';
  }

  showHall(h) {
    const b = $('hall-banner');
    if (!h) return;
    $('hb-num').textContent = h.num ? `HALL ${h.roman}` : (h.kicker || '');
    $('hb-title').textContent = h.title;
    $('hb-era').textContent = h.era || '';
    b.classList.remove('hidden');
    // restart CSS animation
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  }

  cycleMap() {
    this.mapMode = (this.mapMode + 1) % 3;
    const m = $('minimap');
    m.classList.toggle('off', this.mapMode === 0);
    m.classList.toggle('big', this.mapMode === 2);
    this.mapBase = null; // redraw at the new size
  }

  // Backing-store scale: logical map units -> device pixels at the current CSS size.
  mapScale() {
    const m = $('minimap');
    const css = m.clientWidth || MAP_W;
    return (css / MAP_W) * Math.min(2, window.devicePixelRatio || 1);
  }

  // ---- minimap ---------------------------------------------------------------
  // Top-down, north (-z) up: world x in [-46, 46], z in [-46, 52] -> 212 x 226 canvas.
  mapXY(x, z) { return [(x + 46) * 2.3, (z + 46) * 2.3]; }

  drawMapBase() {
    const k = this.mapScale();
    this.mapK = k;
    const c = document.createElement('canvas');
    c.width = Math.round(MAP_W * k); c.height = Math.round(MAP_H * k);
    const view = $('minimap');
    view.width = c.width; view.height = c.height;
    const g = c.getContext('2d');
    g.scale(k, k);
    g.fillStyle = 'rgba(4,10,18,0.82)';
    g.fillRect(0, 0, MAP_W, MAP_H);
    const path = (pts) => {
      g.beginPath();
      pts.forEach(([x, z], i) => { const [a, b] = this.mapXY(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
      g.closePath();
    };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const h of this.museum.halls) {
      for (const poly of h.polys || []) {
        path(poly);
        g.fillStyle = (h.accent || '#7fe3ff') + (h.custom ? '22' : '40'); g.fill();
        g.strokeStyle = (h.accent || '#7fe3ff') + 'aa'; g.lineWidth = 1; g.stroke();
      }
      if (h.hole) { path(h.hole); g.fillStyle = 'rgba(4,10,18,1)'; g.fill(); g.strokeStyle = (h.accent || '#7fe3ff') + 'aa'; g.stroke(); }
      if (!h.polys?.length) continue;
      const pts = h.polys[0];
      let cx = 0, cz = 0;
      for (const [x, z] of pts) { cx += x; cz += z; }
      const [px, py] = this.mapXY(cx / pts.length, cz / pts.length);
      if (h.num) {
        g.fillStyle = h.accent; g.font = '600 13px "Avenir Next", Helvetica, Arial, sans-serif';
        g.fillText(h.roman, px, py);
      } else if (h.id !== 'corridor') {
        g.fillStyle = 'rgba(235,245,255,0.8)'; g.font = '9px "Avenir Next", Helvetica, Arial, sans-serif';
        g.fillText((h.short ?? h.title).toUpperCase(), px, py);
      }
    }
    this.mapBase = c;
  }

  drawMap(x, z, yaw) {
    if (this.mapMode === 0) return;
    if (!this.mapBase || Math.abs(this.mapScale() - this.mapK) > 1e-3) this.drawMapBase();
    const g = $('minimap').getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.drawImage(this.mapBase, 0, 0);
    g.setTransform(this.mapK, 0, 0, this.mapK, 0, 0);
    // exhibits as dots
    g.fillStyle = 'rgba(220,240,255,0.4)';
    for (const ex of this.museum.exhibits) {
      if (!ex.center) continue;
      const [ex1, ey1] = this.mapXY(ex.center.x, ex.center.z);
      g.fillRect(ex1 - 1, ey1 - 1, 2, 2);
    }
    const [px, py] = this.mapXY(x, z);
    g.save();
    g.translate(px, py);
    g.rotate(-yaw);
    g.fillStyle = '#8fe8ff';
    g.shadowColor = '#8fe8ff'; g.shadowBlur = 6;
    g.beginPath(); g.moveTo(0, -7); g.lineTo(4.5, 5); g.lineTo(0, 2.5); g.lineTo(-4.5, 5); g.closePath(); g.fill();
    g.restore();
  }
}

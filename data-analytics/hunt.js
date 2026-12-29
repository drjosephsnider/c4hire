// Data Analytics treasure hunt.
// The lessons can be read without this file. It runs the locks, the map, and the travel pass.
// The answers are not in this file or in locks.js. A correct key decodes the evidence card.

(() => {
  document.documentElement.classList.add('js');
  const LOCKS = window.HUNT_LOCKS || {};
  const SAVE = 'c4hire-data-analytics';
  const stop = Number(document.body.dataset.stop || 0);
  const solved = {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const clean = (t) => t.toUpperCase().replace(/\b(COUNTY|KENTUCKY|KY)\b/g, '').replace(/[^A-Z0-9]/g, '');

  async function open(box, phrase) {
    try {
      const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(phrase), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(box.s), iterations: 120000 }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(box.i) }, key, bytes(box.d));
      return new TextDecoder().decode(out);
    } catch { return null; }
  }

  // Saved progress. Some browsers block it, so links carry the travel pass as a backup.
  let canSave = true;
  const read = () => { try { return localStorage.getItem(SAVE) || ''; } catch { canSave = false; return ''; } };
  const write = (v) => { try { localStorage.setItem(SAVE, v); } catch { canSave = false; } };
  const pass = () => { const k = Object.keys(solved).map((n) => n + solved[n].key).join('.'); return k ? btoa(k).replace(/=+$/, '') : ''; };

  async function usePass(code) {
    let text = '';
    try { text = atob(code.trim()); } catch { return 0; }
    let count = 0;
    for (const part of text.split('.')) {
      const m = part.match(/^(\d+)([A-Z]+)$/);
      if (m && LOCKS[m[1]] && (solved[m[1]] || await solve(m[1], m[2]))) count++;
    }
    return count;
  }

  async function solve(n, phrase) {
    const found = await open(LOCKS[n].box, phrase);
    if (!found) return false;
    solved[n] = { key: phrase, ...JSON.parse(found) };
    return true;
  }

  async function tryKey(n, typed) {
    const phrase = clean(typed);
    if (!phrase) return 'empty';
    if (await solve(n, phrase)) { keep(); return 'one'; }
    const master = await open(LOCKS[n].master, phrase);
    if (!master) return 'no';
    for (const m of Object.keys(LOCKS)) await solve(m, await open(LOCKS[m].master, phrase));
    keep();
    return 'all';
  }
  const keep = () => write(pass());

  // Map
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); if (text) e.textContent = text; return e; };
  function drawMap(fresh) {
    $$('.ky').forEach((svg) => {
      const at = (k) => $(`.counties [data-k="${k}"]`, svg);
      const route = $('.route', svg);
      route.replaceChildren();
      const home = at('JEFFERSON');
      home.classList.add('start');
      const spots = [{ el: home, n: 'S' }];
      $$('.lit', svg).forEach((e) => e.classList.remove('lit'));
      Object.keys(solved).forEach((n) => { const el = at(solved[n].key); if (el) { el.classList.add('lit'); spots.push({ el, n }); } });
      const xy = (e) => [Number(e.dataset.x), Number(e.dataset.y)];
      spots.slice(1).forEach((s, i) => {
        const [a, b] = xy(spots[i].el); const [c, d] = xy(s.el);
        route.append(make('path', { class: 'line' + (String(fresh) === s.n ? ' fresh' : ''), d: `M${a},${b}L${c},${d}` }));
      });
      const v = svg.dataset;
      Object.values(solved).forEach((s) => (s.points || []).forEach(([lon, lat]) => {
        route.append(make('circle', { class: 'silver', r: 7, cx: 20 + (lon - v.x0) * v.kx, cy: 14 + (v.y1 - lat) * v.ky }));
      }));
      spots.forEach((s) => {
        const [x, y] = xy(s.el);
        const g = make('g', { class: 'mark' });
        g.append(make('circle', { cx: x, cy: y, r: 13 }), make('text', { x, y: y + 5 }, s.n));
        route.append(g, make('text', { class: 'name', x: Math.min(Math.max(x, 75), 925), y: y - 24 }, s.el.dataset.n));
      });
      svg.setAttribute('aria-label', 'Map of Kentucky counties. Found so far: ' + (spots.slice(1).map((s) => s.el.dataset.n).join(', ') || 'none') + '.');
    });
  }

  // Pages
  function card(n) {
    const s = solved[n];
    const div = document.createElement('article');
    div.className = 'card';
    div.innerHTML = `<h3>${s.title}</h3>${s.html}`;
    return div;
  }

  function render(fresh) {
    drawMap(fresh);
    const count = Object.keys(solved).length;
    $$('[data-count]').forEach((e) => { e.textContent = `${count} of 3 keys found.`; });
    $$('[data-stop-state]').forEach((e) => {
      const n = Number(e.dataset.stopState);
      const text = solved[n] ? 'Key found' : n === 1 || solved[n - 1] ? 'Open' : 'Locked';
      e.textContent = text;
      e.className = 'state ' + (solved[n] ? 'done' : text === 'Open' ? 'open' : '');
    });
    const next = $('[data-next]');
    if (next) {
      const n = [1, 2, 3].find((i) => !solved[i]);
      const code = Object.keys(solved).length;
      next.href = n ? (code || n > 1 ? `stop-${n}.html` : 'start.html') : 'stop-3.html';
      next.textContent = n ? (code ? `Go to Stop ${n}` : 'Start the hunt') : 'Review Stop 3';
    }
    const book = $('[data-notebook]');
    if (book) { book.replaceChildren(...Object.keys(solved).map(card)); $('[data-nobook]').hidden = count > 0; }
    $$('[data-pass]').forEach((e) => { e.value = pass(); });

    if (stop) {
      const shut = stop > 1 && !solved[stop - 1];
      $('.gate') && ($('.gate').hidden = !shut);
      $$('.prose > section, .toc').forEach((e) => { e.hidden = shut; });
      const found = $('.found');
      found.hidden = !solved[stop];
      if (solved[stop]) $('[data-card]', found).replaceChildren(card(stop));
    }
    if (!canSave && count) $$('a[href]').forEach((a) => { const h = a.getAttribute('href'); if (/^(index|start|stop-\d+)\.html/.test(h)) a.href = h.split('#')[0] + '#pass=' + pass(); });
  }

  $$('form.try').forEach((form) => {
    const n = Number(form.dataset.lock);
    const out = $('.answer:not(.twice)', form.parentElement);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = $('button', form);
      button.disabled = true;
      const r = await tryKey(n, $('input', form).value);
      button.disabled = false;
      out.classList.toggle('no', r === 'no' || r === 'empty');
      if (r === 'empty') { out.textContent = 'Type the name of a county first.'; return; }
      if (r === 'no') { out.textContent = 'That key does not fit. Check the spelling, then check your work or open a hint.'; return; }
      out.textContent = r === 'all' ? 'Every lock is open.' : 'The key fits.';
      render(n);
      if (n === stop) $('.found').focus();
    });
  });

  // Stop 1: number the six tasks and read the letters in order
  const sorter = $('.sorter');
  if (sorter) {
    const spell = $('.spell');
    const update = () => {
      const row = ['_', '_', '_', '_', '_', '_'];
      const picked = $$('select', sorter).filter((s) => s.value);
      picked.forEach((s) => { row[s.value - 1] = s.closest('li').dataset.letter; });
      const twice = new Set(picked.map((s) => s.value)).size < picked.length;
      spell.textContent = row.join(' ');
      $('.twice').textContent = twice ? 'Two tasks have the same step. Each step is used one time.' : '';
    };
    sorter.addEventListener('change', update);
  }

  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    const box = $('[data-pass]');
    const say = $('[data-pass-say]');
    if (!box.value) { say.textContent = 'Find a key first. Then you will have a travel pass.'; return; }
    try { await navigator.clipboard.writeText(box.value); say.textContent = 'Copied.'; } catch { box.select(); say.textContent = 'Press Ctrl+C to copy it.'; }
  }));
  $$('[data-use-pass]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = await usePass($('input', f).value);
    keep(); render();
    $('[data-pass-say]').textContent = n ? `The pass opened ${n} ${n === 1 ? 'lock' : 'locks'}.` : 'That travel pass does not work. Copy the whole code and try again.';
  }));
  $$('[data-reset]').forEach((b) => b.addEventListener('click', () => {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Press again to erase'; return; }
    try { localStorage.removeItem(SAVE); } catch {}
    Object.keys(solved).forEach((n) => delete solved[n]);
    delete b.dataset.sure; b.textContent = 'Start over';
    if (location.hash) history.replaceState(null, '', location.pathname);
    render();
  }));

  (async () => {
    const link = (location.hash.match(/pass=([A-Za-z0-9+/]+)/) || [])[1];
    const saved = read();
    if (saved) await usePass(saved);
    if (link) { await usePass(link); keep(); }
    render();
  })();
})();

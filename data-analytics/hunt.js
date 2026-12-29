// The Lost Silver Mine hunt. Every page can be read without this file.
// It adds the locks, the lit counties on the map, and saved progress.
// The locks are part of the game. They are not a test and they are not security.
(() => {
  const STORE = 'c4hire-da-hunt-v1';
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const subtle = window.crypto && window.crypto.subtle;

  // Progress is a list of solved keys by stop number, such as {"1":"CARTER"}.
  let memory = {};
  let canStore = true;
  const fromHash = () => {
    const m = location.hash.match(/(?:^#|&)p=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    try { return JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return null; }
  };
  memory = Object.assign({}, fromHash() || {});
  const load = () => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { canStore = false; }
    const carried = fromHash();
    return Object.assign({}, saved || {}, carried || {}, memory);
  };
  const save = (p) => {
    memory = p;
    try { localStorage.setItem(STORE, JSON.stringify(p)); } catch (e) { canStore = false; }
    carry();
  };
  // When the browser will not save, carry progress in the links between hunt pages.
  const carry = () => {
    if (canStore) return;
    const code = btoa(JSON.stringify(memory)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    document.querySelectorAll('a[data-hunt]').forEach((a) => {
      a.setAttribute('href', a.getAttribute('href').split('#')[0] + '#p=' + code); // Works for map pins too.
    });
  };

  const norm = (s) => s.toUpperCase().replace(/[^A-Z]/g, '').replace(/COUNTY$/, '');
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const keyFor = async (label, word) => {
    const raw = await subtle.digest('SHA-256', enc.encode('c4hire-da|' + label + '|' + word));
    return subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  };
  // Returns the hidden text, or null if the word is not the key.
  const open = async (label, word, box) => {
    const [iv, data] = box.split('.');
    try {
      const k = await keyFor(label, word);
      const out = await subtle.decrypt({ name: 'AES-GCM', iv: b64(iv) }, k, b64(data));
      return dec.decode(out);
    } catch (e) { return null; }
  };
  const solvedThrough = (p) => { let n = 0; while (p[n + 1]) n++; return n; };

  const noLocks = (el) => {
    el.innerHTML = '<p class="note">The locks need a newer browser, or the page needs to be opened from its web address. You can still read every stop and turn in your evidence notes.</p>';
  };

  // A lock at the end of a stop.
  document.querySelectorAll('form.lock').forEach((form) => {
    const stop = form.dataset.stop;
    const box = form.dataset.box;
    const out = form.parentElement.querySelector('.reveal');
    const msg = form.querySelector('.lock-msg');
    if (!subtle) { noLocks(form); return; }
    form.hidden = false;
    const show = (html) => { out.innerHTML = html; out.hidden = false; carry(); };
    const p = load();
    if (p[stop]) {
      open('stop-' + stop, p[stop], box).then((html) => { if (html) { show(html); form.querySelector('input').value = p[stop]; msg.textContent = 'Solved. The key was ' + p[stop] + '.'; } });
    }
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const word = norm(form.querySelector('input').value);
      if (!word) { msg.textContent = 'Type a county name.'; return; }
      const html = await open('stop-' + stop, word, box);
      if (!html) { msg.textContent = word + ' does not open this lock. Check your work, or open a hint.'; return; }
      const q = load(); q[stop] = word; save(q);
      msg.textContent = 'Solved. The key was ' + word + '.';
      show(html);
      out.focus();
    });
  });

  // A gate at the top of a stop: the key from the stop before opens it.
  const gate = document.querySelector('.gate');
  if (gate && subtle) {
    const need = gate.dataset.need;
    const body = document.querySelector('.stop-body');
    const p = load();
    if (!p[need]) {
      body.hidden = true; gate.hidden = false;
      const form = gate.querySelector('form');
      const msg = gate.querySelector('.lock-msg');
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const word = norm(form.querySelector('input').value);
        const ok = await open('gate-' + need, word, gate.dataset.box);
        if (ok !== 'open') { msg.textContent = 'That is not the key from Stop ' + need + '.'; return; }
        const q = load();
        // The key from a stop also proves every stop before it.
        for (let i = 1; i < +need; i++) if (!q[i]) q[i] = 'SOLVED';
        q[need] = word; save(q);
        gate.hidden = true; body.hidden = false;
        body.querySelector('h1').focus();
      });
    }
  }

  // The hunt map.
  const map = document.querySelector('.hunt-map');
  const lightMap = () => {
    if (!map) return;
    const p = load();
    const n = solvedThrough(p);
    const route = [];
    map.querySelectorAll('[data-key]').forEach((g) => {
      const stop = +g.dataset.stop;
      const lit = stop === 0 || (p[stop] && p[stop] !== 'SOLVED') || stop <= n;
      g.classList.toggle('lit', !!lit);
      if (lit) route.push([stop, g.dataset.cx, g.dataset.cy]);
    });
    route.sort((a, b) => a[0] - b[0]);
    const line = map.querySelector('.route');
    if (line && route.length > 1) line.setAttribute('points', route.map((r) => r[1] + ',' + r[2]).join(' '));
    document.querySelectorAll('.stops li[data-stop]').forEach((li) => {
      const s = +li.dataset.stop;
      const state = li.querySelector('.state');
      if (!state || li.classList.contains('later')) return;
      if (s <= n) { li.classList.add('done'); state.textContent = 'Solved'; }
      else if (s === n + 1) { li.classList.add('open'); state.textContent = 'Open'; }
      else { li.classList.add('shut'); state.textContent = 'Locked'; }
    });
    const status = document.querySelector('.progress');
    if (status) status.textContent = n === 0 ? 'No stops solved yet. Start at the C4H office in Louisville.' : 'You have solved ' + n + ' of 20 stops.';
  };
  lightMap();
  if (map) {
    const reset = document.querySelector('.reset');
    if (reset) {
      reset.hidden = false;
      reset.addEventListener('click', () => {
        const box = document.querySelector('.reset-confirm');
        box.hidden = false; box.querySelector('button').focus();
      });
      document.querySelector('.reset-confirm button').addEventListener('click', () => {
        memory = {}; try { localStorage.removeItem(STORE); } catch (e) {}
        location.href = location.pathname;
      });
    }
  }

  if (map && solvedThrough(load()) === 20) {
    const status = document.querySelector('.progress');
    if (status) status.textContent = 'You have solved all 20 stops.';
    const done = document.querySelector('.finished');
    if (done) done.hidden = false;
  }

  // The vault at Stop 20: evidence cards from the locks opened in this browser.
  const vault = document.querySelector('.vault');
  if (vault && subtle) {
    const show = () => {
      const p = load();
      vault.querySelectorAll('details:not(.has)').forEach(async (d) => {
        const n = d.dataset.stop;
        if (!p[n] || p[n] === 'SOLVED') return;
        const html = await open('stop-' + n, p[n], d.dataset.box);
        if (!html) return;
        d.querySelector('.held').innerHTML = html;
        const key = document.createElement('p');
        key.textContent = 'The key was ' + p[n] + '.';
        d.querySelector('.card').append(key);
        d.classList.add('has');
      });
    };
    show();
    const g = document.querySelector('.gate form');
    if (g) g.addEventListener('submit', () => setTimeout(show, 300));
  }

  // The last page: a record of the hunt to print. The name stays on the page.
  const record = document.querySelector('form.record');
  if (record) {
    const fill = () => {
      const p = load();
      let n = 0; let later = 0;
      document.querySelectorAll('.won-table tr[data-stop]').forEach((tr) => {
        const k = p[tr.dataset.stop];
        if (k && k !== 'SOLVED') { n++; tr.querySelector('.won').textContent = k; }
        else if (k) { later++; tr.querySelector('.won').textContent = 'Passed with a later key'; }
      });
      document.querySelector('.tally').textContent = n + ' of 20 locks were opened in this browser.' + (later ? ' The other ' + later + ' were passed with a later key.' : '');
      document.querySelector('.when').textContent = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      document.querySelector('.who').textContent = record.querySelector('input').value;
    };
    fill();
    record.querySelector('input').addEventListener('input', fill);
    record.addEventListener('submit', (ev) => { ev.preventDefault(); fill(); window.print(); });
    const g = document.querySelector('.gate form');
    if (g) g.addEventListener('submit', () => setTimeout(() => { fill(); lightMap(); }, 300));
  }

  // The instructor's master key opens a list of every answer.
  const teacher = document.querySelector('form.master');
  if (teacher && subtle) {
    teacher.hidden = false;
    teacher.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const word = teacher.querySelector('input').value.trim().toLowerCase();
      const html = await open('master', word, teacher.dataset.box);
      const out = teacher.parentElement.querySelector('.answers');
      out.innerHTML = html || '<p>That is not the master key.</p>';
      out.hidden = false;
    });
  }
  load(); // Finds out whether this browser will save, on pages with no lock.
  carry();
})();

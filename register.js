// Front page: serves the register in random order, twelve to a page. Without JS, every card shows, ranked.
(() => {
  const reg = document.getElementById('register');
  const wrap = reg.querySelector('.specimens');
  const cards = [...wrap.children];
  if (!cards.length) return;
  const PER = 12;
  const num = (c) => c.id.replace('specimen-', '');
  cards.forEach((c, i) => { c.dataset.rank = i; });
  const controls = reg.querySelector('.register-controls');
  const pager = reg.querySelector('.pager');
  const count = reg.querySelector('.register-count');
  const search = controls.querySelector('#register-search');
  const fold = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l');
  const index = new Map(cards.map(c => [c, fold([num(c), c.querySelector('h3').textContent, c.dataset.search].join(' '))]));
  const query = () => search.value.trim();
  search.value = new URLSearchParams(location.search).get('q') || '';
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // The shuffle is kept for the browser session, so a reload, the back button or a trip to a
  // specimen page returns to the same order and page. A new visit, or "Shuffle again", deals afresh.
  const KEY = 'laughterscale-register';
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) {}
  const byId = new Map(cards.map((c) => [num(c), c]));
  const same = Array.isArray(saved.random) && saved.random.length === cards.length && saved.random.every((id) => byId.has(id));
  let random = same ? saved.random.map((id) => byId.get(id)) : shuffle([...cards]);
  let mode = new URLSearchParams(location.search).get('order') || saved.mode;
  if (!['random', 'rank', 'number'].includes(mode)) mode = 'random';
  let order = [], page = same && query() === (saved.query || '') && mode === saved.mode && Number.isInteger(saved.page) ? saved.page : 0;
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ random: random.map(num), mode, page, query: query() })); } catch (e) {} };
  const sorted = () => mode === 'random' ? random
    : mode === 'rank' ? [...cards].sort((a, b) => a.dataset.rank - b.dataset.rank)
    : [...cards].sort((a, b) => num(a).localeCompare(num(b)));
  const filtered = () => {
    const terms = fold(query()).split(/\s+/);
    return sorted().filter(c => terms.every(t => index.get(c).includes(t)));
  };
  const pages = () => Math.ceil(order.length / PER);
  const draw = () => {
    page = Math.max(0, Math.min(page, pages() - 1));
    save();
    cards.forEach(c => { c.hidden = true; });
    order.forEach((c, i) => { wrap.appendChild(c); c.hidden = Math.floor(i / PER) !== page; });
    const from = page * PER + 1, to = Math.min(order.length, from + PER - 1);
    pager.hidden = pages() <= 1;
    count.textContent = !order.length ? 'No matches. Try fewer words.'
      : query() && pager.hidden ? order.length + (order.length === 1 ? ' match' : ' matches')
      : `${from}–${to} of ${order.length}`;
    controls.querySelectorAll('[data-order]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.order === mode)));
    let h = `<button type="button" data-page="${page - 1}" ${page ? '' : 'disabled'} aria-label="Previous page">‹</button>`;
    for (let p = 0; p < pages(); p++) h += `<button type="button" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p + 1}</button>`;
    h += `<button type="button" data-page="${page + 1}" ${page < pages() - 1 ? '' : 'disabled'} aria-label="Next page">›</button>`;
    pager.innerHTML = h;
  };
  // A stale deep link would undo a page or sort change on reload.
  const clearTarget = () => {
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.delete('order');
    if (query()) url.searchParams.set('q', query());
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
  };
  const set = (m) => { clearTarget(); mode = m; order = filtered(); page = 0; draw(); };
  const goTo = (id, scroll) => {
    if (!byId.has(id)) return false;
    if (query()) {
      search.value = '';
      const url = new URL(location.href);
      url.searchParams.delete('q');
      history.replaceState(null, '', url);
      order = sorted();
    }
    const i = order.findIndex((c) => num(c) === id);
    if (i < 0) return false;
    page = Math.floor(i / PER); draw();
    if (scroll) {
      order[i].focus({ preventScroll: true });
      order[i].scrollIntoView({ block: 'start' });
    }
    return true;
  };
  search.addEventListener('input', () => set(mode));
  controls.hidden = false;
  order = filtered(); draw();
  const fromHash = () => { const m = location.hash.match(/^#specimen-(\d+)$/); if (m) goTo(m[1], true); };
  fromHash();
  addEventListener('hashchange', fromHash);
  controls.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
    if (b.classList.contains('reshuffle')) { random = shuffle([...cards]); set('random'); }
    else if (b.dataset.order) set(b.dataset.order);
    else return;
    reg.scrollIntoView({ block: 'start' });
  });
  pager.addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]'); if (!b || b.disabled) return;
    clearTarget(); page = Number(b.dataset.page); draw(); reg.scrollIntoView({ block: 'start' });
  });
  const input = controls.querySelector('#jump-n');
  controls.querySelector('.jump').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = input.value.trim().padStart(3, '0');
    if (goTo(id, true)) { history.replaceState(null, '', `#specimen-${id}`); input.setCustomValidity(''); }
    else {
      input.setCustomValidity(`No certified specimen ${id}. Withdrawn ones are in the annex.`);
      input.reportValidity();
    }
  });
  input.addEventListener('input', () => input.setCustomValidity(''));
})();

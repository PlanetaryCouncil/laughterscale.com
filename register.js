// Front page: serves the register newest first, twelve to a page. Without JS, every card shows, newest first.
(() => {
  const reg = document.getElementById('register');
  const wrap = reg.querySelector('.specimens');
  const cards = [...wrap.children];
  if (!cards.length) return;
  const PER = 12;
  const num = (c) => c.id.replace('specimen-', '');
  const controls = reg.querySelector('.register-controls');
  const input = controls.querySelector('input[type=search]');
  const tagSelect = controls.querySelector('.tag-filter');
  const index = JSON.parse(reg.querySelector('#search-index').textContent);
  const annex = [...reg.querySelector('#withdrawn').content.children];
  const empty = reg.querySelector('.empty');
  const params = new URLSearchParams(location.search);
  input.value = params.get('q') || '';
  tagSelect.value = params.get('tag') || '';
  if (tagSelect.selectedIndex < 0) tagSelect.value = '';
  const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
  const excerpts = new Map([...cards, ...annex].map(card => [card, card.querySelector('p').cloneNode(true)]));
  const filter = () => {
    const query = fold(input.value);
    const number = query.match(/^(?:#|№|specimen\s*#?)?\s*(\d{1,3})$/);
    const pool = sorted(Boolean(query));
    order = pool.filter(card => {
      const id = num(card);
      const excerpt = excerpts.get(card).cloneNode(true);
      card.querySelector('p').replaceWith(excerpt);
      if (tagSelect.value && !card.dataset.tags.split('|').includes(tagSelect.value)) return false;
      if (!query) return true;
      if (number) return id === number[1].padStart(3, '0');
      const field = index[id].find(text => fold(text).includes(query));
      if (!field) return false;
      if (field === card.querySelector('h3').textContent) return true;
      const start = fold(field).indexOf(query);
      const end = start + query.length;
      const mark = document.createElement('mark');
      mark.textContent = field.slice(start, end);
      excerpt.removeAttribute('lang');
      excerpt.lastChild.replaceWith(
        (start > 60 ? '…' : '') + field.slice(Math.max(0, start - 60), start),
        mark, field.slice(end, end + 90) + (field.length > end + 90 ? '…' : '')
      );
      return true;
    });
  };
  const pager = reg.querySelector('.pager');
  const count = reg.querySelector('.register-count');
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // The shuffle is kept for the browser session, so a reload, the back button or a trip to a
  // specimen page returns to the same order and page. A new visit, or pressing Random again, deals afresh.
  const KEY = 'laughterscale-register-3';
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) {}
  const byId = new Map(cards.map((c) => [num(c), c]));
  const same = Array.isArray(saved.random) && saved.random.length === cards.length && saved.random.every((id) => byId.has(id));
  let random = same ? saved.random.map((id) => byId.get(id)) : shuffle([...cards]);
  let mode = params.get('order') || saved.mode;
  if (!['newest', 'rank', 'number', 'random'].includes(mode)) mode = 'newest';
  let order = [], page = same && mode === saved.mode && input.value === (saved.q || '') && tagSelect.value === (saved.tag || '') && Number.isInteger(saved.page) ? saved.page : 0;
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ random: random.map(num), mode, page, q: input.value, tag: tagSelect.value })); } catch (e) {} };
  const sorted = includeAnnex => {
    const pool = [...(mode === 'random' ? random : cards)];
    if (includeAnnex) pool.push(...annex);
    const byNewest = (a, b) => b.dataset.filed.localeCompare(a.dataset.filed) || num(b).localeCompare(num(a));
    if (mode === 'number') pool.sort((a, b) => num(a).localeCompare(num(b)));
    if (mode === 'newest') pool.sort(byNewest);
    if (mode === 'rank') pool.sort((a, b) => b.dataset.score - a.dataset.score || byNewest(a, b));
    return pool;
  };
  const pages = () => Math.ceil(order.length / PER);
  const draw = () => {
    page = Math.max(0, Math.min(page, pages() - 1));
    save();
    for (const card of wrap.children) card.hidden = true;
    empty.hidden = order.length > 0;
    pager.hidden = pages() < 2;
    order.forEach((c, i) => { wrap.appendChild(c); c.hidden = Math.floor(i / PER) !== page; });
    const from = page * PER + 1, to = Math.min(order.length, from + PER - 1);
    count.textContent = order.length <= PER ? `${order.length} ${order.length === 1 ? "match" : "matches"}` : `${from}–${to} of ${order.length}`;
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
    if (input.value.trim()) url.searchParams.set('q', input.value.trim());
    else url.searchParams.delete('q');
    if (tagSelect.value) url.searchParams.set('tag', tagSelect.value);
    else url.searchParams.delete('tag');
    history.replaceState(null, '', url);
  };
  const set = (m) => { clearTarget(); mode = m; filter(); page = 0; draw(); };
  const goTo = (id, scroll) => {
    if (byId.has(id) && (input.value || tagSelect.value)) {
      input.value = '';
      tagSelect.value = '';
      const url = new URL(location.href);
      url.searchParams.delete('q');
      url.searchParams.delete('tag');
      history.replaceState(null, '', url);
      filter();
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
  controls.hidden = false; pager.hidden = false;
  filter(); draw();
  const fromHash = () => { const m = location.hash.match(/^#specimen-(\d+)$/); if (m) goTo(m[1], true); };
  fromHash();
  addEventListener('hashchange', fromHash);
  controls.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
    if (!b.dataset.order) return;
    if (b.dataset.order === 'random' && mode === 'random') random = shuffle([...cards]);
    set(b.dataset.order);
    reg.scrollIntoView({ block: 'start' });
  });
  pager.addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]'); if (!b || b.disabled) return;
    clearTarget(); page = Number(b.dataset.page); draw(); reg.scrollIntoView({ block: 'start' });
  });
  input.addEventListener('input', () => set(mode));
  tagSelect.addEventListener('change', () => set(mode));
  controls.querySelector('.jump').addEventListener('submit', (e) => {
    e.preventDefault();
    if (order.length === 1) {
      const card = order[0];
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'start' });
    } else {
      input.blur();
      reg.scrollIntoView({ block: 'start' });
    }
  });
})();

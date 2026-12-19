// Smart family platform UI. Loaded after app.js and features-addon.js.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const isAdmin = () => window.FT_ROLE === 'admin';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function api(method, path, body) {
    const r = await fetch('/api/smart' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')');
    return j;
  }
  const toast = (m, bad) => { const t = document.createElement('div'); t.className = 'sm-toast' + (bad ? ' bad' : ''); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); };
  const fail = (e) => toast(e.message || String(e), true);

  // admin-only delete for log entries
  const DELURL = { login: '/api/admin/logins', activity: '/api/smart/activity', audit: '/api/smart/audit' };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('.sm-del, .sm-delall'); if (!b) return;
    if (!isAdmin()) return;
    const all = b.classList.contains('sm-delall'), k = b.dataset.k; if (!DELURL[k]) return;
    if (!confirm(all ? 'Delete ALL entries in this log? This cannot be undone.' : 'Delete this log entry?')) return;
    try {
      const r = await fetch(DELURL[k] + (all ? '' : '/' + encodeURIComponent(b.dataset.id)), { method: 'DELETE' });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'Could not delete'); }
      if (all) { const box = b.closest('.sm-audit') || document; box.querySelectorAll('.sm-delrow').forEach((n) => n.remove()); b.remove(); }
      else { const row = b.closest('.sm-delrow') || b.closest('li'); if (row) row.remove(); }
      toast('Deleted');
    } catch (er) { fail(er); }
  });
  const CAT = { birthday: '🎂 Birthday', wedding: '💍 Wedding anniversary', engagement: '💞 Engagement anniversary', other: '📌 Other' };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let meta = { branches: [], generations: [] };
  async function loadMeta() { try { meta = await api('GET', '/branches'); (meta.branches || []).forEach((b) => { b.label = String(b.label || '').replace(/\s+branch$/i, ''); }); } catch (e) { console.warn('Branch list unavailable:', e.message); } }
  const branchOpts = (first) => `<option value="">${first}</option>` + meta.branches.map((b) => `<option value="${esc(b.key)}">${esc(b.label)} (${b.members})</option>`).join('');
  const genOpts = (first) => `<option value="">${first}</option>` + meta.generations.map((g) => `<option value="${g}">Generation ${g}</option>`).join('');
  const chipBox = (name, items, checked) => `<div class="sm-pk" data-name="${name}">
    <div class="sm-pk-sum" data-sum><small class="muted">Nothing selected</small></div>
    ${items.length > 3 ? '<input type="search" class="sm-pk-s" placeholder="Search to find..." autocomplete="off">' : ''}
    <div class="sm-pk-tools"><button type="button" class="secondary" data-all>Select all</button><button type="button" class="secondary" data-none>Clear</button></div>
    <div class="sm-chk" data-name="${name}">${items.map((it) => `<label class="sm-chkl"><input type="checkbox" value="${esc(it.v)}" ${checked && checked.includes(it.v) ? 'checked' : ''}><span>${esc(it.t)}</span></label>`).join('') || '<small class="muted">Nothing to choose yet</small>'}</div></div>`;
  const chipVals = (root, name) => [...root.querySelectorAll(`.sm-chk[data-name="${name}"] input:checked`)].map((i) => i.value);
  const dstr = (d) => { const [y, m, dd] = String(d).split('-'); return dd + ' ' + (MONTHS[+m - 1] || '').slice(0, 3) + ' ' + y; };
  function wireFrontSearch() {
    if (window.__smFamilyPickerWired) return;
    window.__smFamilyPickerWired = true;
    function openPicker(kind, anchor) {
      const old = document.getElementById('smFamilyPickerOverlay'); if (old) old.remove();
      const isMember = kind === 'member';
      const panel = document.createElement('div'); panel.id = 'smFamilyPickerOverlay'; panel.className = 'sm-family-picker'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', isMember ? 'Family Member Search' : 'Family Branch Search');
      panel.innerHTML = '<button type="button" class="sm-family-picker-current">All members <span>⌄</span></button><label class="sm-family-picker-search"><span>⌕</span><input type="search" placeholder="Search all members" autocomplete="off"></label><div class="sm-family-picker-list" role="listbox"></div>';
      document.body.appendChild(panel);
      const input = panel.querySelector('input'), list = panel.querySelector('.sm-family-picker-list');
      const all = (Array.isArray(people) ? people : []).slice().sort((a,b) => String(a.name||'').localeCompare(String(b.name||'')));
      const place = () => {
        const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : {left:12,bottom:80};
        const w = Math.min(480, Math.max(220, window.innerWidth - 24));
        const h = Math.min(Math.round(window.innerHeight * .62), 520);
        panel.style.width = w + 'px';
        panel.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px';
        panel.style.top = Math.max(10, Math.min(r.bottom + 7, window.innerHeight - h - 10)) + 'px';
      };
      place();
      const draw = () => { const q = input.value.trim().toLocaleLowerCase(); const hits = all.filter(p => [p.name,p.nickname].some(v => String(v||'').toLocaleLowerCase().includes(q))); list.innerHTML = hits.length ? hits.map(p => '<button type="button" class="sm-family-picker-item" data-person-id="' + esc(p.id) + '"><span>' + esc(p.name || 'Unnamed member') + '</span>' + (p.nickname ? '<small>' + esc(p.nickname) + '</small>' : '') + '</button>').join('') : '<div class="sm-family-picker-empty">പേര് കണ്ടെത്താനായില്ല</div>'; };
      draw(); input.addEventListener('input', draw);
      const close = () => { panel.remove(); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', keydown, true); window.removeEventListener('resize', place); };
      const outside = e => { if (!panel.contains(e.target) && e.target !== anchor && !(anchor && anchor.contains && anchor.contains(e.target))) close(); };
      const keydown = e => { if (e.key === 'Escape') close(); };
      list.addEventListener('click', e => { const item = e.target.closest('[data-person-id]'); if (!item) return; const id = item.dataset.personId; close(); if (isMember) showOnlyPerson(id); else showBranchOnly(id); });
      panel.querySelector('.sm-family-picker-current').onclick = () => { input.value = ''; draw(); input.focus(); };
      document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', keydown, true); window.addEventListener('resize', place);
      setTimeout(() => { input.focus(); place(); }, 30);
    }
    window.openSmFamilyPicker = openPicker;
    window.showFamilySearchResult = function(kind, id) { if (kind === 'member') showOnlyPerson(id); else showBranchOnly(id); };
    const memberBtn = $('smMemberSearchIcon'), branchBtn = $('smBranchSearchIcon');
    if (memberBtn) memberBtn.onclick = () => openPicker('member', memberBtn);
    if (branchBtn) branchBtn.onclick = () => openPicker('branch', branchBtn);
  }
  function installHomeSearchCss() {
    if (document.getElementById('sm-home-search-css')) return;
    const s = document.createElement('style'); s.id = 'sm-home-search-css';
    s.textContent = '.sm-search-hub{display:flex;align-items:center;justify-content:flex-start;gap:9px;margin:8px 0 12px}.sm-home-search-icon{position:relative;display:grid;place-items:center;width:44px;height:42px;border:1px solid #b9a45c;border-radius:12px;background:#075b3e;color:#fff;font-size:19px;box-shadow:0 4px 12px #0002}.sm-home-search-icon span{position:absolute;right:3px;bottom:0;font-size:14px;color:#f7dfa0;font-weight:900}.sm-home-picker{position:fixed;z-index:100600;box-sizing:border-box;max-width:calc(100vw - 24px);max-height:62vh;display:flex;flex-direction:column;gap:9px;padding:11px;background:#071d14;border:1px solid #b9a45c;border-radius:17px;box-shadow:0 16px 48px #000a;color:#f5f3e8}.sm-home-picker-head{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#f4dfa0}.sm-home-picker-close{width:32px;height:32px;border:1px solid #8b7944;border-radius:50%;background:#173d2b;color:white;font-size:24px;line-height:1}.sm-home-picker-input{display:flex;align-items:center;gap:9px;padding:9px 11px;border:1px solid #c4a54e;border-radius:12px;background:#06170f}.sm-home-picker-input input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#fff;font:inherit}.sm-home-picker-results{overflow:auto;max-height:42vh;display:flex;flex-direction:column;gap:3px}.sm-home-picker-item{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:10px;border:0;border-radius:9px;background:transparent;color:#fff;text-align:left}.sm-home-picker-item:active,.sm-home-picker-item:focus{background:#245c68}.sm-home-picker-item small{color:#b7c9bf;font-size:11px}.sm-home-picker-empty{padding:15px;text-align:center;color:#cbd5ce}.sm-search-card{background:linear-gradient(145deg,#fffdf4,#edf5e9);border:1px solid #d7e4d0;border-radius:16px;padding:16px;box-shadow:0 8px 22px #1d4b2510}.sm-search-card h3{margin:0 0 6px;color:#285b31}.sm-search-card p{font-size:13px;color:#687568;margin:0 0 10px}.sm-search-card input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #c7d8bf;border-radius:10px;font:inherit;background:#fff}.sm-home-results{display:grid;gap:5px;margin-top:7px;max-height:220px;overflow:auto}.sm-home-results button{display:flex;flex-direction:column;align-items:flex-start;text-align:left;background:#fff;border:1px solid #e1e9dc;border-radius:9px;padding:9px 11px;color:#29452b}.sm-home-results button small{color:#71806e;font-size:11px}#tree .person.sm-branch-dim{display:none!important}#tree.sm-single-focus .person:not(.sm-focus-person){display:none!important}#tree svg.tree-links.sm-links-hidden{display:none!important}#tree .person.sm-focus-person{opacity:1!important;filter:none!important;display:block!important;transform:none;transform-origin:center}@media(max-width:680px){.sm-search-hub{grid-template-columns:1fr}.sm-search-card{padding:13px}}';
    s.textContent += '.sm-family-picker{position:fixed;z-index:100500;box-sizing:border-box;max-width:calc(100vw - 24px);max-height:62vh;display:flex;flex-direction:column;gap:10px;padding:12px;background:#071d14;border:1px solid #345a42;border-radius:22px;box-shadow:0 18px 55px #0009;color:#f4f5ed}'
      + '.sm-family-picker-current{display:flex;justify-content:space-between;align-items:center;width:100%;padding:13px 15px;border:1px solid #294c3c;border-radius:16px;background:#0a2118;color:#e9f1eb;font:inherit;font-size:17px;text-align:left}'
      + '.sm-family-picker-current span{color:#d8b64f;font-size:24px}'
      + '.sm-family-picker-search{display:flex;align-items:center;gap:12px;padding:11px 13px;border:1.5px solid #c4a54e;border-radius:15px;background:#07170f;color:#d9e8e0}'
      + '.sm-family-picker-search span{font-size:27px;line-height:1}'
      + '.sm-family-picker-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#fff;font:inherit;font-size:17px}'
      + '.sm-family-picker-search input::placeholder{color:#a5b5ac}'
      + '.sm-family-picker-list{overflow-y:auto;overscroll-behavior:contain;max-height:42vh;display:flex;flex-direction:column;gap:2px;margin-top:2px}'
      + '.sm-family-picker-item{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;padding:12px 13px;border:0;border-radius:12px;background:transparent;color:#f2f5f1;text-align:left;font:inherit;font-size:18px}'
      + '.sm-family-picker-item:active,.sm-family-picker-item:focus{background:#246071;outline:0}'
      + '.sm-family-picker-item small{color:#aabbb2;font-size:12px}'
      + '.sm-family-picker-empty{padding:18px;color:#c8d6ce;text-align:center}'
      + '@media(max-width:520px){.sm-family-picker{padding:10px;border-radius:19px}.sm-family-picker-item{font-size:17px;padding:11px}}';
    document.head.appendChild(s);
  }

  // ---------- theme ----------
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 4) <= 2;
  if (lowEnd) document.documentElement.classList.add('lite');
  function applyTheme(t) { document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('ftTheme', t); } catch (e) { } }
  applyTheme(localStorage.getItem('ftTheme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  // ---------- views & nav ----------
  const nav = document.querySelector('nav[aria-label="Main navigation"]');
  const main = document.querySelector('main');
  const views = {};
  function addView(key, icon, label, render) {
    const sec = document.createElement('section'); sec.id = 'sm_' + key; sec.className = 'sm-view'; sec.style.display = 'none'; main.appendChild(sec);
    const b = document.createElement('button'); b.className = 'navbtn'; b.dataset.smart = key; b.title = label;
    b.innerHTML = `<b>${icon}</b><span>${label}</span>${key === 'alerts' ? '<i class="sm-badge" id="smBadge" hidden>0</i>' : ''}`;
    const treeBtn = nav.querySelector('.navbtn[data-page="tree"]'); nav.insertBefore(b, treeBtn ? treeBtn.nextSibling : null);
    views[key] = { sec, b, render, label };
    b.onclick = () => {
      document.querySelectorAll('main > section').forEach((s) => (s.style.display = 'none'));
      document.querySelectorAll('.navbtn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active'); sec.style.display = 'block';
      const ht = document.querySelector('.head-title'); if (ht) ht.textContent = label;
      sec.classList.remove('sm-in'); void sec.offsetWidth; sec.classList.add('sm-in');
      skeleton(sec); render(sec).then(() => sec.querySelectorAll('.sm-stat strong').forEach(countUp)).catch(fail);
    };
  }
  document.addEventListener('click', (e) => {
    const nb = e.target.closest('.navbtn');
    if (nb && !nb.dataset.smart && nb.dataset.page) Object.values(views).forEach((v) => (v.sec.style.display = 'none'));
  }, true);

  // ---------- searchable multi-pick with visible chips ----------
  function pkRefresh(pk) {
    const sum = pk.querySelector('[data-sum]'); const on = [...pk.querySelectorAll('.sm-chk input:checked')].map((i) => i.nextElementSibling.textContent);
    sum.innerHTML = on.length ? on.map((t) => `<span class="sm-selchip">${esc(t)}</span>`).join('') + `<small class="muted"> ${on.length} selected</small>` : '<small class="muted">Nothing selected</small>';
  }
  function wirePickers(root) {
    root.addEventListener('change', (e) => { const pk = e.target.closest && e.target.closest('.sm-pk'); if (pk) pkRefresh(pk); });
    root.addEventListener('input', (e) => { if (!e.target.classList || !e.target.classList.contains('sm-pk-s')) return; const q = e.target.value.trim().toLowerCase(); e.target.closest('.sm-pk').querySelectorAll('.sm-chkl').forEach((l) => { l.classList.toggle('sm-hide', !!q && !l.textContent.toLowerCase().includes(q)); }); });
    root.addEventListener('click', (e) => {
      const pk = e.target.closest && e.target.closest('.sm-pk'); if (!pk) return;
      if (e.target.matches('[data-all]')) { pk.querySelectorAll('.sm-chkl').forEach((l) => { if (!l.classList.contains('sm-hide')) l.querySelector('input').checked = true; }); pkRefresh(pk); }
      if (e.target.matches('[data-none]')) { pk.querySelectorAll('.sm-chk input').forEach((i) => { i.checked = false; }); pkRefresh(pk); }
    });
    root.querySelectorAll('.sm-pk').forEach(pkRefresh);
  }
  // ---------- generic modal ----------
  function modal(html, wide) {
    const m = document.createElement('div'); m.className = 'sm-modal';
    m.innerHTML = `<div class="sm-dlg${wide ? ' wide' : ''}"><button class="secondary sm-x" type="button">✕</button>${html}</div>`;
    document.body.appendChild(m);
    m.querySelector('.sm-x').onclick = () => m.remove();
    wirePickers(m);
    m.addEventListener('mousedown', (e) => { if (e.target === m) m.remove(); });
    return m;
  }

  // ---------- celebrations merge helper ----------
  function getTodayFestivalCards() {
    if (!window.FTCelebrations) return [];
    return window.FTCelebrations.getTodayCelebrations().map((c) => ({
      id: c.id,
      celebrationId: c.celebrationId,
      category: 'celebration',
      title: c.name,
      shortTitle: c.shortTitle,
      mlTitle: c.mlTitle,
      hijriLabel: c.hijriLabel,
      emoji: c.emoji,
      theme: c.theme,
      greeting: c.greeting,
      description: c.description,
      wishesTemplates: c.wishesTemplates,
      isIslamic: c.isIslamic,
      isLunar: c.isLunar,
      isCustomDate: c.isCustomDate,
      next: window.FTCelebrations.toIsoDateString(c.date),
      daysUntil: 0
    }));
  }

  function mergeTodayCelebrations(d) {
    const base = Array.isArray(d && d.todayCelebrations) ? d.todayCelebrations : [];
    const fests = getTodayFestivalCards();
    const merged = [...base, ...fests];
    return Object.assign({}, d || {}, { todayCelebrations: merged });
  }

  // ---------- dashboard ----------
  function wireBdaySlider(root, n) {
    const track = root.querySelector('.xbd-track'); if (!track || n < 2) return;
    let i = 0, timer = null, touchX = null;
    const dots = [...root.querySelectorAll('.xbd-dots i')];
    const go = (k) => { i = ((k % n) + n) % n; track.style.transform = `translateX(-${i * 100}%)`; dots.forEach((d, j) => d.classList.toggle('on', j === i)); };
    const start = () => { stop(); timer = setInterval(() => { if (!document.hidden) go(i + 1); }, 4200); };
    const stop = () => { if (timer) clearInterval(timer); timer = null; };
    track.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; stop(); }, { passive: true });
    track.addEventListener('touchend', (e) => {
      if (touchX == null) return;
      const dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 36) go(i + (dx < 0 ? 1 : -1));
      setTimeout(start, 6000);
    }, { passive: true });
    start();
  }

  async function sendWish(x) {
    if (x.category === 'celebration') {
      const text = (x.emoji || '🎉') + ' ' + (x.title || 'Happy Celebration!') + (x.mlTitle ? ' (' + x.mlTitle + ')' : '') + '\n' + (x.greeting || 'Warm wishes to our family!') + '\n— SmR വേരും തളിരും';
      try {
        if (navigator.share) { await navigator.share({ title: x.title || 'Family Celebration', text }); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('Festival wish copied! Share it with your family.'); return; }
      catch (e) { toast(x.greeting || 'Happy Celebration!'); return; }
    }
    const g = GREET[x.category] || GREET.other;
    const who = String(x.title || '').replace(/'s (birthday|wedding anniversary|engagement anniversary|remembrance).*$/i, '');
    const text = g[1] + ' ' + who + '! ' + g[2];
    try {
      const c = (await api('GET', '/contacts/' + encodeURIComponent(x.memberId))).contact;
      const n = (c && !c.hidden ? (c.whatsapp || c.mobile || '') : '').replace(/\D/g, '');
      if (n) { window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(text), '_blank'); return; }
    } catch (e) { /* fall through to copy */ }
    try { await navigator.clipboard.writeText(text); toast('No WhatsApp number saved. Wish copied.'); }
    catch (e) { toast('No WhatsApp number saved for ' + who + '.'); }
  }

  function openCelebratePage(x) {
    const arr = (window.__bdEvents && window.__bdEvents.t) || [];
    if (x.category === 'celebration') {
      let ci = arr.findIndex((e) => e.kind === 'celebration' && (e.celebrationId === x.celebrationId || e.id === x.id));
      if (ci >= 0 && window.FTCelebrate) { window.FTCelebrate.open(arr, ci); return; }
      if (window.FTCelebrate) {
        window.FTCelebrate.open([{
          id: x.id,
          celebrationId: x.celebrationId,
          kind: 'celebration',
          name: x.title,
          shortTitle: x.shortTitle || x.title,
          mlTitle: x.mlTitle,
          hijriLabel: x.hijriLabel,
          emoji: x.emoji || '🎉',
          theme: x.theme || 'festive',
          greeting: x.greeting,
          description: x.description,
          wishesTemplates: x.wishesTemplates,
          isIslamic: x.isIslamic,
          isLunar: x.isLunar,
          isCustomDate: x.isCustomDate,
          date: new Date(),
          days: 0
        }], 0);
        return;
      }
      celebrate([x]);
      return;
    }
    const kind = x.category === 'death' ? 'death' : x.category;
    let i = arr.findIndex((e) => String(e.memberId) === String(x.memberId) && e.kind === kind);
    if (i < 0) i = arr.findIndex((e) => String(e.memberId) === String(x.memberId));
    if (i >= 0 && window.FTCelebrate) { window.FTCelebrate.open(arr, i); return; }
    celebrate([x]);
  }

  const xName = (x) => x.category === 'celebration'
    ? String(x.title || 'Celebration')
    : String(x.title || '').replace(/'s (birthday|wedding anniversary|engagement anniversary|remembrance).*$/i, '').replace(/ (wedding|engagement) anniversary$/i, '');
  const xKind = (x) => ({ birthday: 'Birthday', wedding: 'Wedding Anniversary', engagement: 'Engagement Anniversary', death: 'Remembrance', celebration: (x && x.isIslamic ? 'Islamic Festival' : 'Festival Celebration') })[x.category] || 'Celebration';
  const xDate = (x) => { try { return new Date(String(x.next) + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };
  const xNth = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const xSub = (x, today) => {
    if (x.category === 'celebration') {
      return [x.mlTitle, x.hijriLabel].filter(Boolean).join(' · ') || x.greeting || 'Happy Celebration!';
    }
    const y = +String(today || '').slice(0, 4), yr = +x.year;
    if (yr && y && yr < y) {
      const n = y - yr;
      if (x.category === 'birthday') return `Happy ${xNth(n)} Birthday!`;
      if (x.category === 'wedding' || x.category === 'engagement') return `Happy ${xNth(n)} Anniversary!`;
    }
    return (GREET[x.category] || GREET.other)[1];
  };

  // celebration tune for Today card: delegates to FTMusic if loaded
  let xbdPlaying = false;
  const xbdMuted = () => { try { return localStorage.getItem('ftSoundMuted') === '1'; } catch (e) { return false; } };
  function xbdStopTune() {
    xbdPlaying = false;
    if (window.FTMusic) window.FTMusic.stop();
    xbdSyncBtns();
  }
  function xbdSyncBtns() {
    const playing = window.FTMusic ? !!window.FTMusic.getState().playing : xbdPlaying;
    xbdPlaying = playing;
    document.querySelectorAll('.xbd-play').forEach((b) => { b.textContent = playing ? '\u266B Playing' : '\u266B Play'; b.classList.toggle('on', playing); });
    document.querySelectorAll('.xbd-mute').forEach((b) => { b.textContent = xbdMuted() ? '\uD83D\uDD07 Muted' : '\uD83D\uDD0A Sound on'; b.classList.toggle('on', xbdMuted()); });
  }
  async function xbdTogglePlay(item) {
    if (xbdPlaying) { xbdStopTune(); return; }
    try { localStorage.setItem('ftSoundMuted', '0'); } catch (e) { }
    if (window.FTMusic) {
      const kind = item && item.category === 'celebration' ? 'celebration' : 'birthday';
      const evId = (item && (item.celebrationId || item.id || item.memberId)) || 'today';
      const ok = await window.FTMusic.play(kind, String(evId), {
        forceEnable: true,
        loop: true,
        celebrationTheme: item && item.theme
      });
      xbdPlaying = !!ok;
    }
    xbdSyncBtns();
  }
  function xbdToggleMute() {
    const m = !xbdMuted();
    try { localStorage.setItem('ftSoundMuted', m ? '1' : '0'); } catch (e) { }
    if (window.FTMusic) window.FTMusic.setEnabled(!m);
    if (m) xbdStopTune(); else xbdSyncBtns();
  }
  const xbdAvatarFor = (x) => {
    if (x.category === 'celebration') return `<span class="sm-av sm-av-i">${esc(x.emoji || '🎉')}</span>`;
    const nm = xName(x);
    const ppl = (typeof people !== 'undefined' && Array.isArray(people)) ? people : [];
    const n = String(nm || '').trim().toLowerCase();
    const p = n && ppl.find((q) => String(q.name || '').trim().toLowerCase() === n || (q.nickname && String(q.nickname).trim().toLowerCase() === n) || String(q.name || '').trim().toLowerCase().split(' ')[0] === n);
    if (p && p.photo) return `<img class="sm-av" src="${esc(p.photo)}" alt="">`;
    const ini = (String(nm || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || '?').toUpperCase();
    return `<span class="sm-av sm-av-i">${esc(ini)}</span>`;
  };
  function xbdBannerHtml(d) {
    return d.todayCelebrations.length ? `<div class="sm-todaybanner xbd" id="smBdaySlider"><div class="xbd-head">✨ Today's Family Events · <span>ഇന്നത്തെ വിശേഷങ്ങൾ</span> (${d.todayCelebrations.length})</div><div class="xbd-chips"><button class="xbd-chip xbd-mute" type="button">🔊 Sound on</button><button class="xbd-chip xbd-all" type="button">All Events</button></div><div class="xbd-track">${d.todayCelebrations.map((x, i) => {
      const nm = xName(x);
      const em = x.emoji || ({ birthday: '🎂', wedding: '💍', engagement: '💍', death: '🌹' })[x.category] || '🎉';
      return `<div class="xbd-card"><div class="xbd-top"><span class="xbd-avatar xbd-open" data-i="${i}">${xbdAvatarFor(x)}<i class="xbd-cake">${esc(em)}</i></span><div class="xbd-info"><span class="xbd-badges"><b class="xbd-today">TODAY</b><span class="xbd-kind">${esc(xKind(x))} · ${esc(xDate(x))}</span></span><span class="xbd-name xbd-open" data-i="${i}">${esc(nm)}</span><span class="xbd-sub">${esc(xSub(x, d.today))}</span></div></div><div class="xbd-count"><b class="xbd-today2">TODAY!</b><span class="xbd-box"><b data-cd-h>0</b><small>HOURS</small></span><span class="xbd-box"><b data-cd-m>00</b><small>MIN</small></span><span class="xbd-box"><b data-cd-s>00</b><small>SEC</small></span>${x.category === 'death' ? '' : `<button class="xbd-play" data-i="${i}" type="button">♫ Play</button>`}</div><div class="xbd-actions"><button class="secondary xbd-wish" data-i="${i}" type="button">✈ Send Wishes</button>${x.memberId ? `<button class="secondary xbd-prof" data-i="${i}" type="button">View Profile</button>` : `<button class="secondary xbd-open" data-i="${i}" type="button">🎴 Open Card</button>`}</div></div>`;
    }).join('')}</div>${d.todayCelebrations.length > 1 ? `<div class="xbd-dots">${d.todayCelebrations.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}</div>` : '';
  }
  function wireXbdBanner(slider, items) {
    slider.querySelectorAll('.xbd-wish').forEach((b) => { b.onclick = () => sendWish(items[Number(b.dataset.i)]); });
    slider.querySelectorAll('.xbd-prof').forEach((b) => { b.onclick = () => { const it = items[Number(b.dataset.i)]; if (it && it.memberId) window.showMemberProfile(it.memberId); }; });
    slider.querySelectorAll('.xbd-open').forEach((el) => { el.onclick = () => openCelebratePage(items[Number(el.dataset.i)]); });
    slider.querySelectorAll('.xbd-play').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); xbdTogglePlay(items[Number(b.dataset.i)]); }; });
    slider.querySelectorAll('.xbd-mute').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); xbdToggleMute(); }; });
    slider.querySelectorAll('.xbd-all').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); const n = document.querySelector('.navbtn[data-page="events"]'); if (n) n.click(); }; });
    xbdSyncBtns();
    wireBdaySlider(slider, items.length);
    if (window.__xbdCd) clearInterval(window.__xbdCd);
    const cdTick = () => { const now = new Date(); const end = new Date(now); end.setHours(24, 0, 0, 0); const left = Math.max(0, Math.floor((end - now) / 1000)); const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), ss = left % 60; slider.querySelectorAll('[data-cd-h]').forEach((el) => { el.textContent = h; }); slider.querySelectorAll('[data-cd-m]').forEach((el) => { el.textContent = String(m).padStart(2, '0'); }); slider.querySelectorAll('[data-cd-s]').forEach((el) => { el.textContent = String(ss).padStart(2, '0'); }); };
    cdTick(); window.__xbdCd = setInterval(cdTick, 1000);
  }
  async function renderTreeBanner() {
    const host = document.getElementById('treeView'); if (!host) return;
    const old = host.querySelector('#smBdaySlider'); if (old) { if (window.__xbdCd) { clearInterval(window.__xbdCd); window.__xbdCd = 0; } old.remove(); }
    let d = { today: new Date().toISOString().slice(0, 10), todayCelebrations: [] };
    try { d = await api('GET', '/dashboard'); } catch (e) { }
    d = mergeTodayCelebrations(d);
    if (!d.todayCelebrations.length) return;
    const wrap = document.createElement('div'); wrap.innerHTML = xbdBannerHtml(d);
    const el = wrap.firstElementChild; if (!el) return;
    const anchorEl = document.getElementById('tomorrowEventNotice') || host.querySelector('.tree-wrap');
    (anchorEl || host).insertAdjacentElement('afterend', el);
    wireXbdBanner(el, d.todayCelebrations);
  }
  window.ftRefreshTreeBanner = renderTreeBanner;

  async function renderHome(sec) {
    let d = await api('GET', '/dashboard');
    d = mergeTodayCelebrations(d);
    let acts = []; if (isAdmin()) { try { acts = (await api('GET', '/activity')).entries; } catch (e) { acts = []; } }
    const ppl = (typeof people !== 'undefined' && Array.isArray(people)) ? people : [];
    const avatarFor = (nm) => { const n = String(nm || '').trim().toLowerCase(); const p = n && ppl.find((x) => String(x.name || '').trim().toLowerCase() === n || (x.nickname && String(x.nickname).trim().toLowerCase() === n) || String(x.name || '').trim().toLowerCase().split(' ')[0] === n); if (p && p.photo) return `<img class="sm-av" src="${esc(p.photo)}" alt="">`; const ini = (String(nm || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || '?').toUpperCase(); return `<span class="sm-av sm-av-i">${esc(ini)}</span>`; };
    const logHtml = acts.length ? acts.slice(0, 25).map((x) => `<li class="sm-log">${avatarFor(x.who)}<div><span><b>${esc(x.who)}</b> ${esc(x.text)}${x.label ? ': <i>' + esc(x.label) + '</i>' : ''}${isAdmin() && x.id ? ` <button class="secondary sm-del" data-k="activity" data-id="${esc(x.id)}" type="button" aria-label="Delete this log">🗑</button>` : ''}</span><small>${new Date(x.ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}</small></div></li>`).join('') : '<li class="muted">Nothing yet. New additions will show here.</li>';
    const stories = (typeof familyStories !== 'undefined' ? familyStories : []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 3);
    const albums = (typeof familyAlbum !== 'undefined' ? familyAlbum : []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 6);
    const evs = (typeof customEvents !== 'undefined' ? customEvents : []).filter((e) => e.date >= d.today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    const festsUpcoming = window.FTCelebrations ? window.FTCelebrations.getCommonCelebrationsUpcoming().slice(0, 4) : [];
    const rl = (arr, empty) => arr.length ? arr.map((x) => `<li><span>${x.emoji ? esc(x.emoji) + ' ' : ''}${esc(x.title)}</span><small>${x.daysUntil === 0 ? 'Today' : (x.daysUntil != null ? 'in ' + x.daysUntil + ' d' : '')}${x.next ? ' · ' + dstr(x.next) : ''}</small></li>`).join('') : `<li class="muted">${empty}</li>`;
    sec.innerHTML = `
    <div class="sm-head"><h2>🏠 Family Dashboard</h2><div class="sm-actions"><button class="secondary" id="smTheme">${document.documentElement.dataset.theme === 'dark' ? '☀️ Light' : '🌙 Dark'}</button></div></div>

    <div class="sm-stats">
      <div class="sm-stat"><strong>${d.totals.members}</strong><small>Members</small></div>
      <div class="sm-stat"><strong>${d.totals.branches}</strong><small>Branches</small></div>
      <div class="sm-stat"><strong>${d.totals.generations}</strong><small>Generations</small></div>
      <div class="sm-stat"><strong>${d.pendingInvitations}</strong><small>Pending invitations</small></div>
      <div class="sm-stat"><strong>${d.unreadNotifications}</strong><small>Unread alerts</small></div>
    </div>
    <div class="sm-search-hub sm-search-icons" aria-label="Family search">
      <button type="button" class="sm-home-search-icon" data-home-search="member" aria-label="Family Member Search" title="Family Member Search">👤<span>⌕</span></button>
      <button type="button" class="sm-home-search-icon" data-home-search="branch" aria-label="Family Branch Search" title="Family Branch Search">🌿<span>⌕</span></button>
    </div>
    <div class="sm-quick">
<button data-go="functions">＋ Function</button><button data-go="reminders">⏰ Reminders</button><button data-go="alerts">🔔 Alerts</button>
      <button data-page-go="events">🎉 Events</button><button data-page-go="album">🖼️ Album</button><button data-page-go="stories">📖 Stories</button><button data-page-go="members">👥 Members</button>
    </div>
    <div class="sm-grid">
      <div class="sm-card"><h3>🎉 Today</h3><ul>${rl(d.todayCelebrations, 'Nothing today')}</ul></div>
      <div class="sm-card"><h3>🎂 Upcoming birthdays</h3><ul>${rl(d.upcomingBirthdays, 'None in the next 30 days')}</ul></div>
      <div class="sm-card"><h3>💍 Upcoming anniversaries</h3><ul>${rl(d.upcomingAnniversaries, 'None in the next 30 days')}</ul></div>
      <div class="sm-card"><h3>🌙 Upcoming festivals</h3><ul>${festsUpcoming.length ? festsUpcoming.map((f) => `<li><span>${esc(f.emoji)} ${esc(f.name)}</span><small>${f.days === 0 ? 'Today' : 'in ' + f.days + ' d'}${f.hijriLabel ? ' · ' + esc(f.hijriLabel) : ''}</small></li>`).join('') : '<li class="muted">No festivals enabled</li>'}</ul></div>
      <div class="sm-card"><h3>🏛️ Upcoming functions</h3><ul>${d.upcomingFunctions.length ? d.upcomingFunctions.map((f) => `<li><span>${esc(f.title)}</span><small>${dstr(f.date)} · ${f.pending} pending</small></li>`).join('') : '<li class="muted">No functions yet</li>'}</ul></div>
      <div class="sm-card"><h3>📅 Events</h3><ul>${evs.length ? evs.map((e) => `<li><span>${esc(e.name)}</span><small>${dstr(e.date)}</small></li>`).join('') : '<li class="muted">No upcoming events</li>'}</ul></div>
      <div class="sm-card"><h3>📖 Recent stories</h3><ul>${stories.length ? stories.map((s) => `<li><span>${esc(s.title || 'Story')}</span></li>`).join('') : '<li class="muted">No stories yet</li>'}</ul></div>
      <div class="sm-card wide"><h3>🖼️ Recent album photos</h3><div class="sm-thumbs">${albums.length ? albums.map((a) => `<img loading="lazy" alt="" src="${esc(a.photo || '')}">`).join('') : '<span class="muted">No photos yet</span>'}</div></div>
    </div>
    ${isAdmin() ? `<div class="sm-card sm-logs"><h3>🕘 Recent Logs</h3><ul>${logHtml}</ul></div>` : ''}`;
    sec.querySelector('#smTheme').onclick = () => { applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); renderHome(sec); };
    const openHomePicker = (kind, anchor) => {
      const previous = document.getElementById('smHomeMemberPicker'); if (previous) previous.remove();
      const isMember = kind === 'member';
      const panel = document.createElement('div'); panel.id = 'smHomeMemberPicker'; panel.className = 'sm-home-picker';
      panel.innerHTML = '<div class="sm-home-picker-head"><strong>' + (isMember ? 'Family Member Search' : 'Family Branch Search') + '</strong><button type="button" class="sm-home-picker-close" aria-label="Close">×</button></div><label class="sm-home-picker-input"><span>⌕</span><input type="search" placeholder="Search all members" autocomplete="off"></label><div class="sm-home-picker-results" role="listbox"></div>';
      document.body.appendChild(panel);
      const input = panel.querySelector('input'), results = panel.querySelector('.sm-home-picker-results');
      const all = ppl.slice().sort((a,b) => String(a.name||'').localeCompare(String(b.name||'')));
      const place = () => {
        const r = anchor.getBoundingClientRect(), w = Math.min(380, window.innerWidth - 24);
        panel.style.width = w + 'px';
        panel.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px';
        panel.style.top = Math.max(12, Math.min(r.bottom + 8, window.innerHeight - 300)) + 'px';
      };
      const draw = () => {
        const q = input.value.trim().toLocaleLowerCase();
        const hits = all.filter(p => [p.name,p.nickname,p.branchLabel,p.branch_label].some(v => String(v||'').toLocaleLowerCase().includes(q)));
        results.innerHTML = hits.length ? hits.map(p => {
          const details = [p.nickname, p.branchLabel || p.branch_label, p.gender, p.livingStatus || p.living_status].filter(Boolean).join(' · ');
          return '<button type="button" class="sm-home-picker-item" data-person-id="' + esc(p.id) + '"><strong>' + esc(p.name || 'Unnamed member') + '</strong>' + (details ? '<small>' + esc(details) + '</small>' : '') + '</button>';
        }).join('') : '<div class="sm-home-picker-empty">പേര് കണ്ടെത്താനായില്ല</div>';
      };
      const cleanup = () => { panel.remove(); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', keydown, true); window.removeEventListener('resize', place); };
      const outside = e => { if (!panel.contains(e.target) && !anchor.contains(e.target)) cleanup(); };
      const keydown = e => { if (e.key === 'Escape') cleanup(); };
      panel.querySelector('.sm-home-picker-close').onclick = cleanup;
      input.addEventListener('input', draw);
      results.addEventListener('click', e => {
        const item = e.target.closest('[data-person-id]'); if (!item) return;
        const id = item.dataset.personId; cleanup();
        if (isMember) showOnlyPerson(id); else showBranchOnly(id);
      });
      document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', keydown, true); window.addEventListener('resize', place);
      draw(); place(); setTimeout(() => { input.focus(); place(); }, 30);
    };
    sec.querySelectorAll('[data-home-search]').forEach(btn => {
      btn.onclick = () => openHomePicker(btn.dataset.homeSearch, btn);
    });
    sec.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => views[b.dataset.go] && views[b.dataset.go].b.click()));
    sec.querySelectorAll('[data-page-go]').forEach((b) => (b.onclick = () => document.querySelector(`.navbtn[data-page="${b.dataset.pageGo}"]`).click()));
    refreshBadge(d.unreadNotifications);
  }

  // ---------- reminders ----------
  let remFilter = 'all', calY, calM;
  async function renderReminders(sec) {
    const now = new Date(); if (!calY) { calY = now.getFullYear(); calM = now.getMonth() + 1; }
    const [rj, cj] = await Promise.all([api('GET', '/reminders'), api('GET', `/calendar?year=${calY}&month=${calM}`)]);
    const list = rj.reminders.filter((r) => remFilter === 'all' || r.category === remFilter);
    sec.innerHTML = `
    <div class="sm-head"><h2>⏰ Reminders</h2>${isAdmin() ? '<div class="sm-actions"><button id="smAddRem">＋ Add reminder</button></div>' : ''}</div>
    <p class="hint">Birthdays, wedding and engagement anniversaries are created automatically from member dates on the server. Manual reminders repeat every year.</p>
    <div class="sm-chips">${['all', 'birthday', 'wedding', 'engagement', 'other'].map((c) => `<button class="sm-chip ${remFilter === c ? 'on' : ''}" data-f="${c}">${c === 'all' ? 'All' : CAT[c]}</button>`).join('')}</div>
    <div class="sm-split"><div class="sm-card"><h3>Upcoming</h3><ul class="sm-rem">${list.length ? list.map((r) => `
      <li class="${r.enabled ? '' : 'off'}"><div><b>${esc(r.title)}</b><small>${CAT[r.category]} · ${r.day} ${MONTHS[r.month - 1].slice(0, 3)} · notify ${esc(r.daysBefore.join('/'))} d before${r.source === 'auto' ? ' · auto' : ''}${r.next ? ' · next ' + dstr(r.next) + (r.daysUntil === 0 ? ' (today)' : ' (in ' + r.daysUntil + ' d)') : ''}</small></div>
      ${isAdmin() ? `<div class="sm-rb"><button class="secondary" data-t="${r.id}">${r.enabled ? 'Disable' : 'Enable'}</button><button class="secondary" data-e="${r.id}">Edit</button><button class="danger" data-d="${r.id}">Delete</button></div>` : ''}</li>`).join('') : '<li class="muted">No reminders</li>'}</ul></div>
    <div class="sm-card"><div class="sm-calnav"><button class="secondary" id="smPrev">‹</button><h3>${MONTHS[calM - 1]} ${calY}</h3><button class="secondary" id="smNext">›</button></div><div id="smCal"></div></div></div>`;
    const first = new Date(calY, calM - 1, 1).getDay(), dim = new Date(calY, calM, 0).getDate();
    const byDay = {}; cj.items.forEach((i) => { const d = +String(i.date).slice(8, 10); (byDay[d] = byDay[d] || []).push(i); });
    let g = '<div class="sm-cal">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<i class="h">${x}</i>`).join('');
    for (let i = 0; i < first; i++) g += '<i></i>';
    for (let d = 1; d <= dim; d++) { const it = byDay[d] || []; g += `<i class="${it.length ? 'has' : ''}" title="${esc(it.map((x) => x.title).join('\n'))}">${d}${it.length ? `<em>${it.length}</em>` : ''}</i>`; }
    sec.querySelector('#smCal').innerHTML = g + '</div>' + (cj.items.length ? '<ul class="sm-calist">' + cj.items.map((i) => `<li>${dstr(i.date)} · ${esc(i.title)}</li>`).join('') + '</ul>' : '');
    sec.querySelectorAll('.sm-chip').forEach((b) => (b.onclick = () => { remFilter = b.dataset.f; renderReminders(sec); }));
    sec.querySelector('#smPrev').onclick = () => { calM--; if (calM < 1) { calM = 12; calY--; } renderReminders(sec); };
    sec.querySelector('#smNext').onclick = () => { calM++; if (calM > 12) { calM = 1; calY++; } renderReminders(sec); };
    if (!isAdmin()) return;
    const byId = Object.fromEntries(rj.reminders.map((r) => [r.id, r]));
    sec.querySelectorAll('[data-t]').forEach((b) => (b.onclick = async () => { try { await api('PUT', '/reminders/' + b.dataset.t, { enabled: !byId[b.dataset.t].enabled }); renderReminders(sec); } catch (e) { fail(e); } }));
    sec.querySelectorAll('[data-d]').forEach((b) => (b.onclick = async () => { if (!confirm('Delete this reminder?' + (byId[b.dataset.d] && byId[b.dataset.d].source === 'auto' ? ' It is created from a member date, so it will be removed from the list and will not come back.' : ''))) return; try { await api('DELETE', '/reminders/' + b.dataset.d); renderReminders(sec); } catch (e) { fail(e); } }));
    sec.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => remForm(byId[b.dataset.e], sec)));
    sec.querySelector('#smAddRem').onclick = () => remForm(null, sec);
  }
  function remForm(r, sec) {
    const auto = r && r.source === 'auto';
    const m = modal(`<h2>${r ? 'Edit' : 'Add'} reminder</h2><form class="sm-form">
      <label>Title<input name="title" required maxlength="120" value="${esc(r ? r.title : '')}" ${auto ? 'disabled' : ''}></label>
      <label>Type<select name="category" ${auto ? 'disabled' : ''}>${['other', 'birthday', 'wedding', 'engagement'].filter((c) => !auto || c === r.category).map((c) => `<option value="${c}" ${r && r.category === c ? 'selected' : ''}>${CAT[c]}</option>`).join('')}</select></label>
      <div class="sm-two"><label>Month<select name="month" ${auto ? 'disabled' : ''}>${MONTHS.map((x, i) => `<option value="${i + 1}" ${r && r.month === i + 1 ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>Day<input name="day" type="number" min="1" max="31" required value="${r ? r.day : ''}" ${auto ? 'disabled' : ''}></label></div>
      <fieldset><legend>Notify before</legend>${[1, 3, 7, 30].map((n) => `<label class="sm-inl"><input type="checkbox" name="db" value="${n}" ${r ? (r.daysBefore.includes(n) ? 'checked' : '') : (n === 1 || n === 7 ? 'checked' : '')}> ${n} day${n > 1 ? 's' : ''}</label>`).join('')}<label class="sm-inl"><input type="checkbox" name="db" value="0" ${!r || r.daysBefore.includes(0) ? 'checked' : ''}> On the day</label></fieldset>
      <div class="sm-actions"><button type="submit">Save</button></div></form>`);
    m.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const f = e.target; const daysBefore = [...f.querySelectorAll('[name=db]:checked')].map((x) => +x.value);
      try {
        if (r) await api('PUT', '/reminders/' + r.id, auto ? { daysBefore } : { title: f.title.value, category: f.category.value, month: +f.month.value, day: +f.day.value, daysBefore });
        else await api('POST', '/reminders', { title: f.title.value, category: f.category.value, month: +f.month.value, day: +f.day.value, daysBefore });
        m.remove(); renderReminders(sec);
      } catch (er) { fail(er); }
    };
  }

  // ---------- functions & invitations ----------
  const fq = { q: '', branch: '', when: 'upcoming', from: '', to: '' };
  async function renderFunctions(sec) {
    await loadMeta();
    const p = new URLSearchParams(Object.entries(fq).filter(([, v]) => v)).toString();
    const j = await api('GET', '/functions' + (p ? '?' + p : ''));
    sec.innerHTML = `<div class="sm-head"><h2>🏛️ Functions</h2>${isAdmin() ? '<div class="sm-actions"><button id="smAddFn">＋ New function</button></div>' : ''}</div>
    <div class="sm-filters"><input type="search" id="fq" placeholder="Search by name..." value="${esc(fq.q)}"><select id="fb">${branchOpts('All branches')}</select>
    <select id="fw"><option value="upcoming">Upcoming</option><option value="past">Past</option><option value="">All</option></select>
    <input type="date" id="ff" value="${fq.from}" title="From"><input type="date" id="ft" value="${fq.to}" title="To"><button type="button" class="secondary" id="fclr">Reset</button></div>
    <div class="sm-fnlist">${j.functions.length ? j.functions.map((f) => `<article class="sm-card fn" data-id="${f.id}"><h3>${esc(f.title)}</h3><small>${dstr(f.date)}${f.time ? ' · ' + esc(f.time) : ''}${f.venue ? ' · ' + esc(f.venue) : ''} · ${esc(f.category)}</small>
      <div class="sm-rsvp"><span class="a">✔ ${f.accepted || 0}</span><span class="d">✘ ${f.declined || 0}</span><span class="p">⏳ ${f.pending || 0}</span></div></article>`).join('') : '<div class="sm-empty"><b>No functions found</b><span>' + (fq.q || fq.branch || fq.from || fq.to || fq.when !== 'upcoming' ? 'Nothing fits these filters. Tap Reset.' : 'No upcoming functions yet. Choose "All" to see past ones.') + '</span></div>'}</div>`;
    sec.querySelector('#fb').value = fq.branch; sec.querySelector('#fw').value = fq.when;
    const re = () => { fq.q = sec.querySelector('#fq').value; fq.branch = sec.querySelector('#fb').value; fq.when = sec.querySelector('#fw').value; fq.from = sec.querySelector('#ff').value; fq.to = sec.querySelector('#ft').value; renderFunctions(sec).catch(fail); };
    let t; sec.querySelector('#fq').oninput = () => { clearTimeout(t); t = setTimeout(re, 400); };
    sec.querySelector('#fclr').onclick = () => { Object.assign(fq, { q: '', branch: '', when: 'upcoming', from: '', to: '' }); renderFunctions(sec).catch(fail); };
    ['fb', 'fw', 'ff', 'ft'].forEach((i) => (sec.querySelector('#' + i).onchange = re));
    try { attachMemberSearch('fb', 'Search family branch'); } catch (e) { }
    sec.querySelectorAll('.fn').forEach((c) => (c.onclick = () => fnDetail(j.functions.find((x) => x.id === c.dataset.id), sec)));
    if (isAdmin()) sec.querySelector('#smAddFn').onclick = () => fnForm(null, sec);
  }
  function fnForm(f, sec) {
    const m = modal(`<h2>${f ? 'Edit' : 'New'} function</h2><form class="sm-form">
      <label>Name<input name="title" required maxlength="120" value="${esc(f ? f.title : '')}"></label>
      <div class="sm-two"><label>Date *<input type="date" name="date" required value="${f ? f.date : ''}"></label><label>Time (optional)<input type="time" name="time" value="${f ? esc(f.time) : ''}"></label></div>
      <label>Venue<input name="venue" maxlength="200" value="${esc(f ? f.venue : '')}"></label>
      <label>Category<input name="category" maxlength="40" value="${esc(f ? f.category : 'Function')}"></label>
      <div class="sm-lbl">Visible to
        <div class="sm-seg" data-seg><button type="button" data-v="all" class="${f && f.branchKeys && f.branchKeys.length ? 'secondary' : 'gold'}">All members</button><button type="button" data-v="branches" class="${f && f.branchKeys && f.branchKeys.length ? 'gold' : 'secondary'}">Family branches</button><button type="button" data-v="members" class="secondary">Members</button></div>
        <div class="vis-b" ${f && f.branchKeys && f.branchKeys.length ? '' : 'hidden'}>${chipBox('branchKeys', meta.branches.map((b) => ({ v: b.key, t: b.label })), f ? f.branchKeys : [])}</div>
        <div class="vis-m" hidden><div data-fill="visMembers"><small class="muted">Loading members...</small></div><small class="muted">Shown to the family branch of each member you pick.</small></div>
      </div>
      <label>Details<textarea name="description" maxlength="1500">${esc(f ? f.description : '')}</textarea></label>
      <div class="sm-actions"><button type="submit">Save</button></div></form>`);
    let visMode = f && f.branchKeys && f.branchKeys.length ? 'branches' : 'all'; let memberBranch = {};
    m.querySelectorAll('[data-seg] button').forEach((b) => (b.onclick = () => { visMode = b.dataset.v; m.querySelectorAll('[data-seg] button').forEach((x) => { x.classList.toggle('gold', x === b); x.classList.toggle('secondary', x !== b); }); m.querySelector('.vis-b').hidden = visMode !== 'branches'; m.querySelector('.vis-m').hidden = visMode !== 'members'; }));
    api('GET', '/members').then((r) => { r.members.forEach((p) => { memberBranch[p.id] = p.branch_key; }); m.querySelector('[data-fill="visMembers"]').innerHTML = chipBox('visMembers', r.members.map((p) => ({ v: p.id, t: p.name + (p.living ? '' : ' (deceased)') }))); m.querySelectorAll('.sm-pk').forEach(pkRefresh); }).catch(() => { });
    m.querySelectorAll('.sm-pk').forEach(pkRefresh);
    m.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const x = e.target;
      let keys = [];
      if (visMode === 'branches') keys = chipVals(m, 'branchKeys');
      if (visMode === 'members') keys = [...new Set(chipVals(m, 'visMembers').map((id) => memberBranch[id]).filter(Boolean))];
      if (visMode !== 'all' && !keys.length) { toast('Pick at least one ' + (visMode === 'members' ? 'member' : 'branch') + ', or choose All members.'); return; }
      const body = { title: x.title.value, date: x.date.value, time: x.time.value, venue: x.venue.value, category: x.category.value, description: x.description.value, branchKeys: keys };
      try { if (f) await api('PUT', '/functions/' + f.id, body); else await api('POST', '/functions', body); m.remove(); renderFunctions(sec); } catch (er) { fail(er); }
    };
  }
  async function fnDetail(f, sec) {
    const m = modal('<p class="muted">Loading...</p>', true);
    async function draw() {
      const j = await api('GET', `/functions/${f.id}/invitations`);
      const inv = j.invitations;
      m.querySelector('.sm-dlg').innerHTML = `<button class="secondary sm-x" type="button">✕</button>
      <h2>${esc(f.title)}</h2><p class="muted">${dstr(f.date)}${f.time ? ' · ' + esc(f.time) : ''}${f.venue ? ' · ' + esc(f.venue) : ''}</p>
      ${isAdmin() ? '<div class="sm-actions"><button id="fnInv">✉️ Invite people</button><button class="secondary" id="fnEdit">Edit</button><button class="danger" id="fnDel">Delete</button></div>' : ''}
      <h3>Invitations (${inv.length})</h3>
      <div class="sm-inv">${inv.length ? inv.map((i) => `<div class="row"><div><b>${esc(i.name)}</b><small>${esc(i.branch)} · Gen ${i.generation}</small></div>
        <select data-s="${i.id}"><option value="pending" ${i.status === 'pending' ? 'selected' : ''}>Pending</option><option value="accepted" ${i.status === 'accepted' ? 'selected' : ''}>Accepted</option><option value="declined" ${i.status === 'declined' ? 'selected' : ''}>Declined</option></select>
        ${isAdmin() && i.whatsappLink ? `<a class="wa" href="${esc(i.whatsappLink)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${isAdmin() ? `<button class="secondary" data-cp="${i.id}">Copy link</button><button class="danger" data-rm="${i.id}">✕</button>` : ''}</div>`).join('') : '<p class="muted">Nobody invited yet.</p>'}</div>
      <p class="hint">WhatsApp opens a ready message that you tap to send. Nothing is sent automatically.</p>`;
      m.querySelector('.sm-x').onclick = () => { m.remove(); renderFunctions(sec); };
      m.querySelectorAll('[data-s]').forEach((s) => (s.onchange = async () => { try { await api('PUT', '/invitations/' + s.dataset.s, { status: s.value }); } catch (e) { fail(e); } }));
      const byId = Object.fromEntries(inv.map((i) => [i.id, i]));
      m.querySelectorAll('[data-cp]').forEach((b) => (b.onclick = () => { const u = byId[b.dataset.cp].rsvpUrl; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Link copied'), () => prompt('Copy this link', u)); }));
      m.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = async () => { try { await api('DELETE', '/invitations/' + b.dataset.rm); draw(); } catch (e) { fail(e); } }));
      if (isAdmin()) {
        m.querySelector('#fnInv').onclick = () => inviteForm(f, draw);
        m.querySelector('#fnEdit').onclick = () => { m.remove(); fnForm(f, sec); };
        m.querySelector('#fnDel').onclick = async () => { if (!confirm('Delete this function and its invitations?')) return; try { await api('DELETE', '/functions/' + f.id); m.remove(); renderFunctions(sec); } catch (e) { fail(e); } };
      }
    }
    draw().catch((e) => { fail(e); m.remove(); });
  }
  function inviteForm(f, done) {
    const m = modal(`<h2>Invite to ${esc(f.title)}</h2><form class="sm-form">
      <label>Who<select name="mode"><option value="all">Whole family</option><option value="branches">Selected branches</option><option value="generations">Selected generations</option><option value="members">Specific members</option></select></label>
      <div class="mb sm-lbl" hidden>Branches${chipBox('branchKeys', meta.branches.map((b) => ({ v: b.key, t: b.label })))}</div>
      <div class="mg sm-lbl" hidden>Generations${chipBox('generations', meta.generations.map((g) => ({ v: String(g), t: 'Generation ' + g })))}</div>
      <div class="mm sm-lbl" hidden>Members<div data-fill="memberIds"></div></div>
      <div class="sm-lbl">Exclude members <small>(optional)</small><div data-fill="excludeIds"></div></div>
      <div class="sm-actions"><button type="button" class="secondary" id="pv">Preview recipients</button><button type="submit">Send invitations</button></div>
      <div id="pvOut" class="sm-pv"></div></form>`);
    api('GET', '/members').then((r) => { const items = r.members.map((p) => ({ v: p.id, t: p.name + (p.living ? '' : ' (deceased)') })); ['memberIds', 'excludeIds'].forEach((n) => { m.querySelector(`[data-fill="${n}"]`).innerHTML = chipBox(n, items); }); m.querySelectorAll('.sm-pk').forEach(pkRefresh); }).catch(fail);
    const f_ = m.querySelector('form');
    f_.mode.onchange = () => { m.querySelector('.mb').hidden = f_.mode.value !== 'branches'; m.querySelector('.mg').hidden = f_.mode.value !== 'generations'; m.querySelector('.mm').hidden = f_.mode.value !== 'members'; };
    const body = (preview) => ({ mode: f_.mode.value, preview, branchKeys: chipVals(m, 'branchKeys'), generations: chipVals(m, 'generations').map(Number), memberIds: chipVals(m, 'memberIds'), excludeIds: chipVals(m, 'excludeIds') });
    m.querySelector('#pv').onclick = async () => {
      try { const r = await api('POST', `/functions/${f.id}/invite`, body(true)); m.querySelector('#pvOut').innerHTML = `<b>${r.total} eligible</b> · ${r.newInvites} new · ${r.total - r.newInvites} already invited` + (r.recipients ? '<ul>' + r.recipients.map((x) => `<li>${esc(x.name)}${x.alreadyInvited ? ' <small>(already invited)</small>' : ''}</li>`).join('') + '</ul>' : ''); } catch (e) { fail(e); }
    };
    f_.onsubmit = async (e) => { e.preventDefault(); try { const r = await api('POST', `/functions/${f.id}/invite`, body(false)); toast(`${r.created} invited, ${r.skipped} duplicates skipped`); m.remove(); done(); } catch (er) { fail(er); } };
  }

  // ---------- alerts ----------
  function refreshBadge(n) { const b = $('smBadge'); if (!b) return; b.textContent = n > 99 ? '99+' : n; b.hidden = !n; }
  async function pollBadge() { try { const j = await api('GET', '/notifications'); refreshBadge(j.unread); } catch (e) { console.warn('Badge refresh failed:', e.message); } }
  async function renderAlerts(sec) {
    const j = await api('GET', '/notifications');
    sec.innerHTML = `<div class="sm-head"><h2>🔔 Notifications</h2><div class="sm-actions"><button class="secondary" id="smRead">Mark all read</button><button class="secondary" id="smPush">Enable phone alerts</button></div></div>
    ${isAdmin() ? '<div class="sm-actions"><button class="secondary" id="smLogins">Login History</button><button class="secondary" id="smOnline">Online Now</button><button class="secondary" id="smAudit">Last 24 Hours Activity</button><button class="secondary" id="smFailed">Failed Logins</button></div>' : ''}
    ${isAdmin() ? '<form class="sm-card sm-form" id="smAnn"><h3>📣 Announcement to family</h3><label>Title<input name="title" required maxlength="120"></label><label>Message<input name="body" maxlength="600"></label><div class="sm-actions"><button>Send announcement</button></div></form>' : ''}
    <ul class="sm-notes">${j.notifications.length ? j.notifications.map((n) => `<li class="${n.read ? '' : 'new'}"><b>${esc(n.title)}</b><span>${esc(n.body)}</span><small>${new Date(n.createdAt).toLocaleString()}</small></li>`).join('') : '<li class="muted">No notifications yet</li>'}</ul>
`;
    sec.querySelector('#smRead').onclick = async () => { await api('POST', '/notifications/read'); renderAlerts(sec); };
    sec.querySelector('#smPush').onclick = enablePush;
    refreshBadge(j.unread);
    if (isAdmin()) {
      sec.querySelector('#smAnn').onsubmit = async (e) => { e.preventDefault(); try { await api('POST', '/announcements', { title: e.target.title.value, body: e.target.body.value }); toast('Announcement sent'); renderAlerts(sec); } catch (er) { fail(er); } };
      sec.querySelector('#smLogins').onclick = async () => { try { const r = await fetch('/api/admin/logins'); const j = await r.json(); if (!r.ok) throw new Error(j.error); modal('<h2>Recent logins</h2><p class="hint">Names are typed by each person at login, so they are not verified.</p><div class="sm-audit">' + (isAdmin() && j.logins.length ? '<p><button class="secondary sm-delall" data-k="login" type="button">🗑 Delete all</button></p>' : '') + (j.logins.length ? j.logins.map((x) => `<div class="sm-delrow"><small>${new Date(x.ts).toLocaleString()}</small> <b>${esc(x.name)}</b> (${esc(x.role)})${isAdmin() && x.id ? ` <button class="secondary sm-del" data-k="login" data-id="${esc(x.id)}" type="button" aria-label="Delete this entry">🗑</button>` : ''}<br><small>${esc(x.ua || '')}</small></div>`).join('') : '<p class="muted">No logins recorded yet</p>') + '</div>', true); } catch (e) { fail(e); } };
      sec.querySelector('#smAudit').onclick = async () => { try { const a = await api('GET', '/activity'); const rows = a.entries.map((x) => `<div class="sm-delrow"><small>${new Date(x.ts).toLocaleString('en-IN')}</small><br><b>${esc(x.who || 'Unknown user')}</b> <span class="muted">(${esc(x.role === 'admin' ? 'Admin' : x.role === 'family' ? 'Family' : x.role || 'User')})</span><br>${esc(x.text || 'Updated information')}${x.label ? ': <b>' + esc(x.label) + '</b>' : ''}${isAdmin() && x.id ? ` <button class="secondary sm-del" data-k="activity" data-id="${esc(x.id)}" type="button" aria-label="Delete this entry">🗑</button>` : ''}</div>`).join(''); modal('<h2>Activity · Last 24 Hours</h2><p class="hint">Shows who added, edited or removed family information. Automatic technical saves are not shown here.</p><div class="sm-audit">' + (isAdmin() && a.entries.length ? '<p><button class="secondary sm-delall" data-k="activity" type="button">🗑 Delete all</button></p>' : '') + (rows || '<p class="muted">No member changes recorded in the last 24 hours.</p>') + '</div>', true); } catch (e) { fail(e); } };
      sec.querySelector('#smOnline').onclick = async () => { try { const r = await fetch('/api/admin/online'); const j = await r.json(); if (!r.ok) throw new Error(j.error); const html = j.online.length ? j.online.map(x => '<div class="sm-delrow"><b>'+esc(x.name)+'</b> ('+esc(x.role)+')<br><small>Last active: '+new Date(x.last_seen).toLocaleString()+'</small></div>').join('') : '<p class="muted">No one is currently online</p>'; modal('<h2>Online Members</h2><p class="hint">Online status expires after 90 seconds without a browser heartbeat.</p><div class="sm-audit">'+html+'</div>', true); } catch (e) { fail(e); } };
      sec.querySelector('#smFailed').onclick = async () => { try { const r = await fetch('/api/admin/failed-logins'); const j = await r.json(); if (!r.ok) throw new Error(j.error); const html = j.attempts.length ? j.attempts.map(x => '<div class="sm-delrow"><small>'+new Date(x.ts).toLocaleString()+'</small><br><b>'+esc(x.attempted_name || 'Name not entered')+'</b><br><small>'+esc(x.ua || '')+'</small></div>').join('') : '<p class="muted">No failed attempts recorded</p>'; modal('<h2>Failed Login Attempts · 24 Hours</h2><div class="sm-audit">'+html+'</div>', true); } catch (e) { fail(e); } };
    }
  }
  async function enablePush() {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return toast('This browser or app does not support push alerts. Alerts still show inside the app.', true);
      const perm = await Notification.requestPermission(); if (perm !== 'granted') return toast('Notification permission was not granted', true);
      const k = await api('GET', '/push/key'); if (!k.publicKey) return toast('Push is not configured on the server', true);
      const reg = await navigator.serviceWorker.register('/sw.js');
      const pad = '='.repeat((4 - (k.publicKey.length % 4)) % 4), raw = atob((k.publicKey + pad).replace(/-/g, '+').replace(/_/g, '/'));
      const key = Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await api('POST', '/push/subscribe', sub.toJSON()); toast('Phone alerts enabled');
    } catch (e) { fail(e); }
  }

  // ---------- member form extras (Structured Address + GPS Pin) & profile ----------
  function readFormAddressParts() {
    return {
      postOffice: ($('smPostOffice') && $('smPostOffice').value || '').trim(),
      houseName: ($('smHouseName') && $('smHouseName').value || '').trim(),
      street: ($('smStreet') && $('smStreet').value || '').trim(),
      landmark: ($('smLandmark') && $('smLandmark').value || '').trim(),
      city: ($('smCity') && $('smCity').value || '').trim(),
      district: ($('smDistrict') && $('smDistrict').value || '').trim(),
      state: ($('smState') && $('smState').value || '').trim(),
      pincode: ($('smPincode') && $('smPincode').value || '').trim(),
      country: ($('smCountry') && $('smCountry').value || '').trim()
    };
  }
  function applyStructuredToForm(data, overwriteExisting) {
    const map = [
      ['smCity', data.place || data.city],
      ['smPostOffice', data.postOffice],
      ['smHouseName', data.houseName],
      ['smStreet', data.street],
      ['smLandmark', data.landmark],
      ['smDistrict', data.district],
      ['smState', data.state],
      ['smPincode', data.pincode],
      ['smCountry', data.country]
    ];
    map.forEach(([id, val]) => {
      const el = $(id);
      if (el && val && (overwriteExisting || !el.value.trim())) el.value = val;
    });
    if ($('smPlaceId') && data.placeId) $('smPlaceId').value = data.placeId;
    const composed = window.FTAddresses ? window.FTAddresses.composeFullAddress(readFormAddressParts()) : '';
    if ($('smAddr') && (composed || data.address)) {
      if (overwriteExisting || !$('smAddr').value.trim()) $('smAddr').value = composed || data.address || '';
    }
  }

  let postOfficeLookupSequence = 0;
  async function lookupPostOfficeFromPinOrPlace(place, pincode, mapPostOffice) {
    const seq = ++postOfficeLookupSequence;
    const pin = String(pincode || '').replace(/\D/g, '');
    const query = String(place || '').trim();
    if (!/^\d{6}$/.test(pin) && query.length < 2) return;
    const input = $('smPostOffice'), pinInput = $('smPincode');
    if (!input) return;
    const canReplace = !input.value.trim() || input.dataset.autoFilled === '1';
    let list = $('smPostOfficeOptions');
    if (!list) {
      list = document.createElement('datalist');
      list.id = 'smPostOfficeOptions';
      input.insertAdjacentElement('afterend', list);
      input.setAttribute('list', list.id);
    }
    try {
      const endpoint = /^\d{6}$/.test(pin)
        ? 'https://api.postalpincode.in/pincode/' + pin
        : 'https://api.postalpincode.in/postoffice/' + encodeURIComponent(query);
      const response = await fetch(endpoint, { headers: { 'Accept': 'application/json' } });
      if (!response.ok) throw new Error('PIN lookup HTTP ' + response.status);
      const payload = await response.json();
      if (seq !== postOfficeLookupSequence) return;
      const result = Array.isArray(payload) ? payload[0] : payload;
      const offices = result && String(result.Status || '').toLowerCase() === 'success' && Array.isArray(result.PostOffice) ? result.PostOffice : [];
      if (!offices.length) return;
      const clean = value => String(value || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      const target = clean(mapPostOffice || query);
      const exactName = offices.filter(o => clean(o.Name) === target);
      const exactArea = offices.filter(o => [o.Block, o.Taluk, o.Name].some(v => clean(v) === target));
      const chosen = exactName.length === 1 ? exactName[0] : exactArea.length === 1 ? exactArea[0] : offices.length === 1 ? offices[0] : null;
      list.innerHTML = offices.slice(0, 60).map(o => '<option value="' + esc(o.Name || '') + '"></option>').join('');
      if (canReplace && chosen && chosen.Name) {
        input.value = chosen.Name;
        input.dataset.autoFilled = '1';
      } else if (canReplace && mapPostOffice) {
        input.value = mapPostOffice;
        input.dataset.autoFilled = '1';
      }
      const pins = [...new Set(offices.map(o => String(o.Pincode || pin || '').trim()).filter(Boolean))];
      if (pinInput && pins.length === 1 && !pinInput.value.trim()) pinInput.value = pins[0];
      const districts = [...new Set(offices.map(o => String(o.District || '').trim()).filter(Boolean))];
      const states = [...new Set(offices.map(o => String(o.State || '').trim()).filter(Boolean))];
      if (districts.length === 1 && $('smDistrict') && !$('smDistrict').value.trim()) $('smDistrict').value = districts[0];
      if (states.length === 1 && $('smState') && !$('smState').value.trim()) $('smState').value = states[0];
      if (window.FTAddresses && $('smAddr')) $('smAddr').value = window.FTAddresses.composeFullAddress(readFormAddressParts());
    } catch (error) {
      console.warn('India Post Office lookup unavailable:', error.message);
    }
  }

  function injectFormFields() {
    const grid = document.querySelector('#memberForm .formgrid'); if (!grid || $('smExtra')) return;
    const notes = $('notes').closest('.field');
    const html = document.createElement('div'); html.id = 'smExtra'; html.className = 'full sm-extra';
    html.innerHTML = `<div class="formgrid">
      <div class="field"><label>Blood group</label><select id="smBlood"><option value="">Unknown</option>${['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => `<option>${b}</option>`).join('')}</select></div>
      <div class="field"><label>Branch name (optional)</label><input id="smBranch" maxlength="80" placeholder="Auto from family line"></div>
      <div class="field"><label>Engagement date</label><input id="smEng" type="text" inputmode="numeric" maxlength="10" placeholder="DD-MM-YYYY"></div>
      <div class="field"><label>Generation (auto)</label><input id="smGen" readonly></div>
      <div class="field"><label>Mobile (with country code)</label><input id="smMobile" type="tel" maxlength="20" placeholder="+91 98765 43210"></div>
      <div class="field"><label>Mobile 2 (optional, with country code)</label><input id="smMobile2" type="tel" maxlength="20" placeholder="+91 98765 43210"></div>
      <div class="field"><label>WhatsApp number (if different)</label><input id="smWa" type="tel" maxlength="20" placeholder="+91 98765 43210"><label class="sm-inl sm-samewa"><input type="checkbox" id="smWaSame"> Same as mobile number</label></div>
      <div class="field"><label>Email</label><input id="smEmail" type="email" maxlength="120"></div>
      <div class="field"><label>Facebook (username or profile link)</label><input id="smFb" maxlength="200" placeholder="username or https://www.facebook.com/..."></div>
      <div class="field"><label>Instagram (username or profile link)</label><input id="smIg" maxlength="200" placeholder="username or https://www.instagram.com/..."></div>
      <div class="ft-addr-box">
        <div class="ft-addr-head"><h4>🏠 Address · വിലാസം</h4><div class="sm-addr-copy-row" style="display:flex;flex-wrap:wrap;gap:7px;margin:8px 0"><button type="button" class="secondary" data-copy-address="father">Father വിലാസം</button><button type="button" class="secondary" data-copy-address="mother">Mother വിലാസം</button><button type="button" class="secondary" data-copy-address="spouse">Husband / Wife വിലാസം</button></div></div>
       <div class="ft-addr-grid">
          <div class="field"><label>House / Flat Name</label><input id="smHouseName" maxlength="120" placeholder="House or Flat Name"></div>
          <div class="field"><label>Street / Road / Locality</label><input id="smStreet" maxlength="140" placeholder="Street, Ward or Locality"></div>
          <div class="field"><label>Landmark</label><input id="smLandmark" maxlength="120" placeholder="Near Temple / Mosque / Junction"></div>
          <div class="field"><label>City / Town / Village</label><input id="smCity" maxlength="140" placeholder="Type place, town or village"></div>
          <div class="field"><label>Post Office</label><input id="smPostOffice" list="smPostOfficeOptions" maxlength="120" placeholder="Post Office (auto-filled; editable)"><datalist id="smPostOfficeOptions"></datalist></div>
          <div class="field"><label>District</label><input id="smDistrict" list="smDistrictOptions" maxlength="100" placeholder="District"><datalist id="smDistrictOptions"><option value="Alappuzha"><option value="Ernakulam"><option value="Idukki"><option value="Kannur"><option value="Kasaragod"><option value="Kollam"><option value="Kottayam"><option value="Kozhikode"><option value="Malappuram"><option value="Palakkad"><option value="Pathanamthitta"><option value="Thiruvananthapuram"><option value="Thrissur"><option value="Wayanad"></datalist></div>
          <div class="field"><label>State</label><input id="smState" list="smStateOptions" maxlength="100" placeholder="State / Province"><datalist id="smStateOptions"><option value="Andhra Pradesh"><option value="Arunachal Pradesh"><option value="Assam"><option value="Bihar"><option value="Chhattisgarh"><option value="Goa"><option value="Gujarat"><option value="Haryana"><option value="Himachal Pradesh"><option value="Jharkhand"><option value="Karnataka"><option value="Kerala"><option value="Madhya Pradesh"><option value="Maharashtra"><option value="Manipur"><option value="Meghalaya"><option value="Mizoram"><option value="Nagaland"><option value="Odisha"><option value="Punjab"><option value="Rajasthan"><option value="Sikkim"><option value="Tamil Nadu"><option value="Telangana"><option value="Tripura"><option value="Uttar Pradesh"><option value="Uttarakhand"><option value="West Bengal"><option value="Andaman and Nicobar Islands"><option value="Chandigarh"><option value="Dadra and Nagar Haveli and Daman and Diu"><option value="Delhi"><option value="Jammu and Kashmir"><option value="Ladakh"><option value="Lakshadweep"><option value="Puducherry"></datalist></div>
          <div class="field"><label>Pincode / ZIP</label><input id="smPincode" maxlength="20" placeholder="682001"></div>
          <div class="field"><label>Country</label><input id="smCountry" maxlength="100" placeholder="India"></div>
          <div class="field full"><label>Full Address Preview / Custom Address</label><textarea id="smAddr" maxlength="400" rows="2" placeholder="Auto-filled from fields above or type full address"></textarea></div>
        </div>

      </div>
      <div class="field full"><label class="sm-inl"><input type="checkbox" id="smPriv"> Hide contact details from the family login (admin only)</label><small class="hint">Contacts are stored separately on the server. Leave empty if not known; nothing is guessed.</small></div></div>`;
    grid.insertBefore(html, notes);

    if (!$('smCountry').value.trim()) $('smCountry').value = 'India';
    $('smPostOffice').dataset.autoFilled = '';
    const postOfficeList = $('smPostOfficeOptions'); if (postOfficeList) postOfficeList.innerHTML = '';
    if (!$('smPostOffice').dataset.manualLookupBound) {
      $('smPostOffice').dataset.manualLookupBound = '1';
      $('smPostOffice').addEventListener('input', () => { $('smPostOffice').dataset.autoFilled = ''; });
      $('smPincode').addEventListener('change', () => {
        lookupPostOfficeFromPinOrPlace($('smCity').value, $('smPincode').value, '');
      });
    }
    ['smMobile','smMobile2','smWa'].forEach((id) => { const field = $(id); if (field && !field.value.trim()) field.value = '+91 '; });

    if (window.FTMap && typeof window.FTMap.attachAddressAutocomplete === 'function') {
      window.FTMap.attachAddressAutocomplete($('smCity'), { onSelect: function (data) {
        if (!data) return;
        $('smCity').value = data.place || data.city || $('smCity').value;
        if ($('smPostOffice').dataset.autoFilled === '1') $('smPostOffice').value = '';
        if (data.postOffice && (!$('smPostOffice').value.trim() || $('smPostOffice').dataset.autoFilled === '1')) {
          $('smPostOffice').value = data.postOffice;
          $('smPostOffice').dataset.autoFilled = '1';
        }
        applyStructuredToForm(data, true);
        const composed = window.FTAddresses ? window.FTAddresses.composeFullAddress(readFormAddressParts()) : '';
        if ($('smAddr') && composed) $('smAddr').value = composed;
        lookupPostOfficeFromPinOrPlace(data.place || data.city || $('smCity').value, data.pincode, data.postOffice);
      }});
    }

    const bindLocalSuggestions = (id, choices) => {
      const field = $(id);
      if (!field || field.dataset.localSuggestBound) return;
      field.dataset.localSuggestBound = '1';
      let wrap = field.closest('.ft-ac-wrap');
      if (!wrap) {
        wrap = document.createElement('div'); wrap.className = 'ft-ac-wrap';
        field.parentNode.insertBefore(wrap, field); wrap.appendChild(field);
      }
      const list = document.createElement('ul'); list.className = 'ft-ac-list'; list.hidden = true; list.setAttribute('role','listbox'); wrap.appendChild(list);
      const hide = () => { list.hidden = true; };
      const show = () => {
        const q = field.value.trim().toLocaleLowerCase();
        list.innerHTML = '';
        if (!q) { hide(); return; }
        const matches = choices.filter(x => x.toLocaleLowerCase().startsWith(q)).slice(0,8);
        if (!matches.length) { hide(); return; }
        matches.forEach(value => {
          const li = document.createElement('li'), btn = document.createElement('button');
          btn.type = 'button'; btn.className = 'ft-ac-item'; btn.textContent = value;
          btn.onmousedown = e => { e.preventDefault(); field.value = value; hide(); field.dispatchEvent(new Event('input',{bubbles:true})); };
          li.appendChild(btn); list.appendChild(li);
        });
        list.hidden = false;
      };
      field.addEventListener('input', show);
      field.addEventListener('focus', show);
      field.addEventListener('blur', () => setTimeout(hide,160));
    };
    bindLocalSuggestions('smDistrict', ['Alappuzha','Ernakulam','Idukki','Kannur','Kasaragod','Kollam','Kottayam','Kozhikode','Malappuram','Palakkad','Pathanamthitta','Thiruvananthapuram','Thrissur','Wayanad']);
    bindLocalSuggestions('smState', ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry']);
    bindLocalSuggestions('smCountry', ['India','Afghanistan','Australia','Bahrain','Bangladesh','Canada','China','France','Germany','Indonesia','Ireland','Italy','Japan','Kuwait','Malaysia','Maldives','Nepal','Netherlands','New Zealand','Oman','Pakistan','Qatar','Saudi Arabia','Singapore','South Africa','Sri Lanka','United Arab Emirates','United Kingdom','United States']);

    ['smBranch','smPostOffice','smHouseName','smStreet','smLandmark','smCity','smDistrict','smState','smCountry','smAddr'].forEach((id) => {
      const field = $(id);
      if (!field || field.dataset.titleCaseBound) return;
      field.dataset.titleCaseBound = '1';
      field.addEventListener('input', () => {
        const start = field.selectionStart, end = field.selectionEnd, before = field.value;
        const after = String(before).replace(/\p{L}[\p{L}\p{M}]*/gu, word => {
          const chars = Array.from(word);
          return chars.length ? chars[0].toLocaleUpperCase() + chars.slice(1).join('').toLocaleLowerCase() : word;
        });
        if (after !== before) { field.value = after; try { field.setSelectionRange(after.slice(0,start).length, after.slice(0,end).length); } catch (_) {} }
      });
    });

    const waSame = $('smWaSame'), waIn = $('smWa'), mobIn = $('smMobile');
    const syncWa = () => { if (waSame.checked) waIn.value = mobIn.value; };
    waSame.onchange = () => { if (waSame.checked) { syncWa(); waIn.setAttribute('readonly', ''); } else waIn.removeAttribute('readonly'); };
    mobIn.oninput = syncWa;

    // Live compose preview when structured address parts are edited
    const partIds = ['smPostOffice', 'smHouseName', 'smStreet', 'smLandmark', 'smCity', 'smDistrict', 'smState', 'smPincode', 'smCountry'];
    partIds.forEach((id) => {
      const el = $(id);
      if (el) el.addEventListener('input', () => {
        if (!window.FTAddresses) return;
        const c = window.FTAddresses.composeFullAddress(readFormAddressParts());
        if ($('smAddr')) $('smAddr').value = c;
      });
    });

    // Copy a selected family member's saved address with one tap.
    html.querySelectorAll('[data-copy-address]').forEach((button) => {
      button.addEventListener('click', async () => {
        const relation = button.dataset.copyAddress;
        const relationLabel = relation === 'father' ? 'Father' : relation === 'mother' ? 'Mother' : 'Spouse';
        const selectedId = $(relation) && $(relation).value;
        if (!selectedId) { toast(relationLabel + ' select ചെയ്തിട്ടില്ല.', true); return; }
        const person = (Array.isArray(people) ? people : []).find((x) => String(x.id) === String(selectedId));
        if (!person) { toast(relationLabel + ' വിവരങ്ങൾ കണ്ടെത്താനായില്ല.', true); return; }
        button.disabled = true;
        const originalText = button.textContent;
        button.textContent = 'Loading…';
        try {
          let contact = null;
          try {
            const result = await api('GET', '/contacts/' + encodeURIComponent(selectedId));
            contact = result && result.contact ? result.contact : null;
          } catch (e) { console.warn('Could not load saved address contact:', e.message); }
          if (contact && contact.hidden) {
            toast(relationLabel + ' address private ആയി സൂക്ഷിച്ചിരിക്കുന്നു.', true);
            return;
          }
          const hasParts = (x) => !!x && ['place','postOffice','houseName','street','landmark','city','district','state','pincode','country','address'].some((k) => String(x[k] || '').trim());
          const source = hasParts(contact) ? contact : person;
          if (!hasParts(source)) {
            toast(relationLabel + ' ന്റെ വിലാസം ലഭ്യമല്ല.', true);
            return;
          }
          ['smPostOffice','smHouseName','smStreet','smLandmark','smCity','smDistrict','smState','smPincode','smCountry','smAddr'].forEach((id) => { if ($(id)) $(id).value = ''; });
          applyStructuredToForm(source, true);
          if ($('smAddr') && !$('smAddr').value.trim() && source.address) $('smAddr').value = source.address;
          toast(relationLabel + ' വിലാസം ചേർത്തു.');
        } finally {
          button.disabled = false;
          button.textContent = originalText;
        }
      });
    });

    // Map picker, GPS pinning and map-based address lookup have been removed.

  }

  function autoBranchFromParents() {
    const list = Array.isArray(people) ? people : [];
    const byId = new Map(list.map(person => [String(person.id), person]));
    const fatherId = $('father') ? String($('father').value || '') : '';
    const motherId = $('mother') ? String($('mother').value || '') : '';
    const parent = byId.get(fatherId) || byId.get(motherId);
    if (!parent) return '';

    // Resolve the branch from the second-generation ancestor, not from a
    // previously saved branch label or the oldest generation.
    const ancestry = [];
    let current = parent;
    const seen = new Set();
    while (current && !seen.has(String(current.id))) {
      seen.add(String(current.id));
      ancestry.push(current);
      const nextId = current.father || current.mother || '';
      current = byId.get(String(nextId));
    }
    const anchor = ancestry.length > 1 ? ancestry[ancestry.length - 2] : ancestry[0];
    if (!anchor) return '';

    const spouse = anchor.spouse ? byId.get(String(anchor.spouse)) : null;
    const firstName = String(anchor.name || '').trim();
    const spouseName = spouse ? String(spouse.name || '').trim() : '';
    const coupleName = [firstName, spouseName].filter(Boolean).join(' – ');
    return coupleName ? coupleName + ' Family' : '';
  }
  function refreshAutoBranchName() {
    const field = $('smBranch');
    if (!field) return;
    const derived = autoBranchFromParents();
    if (derived) field.value = derived;
  }
  async function fillFormExtras(p) {
    injectFormFields();
    const set = (id, v) => { if ($(id)) $(id).value = v || ''; };
    ['smBlood', 'smBranch', 'smEng', 'smGen', 'smMobile', 'smMobile2', 'smWa', 'smEmail', 'smFb', 'smIg', 'smAddrSearch', 'smPostOffice', 'smHouseName', 'smStreet', 'smLandmark', 'smCity', 'smDistrict', 'smState', 'smPincode', 'smCountry', 'smAddr'].forEach((i) => set(i, ''));
    if ($('smPostOffice')) $('smPostOffice').dataset.autoFilled = '';
    if ($('smPostOfficeOptions')) $('smPostOfficeOptions').innerHTML = '';
    ['smMobile','smMobile2','smWa'].forEach((id) => { if ($(id)) $(id).value = '+91 '; });
    if ($('smCountry')) $('smCountry').value = 'India';
    $('smPriv').checked = false; $('smWaSame').checked = false; $('smWa').removeAttribute('readonly');
    if (!p) { refreshAutoBranchName(); return; }
    set('smBlood', p.bloodGroup); set('smBranch', p.branch); set('smEng', p.engagementDate);
    refreshAutoBranchName();
    applyStructuredToForm(p, true);
    try {
      const m = await api('GET', '/members/' + encodeURIComponent(p.id));
      if (m.member) set('smGen', m.member.generation);
      const c = (await api('GET', '/contacts/' + encodeURIComponent(p.id))).contact;
      if (c && !c.hidden) {
        set('smMobile', c.mobile); set('smMobile2', c.mobile2); set('smWa', c.whatsapp); set('smEmail', c.email); set('smFb', c.facebook); set('smIg', c.instagram);
        $('smPriv').checked = !!c.private;
        applyStructuredToForm(c, true);
        if (c.mobile && c.whatsapp && c.mobile === c.whatsapp) { $('smWaSame').checked = true; $('smWa').setAttribute('readonly', ''); }
      }
    } catch (e) { console.warn('Contact details not loaded:', e.message); }
  }

  function hookMemberForm() {
    const origOpen = window.openModal;
    window.openModal = function (p) { const r = origOpen.apply(this, arguments); fillFormExtras(p || null); return r; };
    ['father','mother'].forEach(id => {
      const field = $(id);
      if (field && !field.dataset.branchAutoBound) {
        field.dataset.branchAutoBound = '1';
        field.addEventListener('change', refreshAutoBranchName);
      }
    });
    $('memberForm').addEventListener('submit', async () => {
      if (!$('memberId').value) $('memberId').value = crypto.randomUUID();
      const id = $('memberId').value;
      const extras = { bloodGroup: $('smBlood').value, branch: $('smBranch').value.trim(), engagementDate: $('smEng').value.trim() };
      const parts = readFormAddressParts();
      const composed = window.FTAddresses ? window.FTAddresses.composeFullAddress(parts) : '';
      const addrText = ($('smAddr') && $('smAddr').value.trim()) || composed;
      const addrFields = Object.assign({}, parts, { address: addrText });
      const phoneValue = (id) => {
        const value = $(id).value.trim();
        return /^\+\d{1,4}\s*$/.test(value) ? '' : value;
      };
      const contact = Object.assign({
        mobile: phoneValue('smMobile'),
        mobile2: phoneValue('smMobile2'),
        whatsapp: phoneValue('smWa'),
        email: $('smEmail').value.trim(),
        facebook: $('smFb').value.trim(),
        instagram: $('smIg').value.trim(),
        private: $('smPriv').checked
      }, addrFields);

      const hasContact = Object.values(contact).some((v) => v === true || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.length > 0));

      const saveServerContact = async () => {
        try {
          await api('PUT', '/contacts/' + encodeURIComponent(id), contact);
        } catch (err) {
          if (/member not found yet/i.test(String(err.message || ''))) {
            await new Promise((r) => setTimeout(r, 850));
            await api('PUT', '/contacts/' + encodeURIComponent(id), contact);
          } else {
            throw err;
          }
        }
      };

      setTimeout(async () => {
        try {
          const person = people.find((x) => x.id === id);
          if (person) {
            Object.assign(person, extras, addrFields);
            localStorage.setItem('ourFamilyMembers', JSON.stringify(people));
          }
          if (hasContact || (await api('GET', '/contacts/' + encodeURIComponent(id)).then((r) => !!(r.contact && (r.contact.mobile || r.contact.address || r.contact.city))).catch(() => false))) {
            await saveServerContact();
          }
        } catch (e) { toast('Member saved, but contact details were not: ' + e.message, true); }
      }, 900);
    }, true);
  }

  function hookProfile() {
    const orig = window.showMemberProfile;
    window.showMemberProfile = function (id) {
      const r = orig.apply(this, arguments);
      const host = $('profileContent'); if (!host) return r;
      const p = people.find((x) => x.id === id);
      api('GET', '/contacts/' + encodeURIComponent(id)).catch(() => ({ contact: null })).then((j) => {
        const c = (j && j.contact) || null;
        const box = document.createElement('div'); box.className = 'sm-contact';
        const extra = p ? [p.bloodGroup ? '🩸 ' + esc(p.bloodGroup) : '', p.engagementDate ? '💞 Engaged ' + esc(p.engagementDate) : '', p.branch ? '🌿 ' + esc(p.branch) : ''].filter(Boolean).join(' · ') : '';
        let h = extra ? `<p>${extra}</p>` : '';
        if (c && c.hidden) {
          h += '<p class="muted">🔒 Contact details are private.</p>';
        } else {
          const src = c || p || {};
          const addrText = window.FTAddresses ? window.FTAddresses.getMemberAddressText(p, c) : (src.address || '');
          const igSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><circle cx="12" cy="12" r="4.5"/><circle cx="17.6" cy="6.4" r="1" fill="currentColor" stroke="none"/></svg>';
          const btns = [
            c && c.telLink ? `<a class="sm-btn call" href="${esc(c.telLink)}">📞 Call</a>` : '',
            c && c.telLink2 ? `<a class="sm-btn call" href="${esc(c.telLink2)}">📞 Call 2</a>` : '',
            c && c.whatsappLink ? `<a class="sm-btn wa" href="${esc(c.whatsappLink)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : '',
            c && c.instagram ? `<a class="sm-btn ig" href="${esc(c.instagram)}" target="_blank" rel="noopener">${igSvg} Instagram</a>` : '',
            c && c.facebook ? `<a class="sm-btn fb" href="${esc(c.facebook)}" target="_blank" rel="noopener"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 22 12z"/></svg> Facebook</a>` : '',
            c && c.email ? `<a class="sm-btn" href="mailto:${esc(c.email)}">✉️ Email</a>` : '',
          ].join('');
          if (btns.trim()) h += `<div class="sm-btns">${btns}</div>`;
          if (c && c.mobile) h += `<p>📱 ${esc(c.mobile)}</p>`;
          if (c && c.mobile2) h += `<p>📱 ${esc(c.mobile2)}</p>`;
          if (c && c.whatsapp) h += `<p>💬 ${esc(c.whatsapp)}</p>`;
          if (addrText) h += `<p>🏠 ${esc(addrText)}</p>`;
          const locParts = [src.houseName || (p && p.houseName), src.landmark || (p && p.landmark), src.district || (p && p.district), src.state || (p && p.state), src.pincode || (p && p.pincode)].filter(Boolean);
          if (locParts.length) h += `<p><small class="muted">${esc(locParts.join(' · '))}</small></p>`;
        }
        box.innerHTML = h;
        if (h) host.appendChild(box);
      }).catch((e) => console.warn('Profile contact block not loaded:', e.message));
      return r;
    };
  }

  // ---------- tree search/filter ----------
  function treeSearch() {
    const host = $('treeView'); if (!host || $('smTreeBar')) return;
    const bar = document.createElement('div'); bar.id = 'smTreeBar'; bar.className = 'sm-treebar';
    bar.innerHTML = `<button type="button" id="smTtgl" title="Find a member">👥</button><div id="smTpanel" hidden><input type="search" id="smTq" placeholder="Search name, nickname, mobile or branch..."><select id="smTb"></select><select id="smTg"></select><button class="secondary" id="smTclr">Clear</button><button class="secondary" id="smTpick">Visible members…</button><div id="smTres" class="sm-res"></div></div>`;
    host.insertBefore(bar, $('treeViewport'));
    const pinBar = () => { const vp = $('treeViewport'); if (!vp) return; const hb = host.getBoundingClientRect(), vb = vp.getBoundingClientRect(); bar.style.top = (vb.top - hb.top + 8) + 'px'; };
    requestAnimationFrame(pinBar); setTimeout(pinBar, 800); addEventListener('resize', pinBar);
    const fill = () => { $('smTb').innerHTML = branchOpts('All branches'); $('smTg').innerHTML = genOpts('All generations'); };
    loadMeta().then(fill);
    const clear = () => document.querySelectorAll('.person.sm-hl').forEach((e) => e.classList.remove('sm-hl'));
    let t;
    const run = async () => {
      clear(); const q = $('smTq').value.trim(), b = $('smTb').value, g = $('smTg').value;
      const p = new URLSearchParams(); if (q) p.set('q', q); if (b) p.set('branch', b); if (g) p.set('generation', g);
      try {
        const r = (await api('GET', '/members?' + p)).members;
        $('smTres').innerHTML = r.length ? r.slice(0, 40).map((m) => `<button class="sm-pill" data-id="${esc(m.id)}">${esc(m.name)}<small>${esc(m.branch_label || '')} · G${m.generation}</small></button>`).join('') : '<span class="muted">No match</span>';
        r.forEach((m) => { const el = document.querySelector(`.person[data-person="${CSS.escape(m.id)}"]`); if (el) el.classList.add('sm-hl'); });
        const first = r[0] && document.querySelector(`.person[data-person="${CSS.escape(r[0].id)}"]`); if (first) first.scrollIntoView({ block: 'center', inline: 'center', behavior: lowEnd ? 'auto' : 'smooth' });
      } catch (e) { fail(e); }
    };
    $('smTtgl').onclick = () => { const pn = $('smTpanel'); pn.hidden = !pn.hidden; if (!pn.hidden) { $('smTq').focus(); run(); } };
    $('smTpick').onclick = () => { const b = $('xbPick'); if (b) b.click(); };
    $('smTq').oninput = () => { clearTimeout(t); t = setTimeout(run, 350); };
    $('smTb').onchange = run; $('smTg').onchange = run;
    $('smTclr').onclick = () => { $('smTq').value = ''; $('smTb').value = ''; $('smTg').value = ''; run(); };
    $('smTres').onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) { const el = document.querySelector(`.person[data-person="${CSS.escape(b.dataset.id)}"]`); if (el) el.scrollIntoView({ block: 'center', inline: 'center' }); window.showMemberProfile(b.dataset.id); } };
  }

  // ---------- album / stories / events filter bars ----------
  const EMPTY = { storiesView: '<b>No stories yet</b><span>Tap "Add Story" to write the first family memory.</span>', eventsView: '<b>No events yet</b><span>Tap "Add Event" to add one.</span>', timelineView: '<b>No timeline entries yet</b><span>Tap "Add Timeline Event" to add one.</span>' };
  function listFilter(viewId, listSel) {
    const view = $(viewId); if (!view || view.querySelector('.sm-lf')) return;
    const bar = document.createElement('div'); bar.className = 'sm-lf';
    bar.innerHTML = `<div class="sm-sw"><input type="search" placeholder="Search a member or word..." class="lq" autocomplete="off"><div class="sm-sug" hidden></div></div><button type="button" class="secondary lclr" style="display:none">Reset</button>`;
    const nat = view.querySelector('input[type=search]'); if (nat && nat.closest('.field')) nat.closest('.field').style.display = 'none';
    const note = document.createElement('div'); note.className = 'sm-empty'; note.hidden = true;
    const anchor = view.querySelector(listSel); if (!anchor) return;
    anchor.parentNode.insertBefore(bar, anchor); anchor.parentNode.insertBefore(note, anchor.nextSibling);
    const lq = bar.querySelector('.lq'), sug = bar.querySelector('.sm-sug'); let all = null, t;
    const apply = () => {
      const q = lq.value.trim().toLowerCase();
      anchor.querySelectorAll(':scope > .empty').forEach((e) => { e.style.display = 'none'; });
      const kids = [...anchor.querySelectorAll(':scope > *:not(.empty)')];
      kids.forEach((c) => { c.style.display = !q || c.textContent.toLowerCase().includes(q) ? '' : 'none'; });
      const shown = kids.filter((c) => c.style.display !== 'none').length;
      note.hidden = shown > 0;
      if (!note.hidden) note.innerHTML = q && kids.length ? '<b>Nothing for "' + esc(lq.value.trim()) + '"</b><span>No entries match this search. Tap Reset to see everything.</span>' : (EMPTY[viewId] || '<b>Nothing here yet</b><span>Entries will appear here once they are added.</span>');
      bar.querySelector('.lclr').style.display = q ? '' : 'none';
    };
    const suggest = async () => {
      const q = lq.value.trim().toLowerCase();
      if (!q) { sug.hidden = true; return; }
      if (!all) { try { all = (await api('GET', '/members')).members; } catch (e) { all = []; } }
      const hit = all.filter((m) => m.name.toLowerCase().includes(q)).slice(0, 6);
      sug.innerHTML = hit.map((m) => `<button type="button" data-n="${esc(m.name)}"><b>${esc(m.name)}</b><small>${esc(m.branch_label || '')}${m.generation ? ' · Generation ' + m.generation : ''}</small></button>`).join('');
      sug.hidden = !hit.length;
    };
    lq.oninput = () => { suggest(); clearTimeout(t); t = setTimeout(apply, 200); };
    sug.onclick = (e) => { const b = e.target.closest('[data-n]'); if (!b) return; lq.value = b.dataset.n; sug.hidden = true; apply(); };
    document.addEventListener('click', (e) => { if (!bar.contains(e.target)) sug.hidden = true; });
    bar.querySelector('.lclr').onclick = () => { lq.value = ''; sug.hidden = true; apply(); };
    new MutationObserver(apply).observe(anchor, { childList: true }); apply();
  }

  // ---------- celebration overlay ----------
  const GREET = { birthday: ['🎂', 'Happy Birthday!', 'Wishing you a day full of joy, love and cake. Stay blessed!'], wedding: ['💍', 'Happy Wedding Anniversary!', 'Wishing you both many more years of love and togetherness.'], engagement: ['💞', 'Happy Engagement Anniversary!', 'Wishing you both love and happiness always.'], other: ['🎉', 'Celebration Day!', 'Wishing the whole family a joyful day.'] };
  function celebrate(items) {
    if (!items || !items.length || $('smCelebrate')) return;
    const o = document.createElement('div'); o.id = 'smCelebrate'; o.className = 'sm-cel';
    const conf = lowEnd ? 14 : 36;
    let c = ''; for (let i = 0; i < conf; i++) c += `<i style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * 3).toFixed(2)}s;animation-duration:${(3 + Math.random() * 3).toFixed(2)}s;background:hsl(${Math.floor(Math.random() * 360)},85%,60%)"></i>`;
    o.innerHTML = `<div class="sm-conf">${c}</div><div class="sm-celbox"><button class="secondary sm-x" type="button">✕</button>` + items.map((x) => {
      if (x.category === 'celebration') {
        return `<div class="sm-celitem"><div class="big">${esc(x.emoji || '🎉')}</div><h2>${esc(x.title || 'Happy Celebration!')}</h2>${x.mlTitle ? `<h3>${esc(x.mlTitle)}</h3>` : ''}<p>${esc(x.greeting || 'Wishing the whole family happiness and blessings!')}</p></div>`;
      }
      const g = GREET[x.category] || GREET.other;
      const pp_ = (typeof people !== 'undefined' && Array.isArray(people)) ? people : [];
      const me_ = pp_.find((q) => String(q.id) === String(x.memberId));
      const sp_ = me_ && /wedding|engagement/.test(x.category) && me_.spouse ? pp_.find((q) => String(q.id) === String(me_.spouse)) : null;
      const kind_ = /wedding|engagement/.test(x.category) ? 'wedding' : x.category === 'death' ? 'death' : 'birthday';
      const faces_ = me_ && typeof eventFaces === 'function' ? eventFaces({ kind: kind_, emoji: g[0], folks: [me_, sp_].filter(Boolean) }) : '';
      return `<div class="sm-celitem"><div class="big">${faces_ || g[0]}</div><h2>${g[1]}</h2><h3>${esc(x.title.replace(/'s (birthday|wedding anniversary|engagement anniversary)$/i, '').replace(/ (birthday|wedding anniversary|engagement anniversary)$/i, ''))}</h3><p>${g[2]}</p></div>`;
    }).join('') + '</div>';
    document.body.appendChild(o);
    const close = () => o.remove(); o.querySelector('.sm-x').onclick = close; o.addEventListener('click', (e) => { if (e.target === o) close(); });
    setTimeout(close, 20000);
  }
  async function checkCelebrations() {
    try {
      let d = { today: new Date().toISOString().slice(0, 10), todayCelebrations: [] };
      try { d = await api('GET', '/dashboard'); } catch (e) { }
      d = mergeTodayCelebrations(d);
      const key = 'ftCel_' + d.today + '_' + (window.FT_ROLE || '');
      if (d.todayCelebrations.length && sessionStorage.getItem(key) !== '1') { sessionStorage.setItem(key, '1'); celebrate(d.todayCelebrations); }
    } catch (e) { }
  }

  // family role: no delete buttons (the server enforces this too)
  function hideDeletes() {
    if (window.FT_ROLE === 'admin') return;
    const st = document.createElement('style');
    st.textContent = '[data-timeline-delete],[data-delete],[data-album-delete],[data-story-delete],[data-event-delete],[data-delete-person],[data-remove]{display:none!important}';
    document.head.appendChild(st);
    const scan = (root) => root.querySelectorAll('button,a.btn').forEach((b) => { const t = (b.textContent || '').trim(); if (/^(🗑️?\s*)?(delete|remove|trash)\b/i.test(t) || /delete|trash/i.test(b.id || '') || /delete|trash/i.test(Object.keys(b.dataset).join(' '))) { if (!b.closest('.sm-view,.sm-modal,#smTreeBar,#smExtra')) b.style.display = 'none'; } });
    scan(document.body);
    let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => scan(document.body), 150); }).observe(document.body, { childList: true, subtree: true });
  }

  // ---------- living tree motion ----------
  function motion() {
    if (!$('lvLeaves')) {
      const L = document.createElement('div'); L.id = 'lvLeaves';
      const cols = ['#5aa469', '#7fb77e', '#d9a441', '#c9776b', '#8cc084'];
      for (let i = 0; i < 12; i++) { const e = document.createElement('i'); e.style.left = (Math.random() * 100) + '%'; e.style.background = cols[i % cols.length]; e.style.animationDuration = (14 + Math.random() * 14).toFixed(1) + 's'; e.style.animationDelay = '-' + (Math.random() * 20).toFixed(1) + 's'; e.style.transform = 'scale(' + (0.7 + Math.random() * 0.8).toFixed(2) + ')'; L.appendChild(e); }
      document.body.appendChild(L);
    }
    const treeEl = $('tree'); if (!treeEl) return;
    const decorate = (svg) => {
      if (svg.dataset.lv) return; svg.dataset.lv = '1';
      const paths = [...svg.querySelectorAll('path')];
      paths.forEach((p, i) => {
        p.setAttribute('pathLength', '1'); if (!window.__lvDrawn) p.classList.add('lv-draw'); p.style.animationDelay = (0.5 + Math.min(i, 40) * 0.03).toFixed(2) + 's';
        if (!lowEnd && i < 60) { const q = p.cloneNode(false); q.classList.remove('lv-draw'); q.classList.add('lv-pulse'); q.style.animationDelay = (1.8 + (i % 7) * 0.45).toFixed(2) + 's'; q.removeAttribute('stroke-width'); svg.appendChild(q); }
      });
    };
    new MutationObserver((muts) => { for (const m of muts) m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.classList && n.classList.contains('tree-links')) { decorate(n); setTimeout(() => { window.__lvDrawn = true; }, 3000); } }); }).observe(treeEl, { childList: true, subtree: true });
    treeEl.querySelectorAll('svg.tree-links').forEach(decorate);
  }

  // ---------- family line (ancestors + descendants + spouse) ----------
  function familyLine(id) {
    const by = new Map(people.map((p) => [p.id, p])); const set = new Set([id]);
    const up = (x, d) => { const p = by.get(x); if (!p || d > 30) return; [p.father, p.mother].forEach((q) => { if (q && by.has(q) && !set.has(q)) { set.add(q); up(q, d + 1); } }); };
    const down = (x, d) => { if (d > 30) return; people.forEach((p) => { if ((p.father === x || p.mother === x) && !set.has(p.id)) { set.add(p.id); down(p.id, d + 1); } }); };
    up(id, 0); down(id, 0);
    [...set].forEach((x) => { const sp = by.get(x) && by.get(x).spouse; if (sp && by.has(sp)) set.add(sp); });
    return set;
  }
  function clearLine() { document.querySelectorAll('.person.sm-line,.person.sm-dim').forEach((e) => e.classList.remove('sm-line', 'sm-dim')); const c = $('smLineClr'); if (c) c.hidden = true; }
  function clearTreeFocus() {
    const tree = $('tree'); if (!tree) return;
    tree.classList.remove('sm-single-focus');
    tree.querySelectorAll('.person.sm-focus-person,.person.sm-branch-dim').forEach(e => e.classList.remove('sm-focus-person','sm-branch-dim'));
    tree.querySelectorAll('svg.tree-links').forEach(e => e.classList.remove('sm-links-hidden'));
    const b = $('smFocusClr'); if (b) b.hidden = true;
    clearLine();
  }
  function prepareTreeFocus() {
    const tb = document.querySelector('.navbtn[data-page="tree"]'); if (tb) tb.click();
    let actions = document.querySelector('#treeView > .toolbar .actions');
    if (actions && !$('smFocusClr')) {
      const b = document.createElement('button'); b.id = 'smFocusClr'; b.type = 'button'; b.className = 'secondary'; b.textContent = '🌳 Show Full Tree'; b.hidden = true;
      b.onclick = () => { clearTreeFocus(); const f = $('fullFamilyBtn'); if (f) f.click(); };
      actions.insertBefore(b, actions.firstChild);
    }
  }
  function showOnlyPerson(id) {
    prepareTreeFocus();
    setTimeout(() => {
      clearTreeFocus();
      const tree = $('tree'); if (!tree) return;
      const target = tree.querySelector('.person[data-person="' + CSS.escape(id) + '"]');
      if (!target) { toast('ഈ അംഗത്തെ Family Tree-യിൽ കണ്ടെത്താനായില്ല', true); return; }
      tree.classList.add('sm-single-focus'); target.classList.add('sm-focus-person');
      tree.querySelectorAll('svg.tree-links').forEach(e => e.classList.add('sm-links-hidden'));
      target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
      const b = $('smFocusClr'); if (b) b.hidden = false;
      toast('തിരഞ്ഞെടുത്ത അംഗത്തിന്റെ profile മാത്രം കാണിക്കുന്നു');
    }, 400);
  }
  function showBranchOnly(id) {
    prepareTreeFocus();
    setTimeout(() => {
      clearTreeFocus();
      const tree = $('tree'); if (!tree) return;
      const by = new Map(people.map(p => [p.id, p]));
      const person = by.get(id);
      const set = new Set([id]);
      if (person) {
        // Show only this person's direct family: parents, children and siblings.
        [person.father, person.mother, person.spouse, ...(Array.isArray(person.siblings) ? person.siblings : [])].forEach(relativeId => {
          if (relativeId && by.has(relativeId)) set.add(relativeId);
        });
        people.forEach(p => {
          if (p.father === id || p.mother === id) set.add(p.id);
          if ((person.father && p.father === person.father) ||
              (person.mother && p.mother === person.mother)) set.add(p.id);
          if (p.spouse === id || (Array.isArray(p.siblings) && p.siblings.includes(id))) set.add(p.id);
        });
      }
      tree.querySelectorAll('.person[data-person]').forEach(e => { if (!set.has(e.dataset.person)) e.classList.add('sm-branch-dim'); });
      const target = tree.querySelector('.person[data-person="' + CSS.escape(id) + '"]');
      if (target) target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
      const b = $('smFocusClr'); if (b) b.hidden = false;
      toast('തിരഞ്ഞെടുത്ത കുടുംബശാഖ മാത്രം കാണിക്കുന്നു');
    }, 400);
  }
  function showLine(id) {
    const tb = document.querySelector('.navbtn[data-page="tree"]'); if (tb) tb.click();
    setTimeout(() => {
      const set = familyLine(id); clearLine();
      document.querySelectorAll('.person[data-person]').forEach((e) => e.classList.add(set.has(e.dataset.person) ? 'sm-line' : 'sm-dim'));
      const me = document.querySelector(`.person[data-person="${CSS.escape(id)}"]`); if (me) me.scrollIntoView({ block: 'center', inline: 'center', behavior: lowEnd ? 'auto' : 'smooth' });
      const c = $('smLineClr'); if (c) c.hidden = false;
      toast('Showing ancestors and descendants of ' + ((people.find((p) => p.id === id) || {}).name || 'member'));
    }, 350);
  }

  // ---------- global search ----------
  function openSearch() {
    const m = modal(`<h2>Search everything</h2><input id="gsq" type="search" placeholder="Member, nickname, city, branch, story, event, photo, function..." autocomplete="off" style="width:100%;padding:12px;border:1px solid #cbd5c3;border-radius:12px;font-size:16px"><div id="gsr" class="sm-gsr"><p class="muted">Start typing. Results open directly.</p></div>`, true);
    const inp = m.querySelector('#gsq'); inp.focus(); let fns = null, t;
    api('GET', '/functions').then((r) => { fns = r.functions; }).catch((e) => console.warn('functions not searchable:', e.message));
    const run = async () => {
      const q = inp.value.trim().toLowerCase(); const out = m.querySelector('#gsr');
      if (q.length < 1) { out.innerHTML = '<p class="muted">Start typing. Results open directly.</p>'; return; }
      const has = (...v) => v.some((x) => String(x || '').toLowerCase().includes(q));
      const res = [];
      people.filter((p) => has(p.name, p.nickname, p.city, p.district, p.address, p.houseName)).slice(0, 8).forEach((p) => res.push({ g: 'Members', t: p.name + (p.nickname ? ' (' + p.nickname + ')' : '') + (p.city ? ' · ' + p.city : ''), s: 'Open profile', go: () => window.showMemberProfile(p.id), id: p.id }));
      meta.branches.filter((b) => has(b.label)).slice(0, 5).forEach((b) => res.push({ g: 'Branches', t: b.label, s: b.members + ' members, show on tree', go: () => { const tb = document.querySelector('.navbtn[data-page="tree"]'); tb.click(); setTimeout(() => { const i = $('smTq'); if (i) { i.value = b.label; i.dispatchEvent(new Event('input')); } }, 300); } }));
      familyStories.filter((x) => has(x.title, x.text, x.category)).slice(0, 5).forEach((x) => res.push({ g: 'Stories', t: x.title || 'Story', s: 'Open stories', go: () => { document.querySelector('.navbtn[data-page="stories"]').click(); setTimeout(() => { const i = $('storySearch'); if (i) { i.value = x.title || ''; i.dispatchEvent(new Event('input')); } }, 250); } }));
      familyAlbum.filter((x) => has(x.title, x.category, x.caption)).slice(0, 5).forEach((x) => res.push({ g: 'Album', t: x.title || 'Photo', s: x.category || 'Album', go: () => document.querySelector('.navbtn[data-page="album"]').click() }));
      customEvents.filter((x) => has(x.name, x.category, x.place)).slice(0, 5).forEach((x) => res.push({ g: 'Events', t: x.name, s: x.date, go: () => { document.querySelector('.navbtn[data-page="events"]').click(); setTimeout(() => { const i = $('eventSearch'); if (i) { i.value = x.name; i.dispatchEvent(new Event('input')); } }, 250); } }));
      (typeof familyTimeline !== 'undefined' ? familyTimeline : []).filter((x) => has(x.title, x.name, x.text, x.description)).slice(0, 5).forEach((x) => res.push({ g: 'Timeline', t: x.title || x.name || 'Timeline item', s: x.date || '', go: () => document.querySelector('.navbtn[data-page="timeline"]').click() }));
      (fns || []).filter((x) => has(x.title, x.venue, x.category)).slice(0, 5).forEach((x) => res.push({ g: 'Functions', t: x.title, s: dstr(x.date), go: () => { fq.q = x.title; views.functions.b.click(); } }));
      out.innerHTML = res.length ? res.map((r, i) => `<button class="sm-gs" data-i="${i}"><small>${r.g}</small><b>${esc(r.t)}</b><span>${esc(r.s)}</span></button>`).join('') : '<p class="muted">Nothing found. Try another spelling.</p>';
      out.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { m.remove(); res[+b.dataset.i].go(); }));
    };
    inp.oninput = () => { clearTimeout(t); t = setTimeout(run, 120); };
    loadMeta();
  }
  function searchButton() {
    const b = document.createElement('button'); b.id = 'smGs'; b.type = 'button'; b.title = 'Search everything'; b.setAttribute('aria-label', 'Search everything'); b.textContent = '🔍';
    b.onclick = openSearch; document.body.appendChild(b);
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); } });
  }

  // ---------- small polish ----------
  function countUp(el) {
    const end = parseInt(el.textContent, 10); if (!isFinite(end) || end < 2 || lowEnd) return; const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 700); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  function skeleton(sec) { sec.innerHTML = '<div class="sm-skel"><i></i><i></i><i></i></div>'; }
  function successBurst(text) {
    const d = document.createElement('div'); d.className = 'sm-success'; d.innerHTML = `<div class="ck">✓</div><div>${esc(text)}</div>`; document.body.appendChild(d); setTimeout(() => d.remove(), 1800);
  }
  function hideSplash() { const s = $('lvSplash'); if (s) { s.classList.add('out'); setTimeout(() => s.remove(), 800); } }
  function extras() {
    searchButton(); hideSplash();
    const bar = $('smTreeBar'); if (bar && !$('smLineClr')) { const c = document.createElement('button'); c.id = 'smLineClr'; c.className = 'secondary'; c.hidden = true; c.textContent = 'Clear highlight'; c.onclick = clearLine; bar.insertBefore(c, $('smTres')); }
    const pm = $('memberModal') || document.querySelector('#memberForm').closest('.modal');
    if (pm) { let wasOpen = false; new MutationObserver(() => { const open = pm.classList.contains('show'); if (wasOpen && !open && window.__smSaved) { window.__smSaved = false; successBurst('Member saved'); } wasOpen = open; }).observe(pm, { attributes: true, attributeFilter: ['class'] }); $('memberForm').addEventListener('submit', () => { window.__smSaved = true; setTimeout(() => { window.__smSaved = false; }, 4000); }); }
    const orig = window.showMemberProfile;
    window.showMemberProfile = function (id) { const r = orig.apply(this, arguments); const host = $('profileContent'); if (host && !host.querySelector('.sm-linebtn')) { const b = document.createElement('button'); b.className = 'sm-linebtn secondary'; b.type = 'button'; b.textContent = '🌿 Show ancestors and descendants'; b.onclick = () => { const x = $('closeProfile'); if (x) x.click(); showLine(id); }; host.appendChild(b); } return r; };
  }

  // ---------- tidy floating buttons into one menu ----------
  function tidyFloaters() {
    const want = /^(storage|backup|passwords|log out)/i;
    const grab = () => [...document.body.children].filter((e) => e.style && e.style.position === 'fixed' && want.test((e.textContent || '').trim()) && !e.dataset.smMoved);
    const panel = document.createElement('div'); panel.id = 'smMorePanel'; panel.hidden = true; document.body.appendChild(panel);
    const btn = document.createElement('button'); btn.id = 'smMore'; btn.type = 'button'; btn.setAttribute('aria-label', 'More options'); btn.textContent = '⋯'; document.body.appendChild(btn);
    btn.onclick = () => { panel.hidden = !panel.hidden; };
    document.addEventListener('click', (e) => { if (!panel.hidden && !e.target.closest('#smMorePanel,#smMore')) panel.hidden = true; });
    const move = () => grab().forEach((e) => { e.dataset.smMoved = '1'; e.removeAttribute('style'); e.classList.add('sm-mi'); if (/log out/i.test(e.textContent)) e.classList.add('sm-out'); panel.appendChild(e); });
    move(); setTimeout(move, 1500); setTimeout(move, 4000);
  }

  // ---------- boot ----------
  function init() {
    if (typeof people === 'undefined' || !$('memberForm') || !nav) return setTimeout(init, 200);
    installHomeSearchCss();
    wireFrontSearch();
    addView('alerts', '🔔', 'Alerts', renderAlerts);
    addView('functions', '🏛️', 'Functions', renderFunctions);
    addView('reminders', '⏰', 'Reminders', renderReminders);
    addView('home', '🏠', 'Home', renderHome);
    motion(); tidyFloaters(); extras(); hideDeletes(); injectFormFields(); hookMemberForm(); hookProfile(); treeSearch(); 
    ['storiesView', 'eventsView', 'timelineView'].forEach((id) => { const sel = id === 'storiesView' ? '#storyList' : id === 'timelineView' ? '#timelineList' : '#upcomingEventList'; if (document.querySelector(sel)) listFilter(id, sel); });
    pollBadge(); setInterval(() => { if (!document.hidden) pollBadge(); }, 60000);
    const tb = document.querySelector('.navbtn[data-page="tree"]'); if (tb) { tb.click(); tb.addEventListener('click', () => setTimeout(renderTreeBanner, 400)); }
    checkCelebrations(); renderTreeBanner();
  }
  init();
})();

/* ---- premium bottom bar: 5 roomy tabs + More sheet, SVG icons ---- */
(function () {
  const IC = {
    tree: '<path d="M12 21v-7"/><path d="M12 14c-4 0-6-2.5-6-5.5C6 5.5 8.5 3 12 3s6 2.5 6 5.5c0 3-2 5.5-6 5.5z"/><path d="M12 17c-2.5 0-4-1-5-2.5M12 17c2.5 0 4-1 5-2.5"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>',
    map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><path d="M9 3v15M15 6v15"/>',
    functions: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20h18"/>',
    alerts: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
    reminders: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2"/><path d="M5 4L3 6M19 4l2 2"/>',
    members: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.9-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="16.5" cy="9.5" r="2.6"/><path d="M14.8 14.6c2.6.2 4.4 1.6 4.9 4.4"/>',
    album: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10.5" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    stories: '<path d="M4 5.5C7 4 9.5 4.3 12 6c2.5-1.7 5-2 8-.5V19c-3-1.5-5.5-1.2-8 .5-2.5-1.7-5-2-8-.5z"/><path d="M12 6v13.5"/>',
    timeline: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    events: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M9 14.5h.01M12 14.5h.01M15 14.5h.01"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    more: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || IC.more}</svg>`;
  const PRIMARY = ['tree', 'members', 'home', 'functions', 'alerts'];
  const key = (b) => b.dataset.smart || b.dataset.page || '';
  let tries = 0;
  const t = setInterval(() => {
    const nav = document.querySelector('nav[aria-label="Main navigation"]');
    if (!nav || !nav.querySelector('[data-smart="home"]')) { if (++tries > 60) clearInterval(t); return; }
    clearInterval(t);
    nav.classList.add('nv');
    const btns = () => [...nav.querySelectorAll('.navbtn:not(.nv-more)')];
    btns().forEach((b) => {
      const k = key(b); if (b.id === 'backNavBtn') { b.classList.add('nv-hide'); return; }
      const bold = b.querySelector('b'); if (bold) bold.innerHTML = `<span class="nv-ic">${svg(k)}</span>`;
      if (k === 'tree') { const sp = b.querySelector('span:not(.nv-ic)'); if (sp) sp.textContent = 'Tree'; }
      if (!PRIMARY.includes(k)) b.classList.add('nv-hide');
    });
    PRIMARY.slice().reverse().forEach((k) => { const b = btns().find((x) => key(x) === k); if (b) nav.insertBefore(b, nav.firstChild); });
    const more = document.createElement('button'); more.type = 'button'; more.className = 'navbtn nv-more'; more.title = 'More';
    more.innerHTML = `<b><span class="nv-ic">${svg('more')}</span></b><span>More</span>`; nav.appendChild(more);
    const sheet = document.createElement('div'); sheet.id = 'nvSheet'; sheet.hidden = true;
    sheet.innerHTML = '<div class="nv-grid"></div>'; document.body.appendChild(sheet);
    const fill = () => {
      const g = sheet.querySelector('.nv-grid'); g.innerHTML = '';
      btns().filter((b) => b.classList.contains('nv-hide') && b.id !== 'backNavBtn').forEach((b) => {
        const lab = (b.querySelector('span:not(.nv-ic)') || {}).textContent || b.title;
        const x = document.createElement('button'); x.type = 'button'; x.className = 'nv-item' + (b.classList.contains('active') ? ' on' : '');
        x.innerHTML = `<span class="nv-ic">${svg(key(b))}</span><span>${lab}</span>`;
        x.onclick = () => { sheet.hidden = true; b.click(); };
        g.appendChild(x);
      });
    };
    const sync = () => { const hid = btns().some((b) => b.classList.contains('nv-hide') && b.classList.contains('active')); more.classList.toggle('active', hid); };
    more.onclick = () => { fill(); sheet.hidden = !sheet.hidden; };
    nav.addEventListener('click', (e) => { if (e.target.closest('.navbtn') && !e.target.closest('.nv-more')) sheet.hidden = true; });
    sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });
    document.addEventListener('click', () => { setTimeout(() => {
      if (!document.querySelector('nav[aria-label="Main navigation"]')) return;
      const anySmart = [...document.querySelectorAll('.sm-view')].some((v) => v.offsetHeight > 0);
      const anyMain = [...document.querySelectorAll('main > section')].some((x) => x.offsetHeight > 0);
      if (!anySmart && !anyMain) { const tb = document.querySelector('.navbtn[data-page="tree"]'); if (tb) tb.click(); }
    }, 150); }, true);
    new MutationObserver(sync).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] }); sync();
  }, 300);
})();

/* luxe: drop leading emoji from page headings so every title is clean type */
(function () {
  const re = /^[\p{Extended_Pictographic}\uFE0F\u200d\s]+/u;
  const clean = () => document.querySelectorAll('main h2, main h3, .sm-dlg h2').forEach((h) => { const t = h.firstChild; if (t && t.nodeType === 3 && re.test(t.nodeValue)) t.nodeValue = t.nodeValue.replace(re, ''); });
  new MutationObserver(clean).observe(document.body, { childList: true, subtree: true }); clean();
})();

// ---- unified date fields: type DD-MM-YYYY or pick from the calendar; every script still reads/writes ISO ----
(function () {
  const pad = (n) => String(n).padStart(2, '0');
  const toDMY = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
  const toISO = (t) => { const m = /^\s*(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})\s*$/.exec(String(t || '')); if (!m) return ''; const d = +m[1], mo = +m[2], y = +m[3]; const dt = new Date(y, mo - 1, d); if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return ''; return `${y}-${pad(mo)}-${pad(d)}`; };
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function convert(el) {
    if (el.dataset.dmy || el.dataset.unifiedDate || el.dataset.calOnly || el.type !== 'date') return;
    el.dataset.dmy = '1';
    const initial = el.value;
    el.type = 'text'; el.inputMode = 'numeric'; el.placeholder = 'DD-MM-YYYY'; el.autocomplete = 'off'; el.maxLength = 10;
    el.style.paddingRight = '46px'; el.style.boxSizing = 'border-box'; el.style.width = '100%';
    desc.set.call(el, toDMY(initial));
    Object.defineProperty(el, 'value', { configurable: true, get() { const t = desc.get.call(this); return toISO(t) || ''; }, set(v) { desc.set.call(this, /^\d{4}-/.test(String(v || '')) ? toDMY(v) : String(v || '')); cal.value = /^\d{4}-/.test(String(v || '')) ? v : ''; } });
    const wrap = document.createElement('span'); wrap.className = 'dmy-wrap';
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
    const cal = document.createElement('input'); cal.type = 'date'; cal.dataset.calOnly = '1'; cal.tabIndex = -1; cal.setAttribute('aria-label', 'Pick date from calendar'); cal.className = 'dmy-cal';
    const icon = document.createElement('span'); icon.className = 'dmy-ico'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = '📅';
    wrap.append(icon, cal); cal.value = initial || '';
    el.addEventListener('input', () => {
      const raw = desc.get.call(el);
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) desc.set.call(el, toDMY(raw));
      else { let t = raw.replace(/[^\d]/g, '').slice(0, 8); if (t.length > 4) t = t.slice(0, 2) + '-' + t.slice(2, 4) + '-' + t.slice(4); else if (t.length > 2) t = t.slice(0, 2) + '-' + t.slice(2); if (t !== raw) desc.set.call(el, t); }
      const iso = toISO(desc.get.call(el)); cal.value = iso || '';
      el.setCustomValidity(desc.get.call(el) && !iso ? 'Use DD-MM-YYYY' : '');
    });
    cal.addEventListener('change', () => { desc.set.call(el, toDMY(cal.value)); el.setCustomValidity(''); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  }
  const scan = (root) => (root || document).querySelectorAll('input[type=date]').forEach(convert);
  scan();
  new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches && n.matches('input[type=date]')) convert(n); else if (n.querySelectorAll) scan(n); } }).observe(document.body, { childList: true, subtree: true });
})();

/* every "Select member" style picker gets the name-search menu */
(function(){
  function ph(){return 'Search name · പേര് തിരയുക'}
  function scan(){
    document.querySelectorAll('select').forEach(s=>{
      if(s.dataset.searchReady||s.closest('.sm-form .sm-seg')||s.id==='ftTuneSelect'||s.closest('.ft-map-controls')||s.closest('.ft-map-route'))return;
      const o=s.options;if(!o||o.length<4)return;
      const first=(o[0].textContent||'').trim();
      if(!/^(select|search|all members|not linked|none|choose)/i.test(first))return;
      if(!s.id)s.id='ms_'+Math.random().toString(36).slice(2,8);
      try{attachMemberSearch(s.id,ph());const u=s._memberSearch;if(u){u.updateTrigger();u.renderOptions()}}catch(e){}
    });
    const b=document.getElementById('branchMemberSelect');
    if(b&&b._memberSearch){b._memberSearch.updateTrigger();b._memberSearch.renderOptions()}
  }
  let t=null;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(scan,150)}).observe(document.body,{childList:true,subtree:true});
  setTimeout(scan,600);
})();

// ---- unified time fields: type HH:MM (24h) or pick from the clock; value stays HH:MM ----
(function () {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const norm = (t) => { const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(String(t || '')); if (!m || +m[1] > 23 || +m[2] > 59) return ''; return String(m[1]).padStart(2, '0') + ':' + m[2]; };
  function convert(el) {
    if (el.dataset.tmy || el.dataset.calOnly || el.type !== 'time') return;
    el.dataset.tmy = '1'; const initial = el.value;
    el.type = 'text'; el.inputMode = 'numeric'; el.placeholder = 'HH:MM'; el.autocomplete = 'off'; el.maxLength = 5;
    el.style.paddingRight = '46px'; el.style.boxSizing = 'border-box'; el.style.width = '100%';
    desc.set.call(el, initial || '');
    Object.defineProperty(el, 'value', { configurable: true, get() { return norm(desc.get.call(this)); }, set(v) { desc.set.call(this, String(v || '')); cal.value = norm(v); } });
    const wrap = document.createElement('span'); wrap.className = 'dmy-wrap';
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
    const cal = document.createElement('input'); cal.type = 'time'; cal.dataset.calOnly = '1'; cal.tabIndex = -1; cal.setAttribute('aria-label', 'Pick time'); cal.className = 'dmy-cal';
    const icon = document.createElement('span'); icon.className = 'dmy-ico'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = '🕒';
    wrap.append(icon, cal); cal.value = norm(initial);
    el.addEventListener('input', () => {
      const raw = desc.get.call(el); let t = raw.replace(/[^\d]/g, '').slice(0, 4); if (t.length > 2) t = t.slice(0, 2) + ':' + t.slice(2);
      if (t !== raw) desc.set.call(el, t);
      const ok = norm(t); cal.value = ok; el.setCustomValidity(t && !ok ? 'Use HH:MM (24 hour)' : '');
    });
    cal.addEventListener('change', () => { desc.set.call(el, cal.value); el.setCustomValidity(''); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  }
  // Restore the two front-page family search tools; Home dashboard remains untouched.
  try { installHomeSearchCss(); var frontSearchHub = $('smFrontSearchHub'); if (frontSearchHub) frontSearchHub.hidden = true; wireFrontSearch(); } catch (e) { console.warn('Front family search setup:', e); }
  const scan = (r) => (r || document).querySelectorAll('input[type=time]').forEach(convert);
  scan();
  new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches && n.matches('input[type=time]')) convert(n); else if (n.querySelectorAll) scan(n); } }).observe(document.body, { childList: true, subtree: true });
})();

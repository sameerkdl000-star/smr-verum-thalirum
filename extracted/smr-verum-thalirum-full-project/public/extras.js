/* Extras: features added from the v19.3.1 build. Additive only. Reads the app's own data, never edits existing code.
   Tree tools: gender filter, member highlight, find and jump, relationship finder, summary, heritage book,
   view-only lock, save PNG, print, zoom, theme. */
(function () {
  'use strict';
  var started = false, tries = 0;
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function P() {
    try {
      if (typeof window.FT_getPeople === "function") {
        var live = window.FT_getPeople();
        if (Array.isArray(live) && live.length) return live;
      }
    } catch (e) {}
    try { if (typeof people !== "undefined" && Array.isArray(people) && people.length) return people; } catch (e) {}
    try {
      var saved = localStorage.getItem("ourFamilyMembers");
      var parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {}
    return [];
  }
  function byId(id) { return P().find(function (p) { return String(p.id) === String(id); }); }
  function living(p) { return (p && p.livingStatus) || (p && p.death ? 'Deceased' : 'Living'); }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'xt-toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; }, 1800); setTimeout(function () { t.remove(); }, 2400);
  }
  function parseD(v) {
    v = String(v || '').trim(); var m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return { y: +m[1], m: +m[2], d: +m[3] };
    m = v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/); return m ? { y: +m[3], m: +m[2], d: +m[1] } : null;
  }
  function ageOf(b, now) {
    now = now || new Date(); var a = now.getFullYear() - b.y;
    if (now.getMonth() + 1 < b.m || (now.getMonth() + 1 === b.m && now.getDate() < b.d)) a--; return Math.max(0, a);
  }
  function dmy(x) { return String(x.d).padStart(2, '0') + '-' + String(x.m).padStart(2, '0') + '-' + x.y; }
  function download(name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function relOf(p) { try { return typeof autoRelation === 'function' ? autoRelation(p) : ''; } catch (e) { return ''; } }
  function nameOf(p) { return (p && p.name) || 'Unnamed'; }
  function spouseOf(p) {
    var s = p.spouse && byId(p.spouse); if (s) return s;
    return P().find(function (x) { return x.spouse === p.id; });
  }
  function gen(p, memo, trail) {
    memo = memo || {}; trail = trail || {};
    if (memo[p.id] != null) return memo[p.id]; if (trail[p.id]) return 1; trail[p.id] = 1;
    var ps = [byId(p.father), byId(p.mother)].filter(Boolean), g;
    if (ps.length) g = 1 + Math.max.apply(null, ps.map(function (x) { return gen(x, memo, trail); }));
    else { var s = spouseOf(p), sp = s && [byId(s.father), byId(s.mother)].filter(Boolean); g = sp && sp.length ? gen(s, memo, trail) : 1; }
    delete trail[p.id]; memo[p.id] = g; return g;
  }
  var ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  /* ---------- modal ---------- */
  function modal(title, bodyHtml, wide) {
    var ov = document.createElement('div'); ov.className = 'xm-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', title);
    ov.innerHTML = '<div class="xm-box' + (wide ? ' wide' : '') + '"><div class="xm-h"><h3>' + esc(title) + '</h3><button type="button" class="xm-x" aria-label="Close">✕</button></div><div class="xm-b">' + bodyHtml + '</div></div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); document.removeEventListener('keydown', esc_); }
    function esc_(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc_);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.querySelector('.xm-x').onclick = close;
    return { el: ov, body: ov.querySelector('.xm-b'), close: close };
  }
  function selectOpts(list, ph) {
    return '<option value="">' + esc(ph) + '</option>' + list.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(nameOf(p)) + '</option>'; }).join('');
  }
  function sorted() { return P().slice().sort(function (a, b) { return nameOf(a).localeCompare(nameOf(b)); }); }

  /* ---------- relationship finder ---------- */
  function ancestors(p) {
    var out = {}, q = [{ id: p.id, d: 0 }];
    while (q.length) {
      var c = q.shift(); if (out[c.id] != null && out[c.id] <= c.d) continue; out[c.id] = c.d;
      var n = byId(c.id); if (!n) continue;
      [n.father, n.mother].forEach(function (pid) { if (pid && byId(pid)) q.push({ id: pid, d: c.d + 1 }); });
    }
    return out;
  }
  function g3(p, m, f, n) { return p && p.gender === 'Male' ? m : p && p.gender === 'Female' ? f : n; }
  function greats(n) { return n > 0 ? new Array(n + 1).join('Great-') : ''; }
  function ord(n) { return ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'][n] || n + 'th'; }
  // label of B relative to A through the closest common ancestor
  function bloodLabel(A, B) {
    var aa = ancestors(A), bb = ancestors(B), best = null;
    Object.keys(aa).forEach(function (id) { if (bb[id] != null) { var t = aa[id] + bb[id]; if (!best || t < best.t) best = { id: id, da: aa[id], db: bb[id], t: t }; } });
    if (!best) return null;
    var da = best.da, db = best.db, lab;
    if (da === 0 && db === 0) lab = 'Same Person';
    else if (da === 0) lab = db === 1 ? g3(B, 'Son', 'Daughter', 'Child') : greats(db - 2) + g3(B, 'Grandson', 'Granddaughter', 'Grandchild');
    else if (db === 0) lab = da === 1 ? g3(B, 'Father', 'Mother', 'Parent') : greats(da - 2) + g3(B, 'Grandfather', 'Grandmother', 'Grandparent');
    else if (da === 1 && db === 1) lab = g3(B, 'Brother', 'Sister', 'Sibling');
    else if (da === 1) lab = greats(db - 2) + g3(B, 'Nephew', 'Niece', 'Nephew / Niece');
    else if (db === 1) lab = greats(da - 2) + g3(B, 'Uncle', 'Aunt', 'Uncle / Aunt');
    else { var k = Math.min(da, db) - 1, r = Math.abs(da - db); lab = ord(k) + ' Cousin' + (r ? ' ' + (r === 1 ? 'once' : r === 2 ? 'twice' : r + ' times') + ' removed' : ''); }
    return { label: lab, anc: byId(best.id), da: da, db: db };
  }
  function relation(A, B) {
    if (A.id === B.id) return { label: 'Same Person', note: '' };
    var sA = spouseOf(A);
    if ((sA && sA.id === B.id) || (B.spouse === A.id) || (A.spouse === B.id)) return { label: g3(B, 'Husband', 'Wife', 'Spouse'), note: 'They are married.' };
    var r = bloodLabel(A, B);
    if (!r) { var inl = inLaw(A, B); if (inl) return { label: inl, note: 'Related by marriage.' }; }
    if (r) return { label: r.label, note: r.anc && r.da && r.db ? 'Closest common ancestor: ' + nameOf(r.anc) + (' (' + r.da + ' generation' + (r.da > 1 ? 's' : '') + ' up for ' + nameOf(A) + ', ' + r.db + ' for ' + nameOf(B) + ').') : '' };
    var spB = spouseOf(B), spA = sA, rr;
    if (spB && (rr = bloodLabel(A, spB))) return { label: g3(B, 'Husband', 'Wife', 'Spouse') + ' of ' + nameOf(spB) + ', ' + nameOf(A) + "'s " + rr.label, note: 'Related by marriage.' };
    if (spA && (rr = bloodLabel(spA, B))) return { label: nameOf(B) + ' is ' + nameOf(spA) + "'s " + rr.label, note: nameOf(A) + ' is married to ' + nameOf(spA) + '. Related by marriage.', raw: true };
    return { label: 'No Direct Link Found', note: 'No parent, child or marriage link joins these two yet.' };
  }

  function neighbours(u, useSp) {
    var out = [], uid = String(u.id);
    [u.father, u.mother].forEach(function (id) {
      var v = id != null && id !== '' ? byId(id) : null;
      if (v) out.push({ v: v, l: g3(v, 'Father', 'Mother', 'Parent') });
    });
    P().forEach(function (c) {
      if ((c.father != null && String(c.father) === uid) || (c.mother != null && String(c.mother) === uid))
        out.push({ v: c, l: g3(c, 'Son', 'Daughter', 'Child') });
    });
    if (useSp) {
      var sp = spouseOf(u);
      if (sp) out.push({ v: sp, l: g3(sp, 'Husband', 'Wife', 'Spouse') });
      P().forEach(function (c) {
        if (c.spouse != null && String(c.spouse) === uid && (!sp || String(c.id) !== String(sp.id)))
          out.push({ v: c, l: g3(c, 'Husband', 'Wife', 'Spouse') });
      });
    }
    return out;
  }
  function findPath(A, B, useSp) {
    var prev = Object.create(null), q = [A], start = String(A.id), target = String(B.id);
    prev[start] = null;
    while (q.length) {
      var u = q.shift(), key = String(u.id);
      if (key === target) break;
      neighbours(u, useSp).forEach(function (n) {
        var nk = String(n.v.id);
        if (!Object.prototype.hasOwnProperty.call(prev, nk)) { prev[nk] = { u: u, l: n.l }; q.push(n.v); }
      });
    }
    if (!Object.prototype.hasOwnProperty.call(prev, target)) return null;
    var steps = [], c = B;
    while (prev[String(c.id)]) {
      var edge = prev[String(c.id)];
      steps.unshift({ from: edge.u, to: c, l: edge.l });
      c = edge.u;
    }
    return steps;
  }
  function stepsHtml(A, B) {
    if (A.id === B.id) return '';
    var st = findPath(A, B, true); if (!st) return '';
    var h = '<div class="xr-steps"><b>Connection path (' + st.length + ' step' + (st.length > 1 ? 's' : '') + ')</b><div class="xr-chain"><span class="xr-chip">' + esc(nameOf(A)) + '</span>';
    st.forEach(function (x) { h += '<span class="xr-arr">→ ' + esc(x.l) + '</span><span class="xr-chip">' + esc(nameOf(x.to)) + '</span>'; });
    return h + '</div></div>';
  }
  function inLaw(A, B) {
    var st = findPath(A, B, true); if (!st) return null;
    var k = st.map(function (x) { return x.l; }).map(function (l) { return /Father|Mother|Parent/.test(l) ? 'P' : /Son|Daughter|Child/.test(l) ? 'C' : 'S'; }).join('');
    if (k === 'CS') return g3(B, 'Son-in-law', 'Daughter-in-law', 'Child-in-law');
    if (k === 'SP') return g3(B, 'Father-in-law', 'Mother-in-law', 'Parent-in-law');
    if (k === 'SPC' || k === 'PCS') return g3(B, 'Brother-in-law', 'Sister-in-law', 'Sibling-in-law');
    return null;
  }
  function openRelation() {
    var m = modal('Relationship Finder', '<p class="xm-p">Search by name or nickname to choose two family members.</p>' +
      '<div class="xr-search-grid"><div class="xr-search-box"><label for="xrAQuery">First Member</label><input id="xrAQuery" type="search" placeholder="Search name or nickname..." autocomplete="off"><div id="xrAResults" class="xr-search-results" hidden></div><div id="xrAChosen" class="xr-chosen" hidden></div></div>' +
      '<div class="xr-search-box"><label for="xrBQuery">Second Member</label><input id="xrBQuery" type="search" placeholder="Search name or nickname..." autocomplete="off"><div id="xrBResults" class="xr-search-results" hidden></div><div id="xrBChosen" class="xr-chosen" hidden></div></div></div><div id="xrOut" class="xm-res"></div><div id="xrDetails" class="xr-details"></div>', true);
    var selectedA = '', selectedB = '', out = m.body.querySelector('#xrOut');
    var details = m.body.querySelector('#xrDetails');

    function currentPeople() {
      // Use the same live member source used by the other Extras features.
      try {
        var list = P();
        return Array.isArray(list) ? list : [];
      } catch (e) {
        console.error('Relationship Finder could not read family members:', e);
        return [];
      }
    }
    function personById(id) {
      var all = currentPeople();
      return all.find(function(p) { return String(p.id) === String(id); }) || null;
    }
    function relatedNames(p, ids) {
      var list = Array.isArray(ids) ? ids : (ids ? [ids] : []);
      return list.map(function(id) { return personById(id); }).filter(Boolean).map(nameOf).join(', ');
    }
    function memberCard(p, label) {
      var father = personById(p.father), mother = personById(p.mother), spouse = personById(p.spouse);
      var sibs = relatedNames(p, p.siblings);
      var rows = [
        ['Gender', p.gender || 'Not specified'],
        ['Status', living(p)],
        ['Date of birth', p.birth || 'Not added'],
        ['Date of death', p.death || 'Not added'],
        ['Father', father ? nameOf(father) : 'Not linked'],
        ['Mother', mother ? nameOf(mother) : 'Not linked'],
        ['Spouse', spouse ? nameOf(spouse) : 'Not linked'],
        ['Siblings', sibs || 'Not linked']
      ];
      return '<section class="xr-person-card"><h4>' + esc(label) + ': ' + esc(nameOf(p)) + '</h4>' +
        (p.nickname ? '<div class="xr-nickname">Nickname: ' + esc(p.nickname) + '</div>' : '') +
        '<div class="xr-person-grid">' + rows.map(function(r) {
          return '<div><small>' + esc(r[0]) + '</small><b>' + esc(r[1]) + '</b></div>';
        }).join('') + '</div></section>';
    }
    function upd() {
      var A = personById(selectedA), B = personById(selectedB);
      details.innerHTML = (A ? memberCard(A, 'First member') : '') + (B ? memberCard(B, 'Second member') : '');
      if (!out) { console.error('Relationship Finder result panel #xrOut is missing.'); return; }
      out.style.cssText = 'display:block!important;visibility:visible!important;min-height:64px;padding:14px;margin-top:14px;border:1px solid #c9a24b;border-radius:12px;background:#fffdf5;color:#173d2c;';
      if (!A || !B) {
        out.innerHTML = '<div class="xm-sub">രണ്ട് അംഗങ്ങളെയും തിരഞ്ഞെടുത്താൽ ബന്ധം ഇവിടെ കാണിക്കും.</div>';
        return;
      }
      try {
        var r = relation(A, B);
        var headline = r.raw ? r.label : (r.label === 'No Direct Link Found' || r.label === 'Same Person' ? r.label : nameOf(B) + ' is ' + nameOf(A) + "'s " + r.label);
        out.innerHTML = '<div style="font-size:11px;font-weight:700;letter-spacing:.08em;color:#8a6b25;margin-bottom:6px">RELATIONSHIP RESULT</div><div class="xm-big" style="color:#0f4a37!important">' + esc(headline) + '</div><div class="xm-sub" style="color:#526357!important">' + esc(r.note || '') + '</div>' + stepsHtml(A, B);
      } catch (err) {
        console.error('Relationship Finder calculation error:', err);
        out.innerHTML = '<div style="font-weight:700;color:#a32121">Relationship calculation error: ' + esc(err && err.message ? err.message : err) + '</div>';
      }
    }
    function bindSearch(prefix, setter) {
      var input = m.body.querySelector('#' + prefix + 'Query');
      var results = m.body.querySelector('#' + prefix + 'Results');
      var chosen = m.body.querySelector('#' + prefix + 'Chosen');
      function draw() {
        try {
          var all = currentPeople();
          var q = String(input.value || '').trim().toLocaleLowerCase();
          if (!q) { results.innerHTML = ''; results.hidden = true; return; }
          var hits = all.filter(function(p) {
            return [p.name, p.nickname].some(function(v) { return String(v || '').toLocaleLowerCase().indexOf(q) >= 0; });
          }).sort(function(a,b) { return String(a.name || '').localeCompare(String(b.name || '')); }).slice(0,100);
          results.innerHTML = hits.length ? hits.map(function(p) {
            return '<button type="button" class="xr-search-item" data-person-id="' + esc(p.id) + '"><strong>' + esc(nameOf(p)) + '</strong>' + (p.nickname ? '<small>Nickname: ' + esc(p.nickname) + '</small>' : '') + '</button>';
          }).join('') : '<div class="xr-search-empty">' + (all.length ? 'പേര് കണ്ടെത്താനായില്ല' : 'Family Members വിവരങ്ങൾ ലഭ്യമല്ല') + '</div>';
          results.hidden = false;
        } catch (err) {
          results.innerHTML = '<div class="xr-search-empty">Search error: ' + esc(err && err.message ? err.message : err) + '</div>';
          results.hidden = false;
          console.error('Relationship Finder search error:', err);
        }
      }
      input.addEventListener('input', draw);
      draw();
      results.addEventListener('click', function(e) {
        var item = e.target.closest('[data-person-id]');
        if (!item) return;
        var p = personById(item.getAttribute('data-person-id'));
        if (!p) { results.innerHTML = '<div class="xr-search-empty">Member data changed. Please search again.</div>'; return; }
        setter(p.id);
        chosen.textContent = nameOf(p) + (p.nickname ? ' · ' + p.nickname : '');
        chosen.hidden = false;
        input.value = '';
        results.hidden = true;
        upd();
      });
      input.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') { results.hidden = true; input.blur(); }
      });
    }
    try {
      bindSearch('xrA', function(id) { selectedA = id; });
      bindSearch('xrB', function(id) { selectedB = id; });
    } catch (err) {
      console.error('Relationship Finder setup error:', err);
    }
  }

  /* ---------- summary ---------- */
  function openSummary() {
    var list = P(), n = list.length, liv = list.filter(function (p) { return living(p) !== 'Deceased'; }).length;
    var males = list.filter(function (p) { return p.gender === 'Male'; }).length, females = list.filter(function (p) { return p.gender === 'Female'; }).length;
    var photos = 0; try { photos = familyAlbum.length; } catch (e) { }
    var now = new Date(), withB = list.map(function (p) { var b = parseD(p.birth); return b && b.y > 1000 ? { p: p, b: b, age: ageOf(b, now), t: new Date(b.y, b.m - 1, b.d).getTime() } : null; }).filter(Boolean);
    var eld = withB.filter(function (x) { return living(x.p) !== 'Deceased'; }).sort(function (a, b) { return a.t - b.t; })[0];
    var yng = withB.slice().sort(function (a, b) { return b.t - a.t; })[0];
    var memo = {}, gens = {}; list.forEach(function (p) { var g = gen(p, memo); gens[g] = (gens[g] || 0) + 1; });
    var mon = now.getMonth() + 1, cel = [];
    list.forEach(function (p) {
      var b = parseD(p.birth), w = parseD(p.weddingDate), d = parseD(p.death);
      if (b && b.m === mon && living(p) !== 'Deceased') cel.push({ d: b.d, t: nameOf(p) + ' · Birthday' });
      if (w && w.m === mon && (!p.spouse || String(p.id) < String(p.spouse))) cel.push({ d: w.d, t: nameOf(p) + (spouseOf(p) ? ' & ' + nameOf(spouseOf(p)) : '') + ' · Wedding Anniversary' });
      if (d && d.m === mon) cel.push({ d: d.d, t: nameOf(p) + ' · Death Anniversary' });
    });
    cel.sort(function (a, b) { return a.d - b.d; });
    var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], MS = MN.map(function (x) { return x.slice(0, 3); });
    function pct(x) { return n ? Math.round(100 * x / n) : 0; }
    var h = '<div class="xs-cards"><div><b>' + n + '</b><span>Total Members</span></div><div><b>' + liv + '</b><span>Living</span></div><div><b>' + (n - liv) + '</b><span>In Memory</span></div><div><b>' + photos + '</b><span>Photos</span></div></div>' +
      '<div class="xs-row"><span>Male: ' + males + ' (' + pct(males) + '%)</span><span>Female: ' + females + ' (' + pct(females) + '%)</span></div>' +
      '<div class="xs-bar"><i style="width:' + pct(males) + '%"></i></div>' +
      '<h4>Eldest living (with birth date)</h4><p>' + (eld ? esc(nameOf(eld.p)) + ' · ' + eld.age + ' years old' : 'Add birth dates to see this.') + '</p>' +
      '<h4>Youngest member (with birth date)</h4><p>' + (yng ? esc(nameOf(yng.p)) + ' · ' + yng.age + ' years old' : 'Add birth dates to see this.') + '</p>' +
      '<h4>Members by generation</h4>' + Object.keys(gens).sort(function (a, b) { return a - b; }).map(function (g) { return '<div class="xs-gen"><span>Gen ' + (ROMAN[g] || g) + '</span><i style="width:' + Math.max(4, Math.round(100 * gens[g] / n)) + '%"></i><b>' + gens[g] + '</b></div>'; }).join('') +
      '<h4>This month\'s celebrations &amp; dates (' + MN[mon - 1] + ')</h4>' + (cel.length ? cel.map(function (c) { return '<div class="xs-cel"><span>' + esc(c.t) + '</span><b>' + MS[mon - 1] + ' ' + c.d + '</b></div>'; }).join('') : '<p>Nothing this month.</p>');
    modal('Family Statistics & Summary', h);
  }

  /* ---------- heritage book ---------- */
  function addrOf(p) {
    if (window.FTAddresses) return window.FTAddresses.getMemberAddressText(p);
    return (p && p.address) || '';
  }
  function bookRows() {
    return sorted().map(function (p) {
      var par = [byId(p.father), byId(p.mother)].filter(Boolean).map(nameOf).join(' & '), sp = spouseOf(p), b = parseD(p.birth), rel = relOf(p);
      return { p: p, name: nameOf(p), rel: rel, status: living(p), parents: par, spouse: sp ? nameOf(sp) : '', born: b ? dmy(b) + (b.y > 1000 ? ' (' + ageOf(b) + ' yrs)' : '') : '', contact: p.contactNumber || p.mobile || '', address: addrOf(p) };
    });
  }
  function bookHtml(forFile) {
    var rows = bookRows();
    return '<!doctype html><html><head><meta charset="utf-8"><title>Family Heritage Book</title><style>' +
      'body{font-family:Georgia,serif;color:#1c2a22;margin:0;padding:28px;background:#fffdf5}h1{text-align:center;color:#0f4a37;margin:0}.sub{text-align:center;color:#6b7468;margin:6px 0 4px}.orn{text-align:center;color:#c9a24b;letter-spacing:6px;margin:6px 0 18px}' +
      '.m{break-inside:avoid;border-bottom:1px solid #e3d9b5;padding:10px 2px}.m b{font-size:17px;color:#0f4a37}.m i{display:block;color:#8a6d1f;font-style:normal;margin:2px 0}.m p{margin:2px 0;font-size:14px}' +
      '@media print{body{padding:10px;background:#fff}}</style></head><body><h1>വേരും തളിരും — Family Heritage Book</h1><div class="sub">ഒരു വേരിൽ നിന്ന് പടർന്ന സ്നേഹത്തിന്റെ അനേകം ശാഖകൾ... · ' + rows.length + ' Members</div><div class="orn">✦ SmR ✦</div>' +
      rows.map(function (r) { return '<div class="m"><b>' + esc(r.name) + '</b><i>' + esc(r.rel) + ' · ' + esc(r.status) + '</i>' + (r.born ? '<p>Born: ' + esc(r.born) + '</p>' : '') + (r.parents ? '<p>Parents: ' + esc(r.parents) + '</p>' : '') + (r.spouse ? '<p>Spouse: ' + esc(r.spouse) + '</p>' : '') + (r.contact ? '<p>Contact: ' + esc(r.contact) + '</p>' : '') + (r.address ? '<p>Address: ' + esc(r.address) + '</p>' : '') + '</div>'; }).join('') +
      '</body></html>';
  }
  function printHtml(html) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Print is not available here'); } setTimeout(function () { f.remove(); }, 60000); }, 500);
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function openBook() {
    var rows = bookRows();
    var m = modal('Printable Family Heritage Book', '<div class="xm-act"><button type="button" class="secondary" id="xbCsv">Export Contacts (CSV)</button><button type="button" class="secondary" id="xbHtml">Download Book (.html)</button><button type="button" id="xbPrint">Print / Save PDF</button></div>' +
      '<div class="xb-title">വേരും തളിരും — Family Heritage Book</div><div class="xm-sub" style="text-align:center">' + rows.length + ' Members</div><div class="xb-orn">✦ SmR ✦</div>' +
      rows.map(function (r) { return '<div class="xb-m"><b>' + esc(r.name) + '</b><i>' + esc(r.rel) + ' · ' + esc(r.status) + '</i>' + (r.born ? '<p>Born: ' + esc(r.born) + '</p>' : '') + (r.parents ? '<p>Parents: ' + esc(r.parents) + '</p>' : '') + (r.spouse ? '<p>Spouse: ' + esc(r.spouse) + '</p>' : '') + (r.contact ? '<p>Contact: ' + esc(r.contact) + '</p>' : '') + (r.address ? '<p>Address: ' + esc(r.address) + '</p>' : '') + '</div>'; }).join(''), true);
    m.body.querySelector('#xbPrint').onclick = function () { printHtml(bookHtml()); };
    m.body.querySelector('#xbHtml').onclick = function () { download('family-heritage-book.html', bookHtml(true), 'text/html'); };
    m.body.querySelector('#xbCsv').onclick = function () {
      var lines = [['Name', 'Nickname', 'Relation', 'Status', 'Mobile', 'WhatsApp', 'Facebook', 'Instagram', 'House Name', 'Street', 'Landmark', 'City', 'District', 'State', 'Pincode', 'Country', 'Full Address'].join(',')];
      rows.forEach(function (r) {
        var p = r.p;
        lines.push([r.name, p.nickname, r.rel, r.status, p.contactNumber || p.mobile, p.whatsappNumber || p.whatsapp, p.facebookUrl || p.facebook, p.instagramUrl || p.instagram, p.houseName, p.street, p.landmark, p.city, p.district, p.state, p.pincode, p.country, r.address].map(csvCell).join(','));
      });
      download('family-contacts.csv', '\ufeff' + lines.join('\n'), 'text/csv');
    };
  }

  /* ---------- tree image (PNG) and print ---------- */
  function cssText() {
    var out = ''; for (var i = 0; i < document.styleSheets.length; i++) { try { var r = document.styleSheets[i].cssRules; for (var j = 0; j < r.length; j++) out += r[j].cssText + '\n'; } catch (e) { } } return out;
  }
  function treePng() {
    return new Promise(function (resolve, reject) {
      var tree = $('tree'); if (!tree) return reject(new Error('No tree'));
      var old = tree.style.transform; tree.style.transform = 'none';
      var w = Math.ceil(Math.max(tree.scrollWidth, tree.getBoundingClientRect().width)), h = Math.ceil(Math.max(tree.scrollHeight, tree.getBoundingClientRect().height));
      var clone = tree.cloneNode(true); tree.style.transform = old; clone.style.transform = 'none'; clone.style.margin = '0';
      clone.querySelectorAll('.pactions,button').forEach(function (e) { e.remove(); });
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      var xml = new XMLSerializer().serializeToString(clone);
      var cap = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" data-theme="' + (dark ? 'dark' : 'light') + '" style="background:' + (dark ? '#0b1a13' : '#fbf5e4') + ';width:' + w + 'px;height:' + h + 'px"><style>' + cssText().replace(/<\/style/gi, '') + '</style><style>.tree-links path.lv-pulse{display:none!important}.tree-links path.lv-draw{stroke-dasharray:none!important;stroke-dashoffset:0!important}*{animation:none!important;transition:none!important}.person,.generation-label,.gen-label{opacity:1!important;visibility:visible!important}</style>' + xml + '</div></foreignObject></svg>';
      var img = new Image(), scale = Math.min(2, 8000 / Math.max(w, h));
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          var x = c.getContext('2d'); x.fillStyle = dark ? '#0b1a13' : '#fbf5e4'; x.fillRect(0, 0, c.width, c.height); x.scale(scale, scale); x.drawImage(img, 0, 0);
          c.toBlob(function (b) { b ? resolve(b) : reject(new Error('Could not encode PNG image.')); }, 'image/png');
        } catch (e) { reject(e); }
      };
      img.onerror = function () { reject(new Error('Could not render the tree to an image.')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cap);
    });
  }
  function savePng() {
    toast('Preparing image…');
    treePng().then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'family-tree.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); toast('Image saved'); })
      .catch(function (e) { toast(e.message || 'Could not save the image'); });
  }
  function printTree() {
    toast('Preparing print…');
    treePng().then(function (b) {
      var r = new FileReader(); r.onload = function () { printHtml('<!doctype html><html><head><meta charset="utf-8"><title>Family Tree</title><style>@page{size:landscape;margin:8mm}body{margin:0}img{width:100%;height:auto;display:block}</style></head><body><img src="' + r.result + '"></body></html>'); }; r.readAsDataURL(b);
    }).catch(function (e) { toast(e.message || 'Could not print'); });
  }


  /* ---------- accent colours ---------- */
  var ACC_KEY = 'ourFamilyAccentColors', ACC_DEF = { green: '#14532D', gold: '#C9A23F' };
  var ACC_PRE = [['Kerala Emerald & Gold', '#14532D', '#C9A23F'], ['Peacock Teal & Brass', '#0F4C5C', '#D4A338'], ['Royal Jade & Champagne', '#115E59', '#DFBE6F'], ['Heritage Olive & Amber', '#2E4F21', '#D97706']];
  function hexOk(v) { return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()); }
  function mix(a, b, t) { var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), r = [16, 8, 0].map(function (s) { return Math.round(((x >> s) & 255) * t + ((y >> s) & 255) * (1 - t)); }); return '#' + r.map(function (n) { return n.toString(16).padStart(2, '0'); }).join(''); }
  var ACC_VARS = ['--green', '--green2', '--gold', '--lx-green', '--lx-green2', '--lx-gold', '--lx-gold2'];
  function accentCss(c) {
    var g = c.green, o = c.gold;
    var gd = mix(g, '#000000', .72), gl = mix(g, '#ffffff', .78), od = mix(o, '#000000', .8), ol = mix(o, '#ffffff', .75);
    return 'html body header{background:linear-gradient(120deg,' + gd + ',' + g + ' 55%,' + gd + ')!important}' +
      'html body button:not(.secondary):not(.danger):not(.gold):not(.navbtn):not(.nv-item):not(.sm-pill):not(.sm-chip):not(.sm-sug button):not(#smGs):not(#smMore){background:linear-gradient(135deg,' + gl + ',' + g + ')!important}' +
      'html body button.gold{background:linear-gradient(135deg,' + ol + ',' + o + ')!important}' +
      'html body #smMore{background:linear-gradient(135deg,' + gl + ',' + g + ')!important}' +
      'html body nav.nv{background:linear-gradient(180deg,' + mix(g, '#ffffff', .92) + ',' + gd + ')!important;border-color:' + o + '!important}' +
      'html body .app>nav.nv .navbtn.active b{background:linear-gradient(135deg,' + ol + ',' + od + ')!important}' +
      'html body #smGs{background:linear-gradient(135deg,' + o + ',' + ol + ')!important}' +
      'html body footer{background:' + g + '!important;border-color:' + o + '!important}' +
      'html body .sm-stat strong,html body .sm-card h3,html body .sm-head h2{color:' + g + '!important}' +
      'html body .sm-toast,html body .xt-toast{background:' + g + '!important}' +
      'html body .sm-chip.on,html body .sm-chkl:has(input:checked){background:' + g + '!important}' +
      'html body .nv-item.on{background:' + g + '!important;border-color:' + o + '!important}' +
      'html body #xtraBar{border-color:' + o + '!important}' +
      'html body .xm-h h3,html body .xm-big,html body .xs-cards b,html body .xb-m b,html body .xb-title{color:' + g + '!important}' +
      'html body #xlBanner{background:' + g + '!important}html body #xlBanner button{background:' + o + '!important}' +
      'html body .x-ph-nav,html body .x-evnav .x-evb{border-color:' + o + '!important;color:' + g + '!important}';
  }
  function applyAccent(c) {
    var st = document.documentElement.style, dyn = document.getElementById('xAccDyn');
    if (!c || (c.green.toUpperCase() === ACC_DEF.green && c.gold.toUpperCase() === ACC_DEF.gold)) { ACC_VARS.forEach(function (v) { st.removeProperty(v); }); if (dyn) dyn.remove(); return; }
    var g = c.green, o = c.gold, g2 = mix(g, '#ffffff', .85), o2 = mix(o, '#ffffff', .8);
    st.setProperty('--green', g); st.setProperty('--green2', g2); st.setProperty('--gold', o);
    st.setProperty('--lx-green', g); st.setProperty('--lx-green2', g2); st.setProperty('--lx-gold', o); st.setProperty('--lx-gold2', o2);
    if (!dyn) { dyn = document.createElement('style'); dyn.id = 'xAccDyn'; document.head.appendChild(dyn); }
    dyn.textContent = accentCss(c);
  }
  function loadAccent() { try { var a = JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); if (a && hexOk(a.green) && hexOk(a.gold)) return a; } catch (e) { } return null; }
  function openAccent() {
    var cur = loadAccent() || ACC_DEF;
    var m = modal('Accent Colors (Green & Gold)', '<p class="xm-sub">Override the main green and gold colours. Saved in this browser only.</p><div class="xm-act">' +
      ACC_PRE.map(function (p, i) { return '<button type="button" class="secondary" data-pre="' + i + '">' + esc(p[0]) + '</button>'; }).join('') + '</div>' +
      '<div class="xm-act"><label>Green <input type="color" id="xaG" value="' + cur.green.toLowerCase() + '"></label><label>Gold <input type="color" id="xaO" value="' + cur.gold.toLowerCase() + '"></label></div>' +
      '<div class="xm-act"><button type="button" id="xaSave">Save colours</button><button type="button" class="secondary" id="xaReset">Reset to default</button></div>');
    var G = m.body.querySelector('#xaG'), O = m.body.querySelector('#xaO');
    m.body.querySelectorAll('[data-pre]').forEach(function (b) { b.onclick = function () { var p = ACC_PRE[b.getAttribute('data-pre')]; G.value = p[1].toLowerCase(); O.value = p[2].toLowerCase(); applyAccent({ green: G.value, gold: O.value }); }; });
    G.oninput = O.oninput = function () { applyAccent({ green: G.value, gold: O.value }); };
    m.body.querySelector('#xaSave').onclick = function () { var c = { green: G.value.toUpperCase(), gold: O.value.toUpperCase() }; try { localStorage.setItem(ACC_KEY, JSON.stringify(c)); } catch (e) { } applyAccent(c); toast('Colours saved'); m.close(); };
    m.body.querySelector('#xaReset').onclick = function () { try { localStorage.removeItem(ACC_KEY); } catch (e) { } applyAccent(null); G.value = ACC_DEF.green.toLowerCase(); O.value = ACC_DEF.gold.toLowerCase(); toast('Colours reset'); };
  }
  applyAccent(loadAccent());


  /* ---------- photo viewer: previous / next ---------- */
  function ids_(root) { var seen = {}, out = []; (root || document).querySelectorAll('[data-album-open]').forEach(function (b) { var id = b.getAttribute('data-album-open'); if (!seen[id]) { seen[id] = 1; out.push(b); } }); return out; }
  function photoStep(d) {
    var cur = null; try { cur = albumModalPhotoId; } catch (e) { }
    var list = ids_($('albumGrid')); var i = list.findIndex(function (b) { return b.getAttribute('data-album-open') === cur; });
    if (i < 0) { list = ids_(); i = list.findIndex(function (b) { return b.getAttribute('data-album-open') === cur; }); }
    if (list.length < 2 || i < 0) return;
    list[(i + d + list.length) % list.length].click();
  }
  function setupPhotoNav() {
    var modal = $('albumPhotoModal'), img = $('albumLargePhoto'); if (!modal || !img || $('xPhPrev')) return;
    var host = img.parentNode; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    function mk(id, label, txt, side) { var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'x-ph-nav'; b.setAttribute('aria-label', label); b.textContent = txt; b.style[side] = '8px'; b.onclick = function (e) { e.stopPropagation(); photoStep(side === 'left' ? -1 : 1); }; host.appendChild(b); return b; }
    var a = mk('xPhPrev', 'Previous photo', '‹', 'left'), b = mk('xPhNext', 'Next photo', '›', 'right');
    function sync() { var cur = null; try { cur = albumModalPhotoId; } catch (e) { } var l = ids_($('albumGrid')); if (!l.some(function (x) { return x.getAttribute('data-album-open') === cur; })) l = ids_(); var show = modal.classList.contains('show') && l.length > 1; a.style.display = b.style.display = show ? 'flex' : 'none'; }
    new MutationObserver(sync).observe(modal, { attributes: true, attributeFilter: ['class'] }); sync();
    document.addEventListener('keydown', function (e) { if (!modal.classList.contains('show')) return; if (e.key === 'ArrowLeft') photoStep(-1); else if (e.key === 'ArrowRight') photoStep(1); });
  }

  /* ---------- today / upcoming events strip: arrows, count, ordinals, In Loving Memory ---------- */
  function ord(n) { var t = n % 100; if (t >= 11 && t <= 13) return n + 'th'; return n + (['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function evYears(e, kind) {
    try {
      var p = people.find(function (x) { return x.id === e.memberId; }); if (!p) return 0;
      var v = kind === 'death' ? p.death : (p.weddingDate || (function () { var sp = (p.spouse && people.find(function (x) { return x.id === p.spouse; })); return sp && sp.weddingDate; })());
      var m = String(v || '').match(/(\d{4})/); if (!m) return 0; var y = e.date.getFullYear() - Number(m[1]); return y > 0 ? y : 0;
    } catch (er) { return 0; }
  }
  var evIdx = 0, evBusy = false;
  function decorateEvents() {
    var host = $('tomorrowEventNotice'); if (!host || evBusy) return; evBusy = true;
    try {
      var src = window.__bdEvents || { t: [], s: [] };
      host.querySelectorAll('.today-card').forEach(function (c) {
        var e = (src.t || [])[Number(c.getAttribute('data-bd').split(':')[1])], sm = c.querySelector('small'); if (!e || !sm) return;
        var kind = c.classList.contains('death') ? 'death' : c.classList.contains('wedding') ? 'wedding' : '', y = kind ? evYears(e, kind) : 0;
        if (kind === 'death' && sm.textContent.indexOf('Loving Memory') < 0) sm.textContent = sm.textContent.replace(/ · In loving memory$/i, '') + ' · ' + (y ? ord(y) + ' Remembrance · ' : '') + 'In Loving Memory';
        else if (kind === 'wedding' && y && !/\d(st|nd|rd|th) /.test(sm.textContent)) sm.textContent = sm.textContent.replace('Happy Anniversary!', 'Happy ' + ord(y) + ' Anniversary!');
      });
      var items = [].slice.call(host.querySelectorAll('.today-card,.soon-item')), old = host.querySelector('.x-evnav');
      if (items.length < 2) { if (old) old.remove(); items.forEach(function (i) { i.classList.remove('x-ev-hide'); }); return; }
      if (evIdx >= items.length) evIdx = 0;
      if (!old) {
        old = document.createElement('div'); old.className = 'x-evnav';
        old.innerHTML = '<button type="button" class="x-evb" data-d="-1" aria-label="Previous upcoming event">‹</button><span class="x-evc"></span><button type="button" class="x-evb" data-d="1" aria-label="Next upcoming event">›</button><button type="button" class="x-evb x-eva">All Events</button>';
        host.insertBefore(old, host.firstChild);
        old.onclick = function (ev) {
          var b = ev.target.closest('button'); if (!b) return; ev.stopPropagation();
          if (b.classList.contains('x-eva')) { var nb = document.querySelector('.navbtn[data-page="events"]'); if (nb) nb.click(); return; }
          var n = host.querySelectorAll('.today-card,.soon-item').length; evIdx = (evIdx + Number(b.getAttribute('data-d')) + n) % n; apply();
        };
      }
      apply();
      function apply() {
        var its = [].slice.call(host.querySelectorAll('.today-card,.soon-item'));
        its.forEach(function (it, i) { it.classList.toggle('x-ev-hide', i !== evIdx); });
        host.querySelectorAll('.today-cards,.soon-list,.soon-title,.tomorrow-event-title').forEach(function (g) { var vis = g.querySelector('.today-card:not(.x-ev-hide),.soon-item:not(.x-ev-hide)'); if (g.classList.contains('today-cards') || g.classList.contains('soon-list')) g.style.display = vis ? '' : 'none'; });
        var c = host.querySelector('.x-evc'); if (c) c.textContent = (evIdx + 1) + '/' + its.length;
      }
    } finally { setTimeout(function () { evBusy = false; }, 0); }
  }
  function setupEvents() {
    var host = $('tomorrowEventNotice'); if (!host) return;
    new MutationObserver(function () { if (!evBusy) decorateEvents(); }).observe(host, { childList: true });
    decorateEvents();
  }


  /* ---------- back button on every page opened from Home / More ---------- */
  var navHist = [], navCur = null, navGoing = false, backBar = null;
  function navKey(b) { return b ? (b.dataset.smart ? 's:' + b.dataset.smart : 'p:' + (b.dataset.page || '')) : null; }
  function navBtnFor(k) { if (!k) return null; var t = k.slice(2); return document.querySelector(k[0] === 's' ? '.navbtn[data-smart="' + t + '"]' : '.navbtn[data-page="' + t + '"]'); }
  function activeKey() { var b = document.querySelector('nav[aria-label="Main navigation"] .navbtn.active:not(.nv-more):not(#backNavBtn)'); return navKey(b); }
  function updateBack() {
    if (!backBar) return;
    var isTree = !navCur || navCur === 'p:tree';
    backBar.style.display = isTree ? 'none' : '';
  }
  function goBack() {
    var prev = navHist.pop() || 'p:tree', b = navBtnFor(prev) || navBtnFor('p:tree');
    if (!b) return; navGoing = true; b.click(); navGoing = false;
    setTimeout(function () { navCur = activeKey() || prev; updateBack(); }, 0);
  }
  function setupBack() {
    var main = document.querySelector('main'); if (!main || $('xBackBar')) return;
    backBar = document.createElement('div'); backBar.id = 'xBackBar'; backBar.style.display = 'none';
    backBar.innerHTML = '<button type="button" id="xBackBtn" aria-label="Back">← Back</button>';
    main.insertBefore(backBar, main.firstChild);
    $('xBackBtn').onclick = goBack;
    navCur = activeKey() || 'p:tree';
    var nav = document.querySelector('nav[aria-label="Main navigation"]'), t = null;
    function onChange() {
      var k = activeKey(); if (!k || k === navCur) { updateBack(); return; }
      if (!navGoing) { navHist.push(navCur); if (navHist.length > 30) navHist.shift(); }
      navCur = k; updateBack(); window.scrollTo(0, 0);
    }
    if (nav) new MutationObserver(function () { clearTimeout(t); t = setTimeout(onChange, 30); }).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
    updateBack();
  }

  /* ---------- celebration page: close instantly ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.bd-back'); if (!b) return;
    var r = document.getElementById('bdayPage'); if (r) { r.style.setProperty('display', 'none', 'important'); r.style.pointerEvents = 'none'; }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var r = document.getElementById('bdayPage'); if (r) r.style.setProperty('display', 'none', 'important'); } }, true);

  /* ---------- view-only lock ---------- */
  var LOCK_KEY = 'ftViewOnly';
  function lockState() { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || 'null'); } catch (e) { return null; } }
  function sha(s) {
    if (!(window.crypto && crypto.subtle)) return Promise.resolve('p:' + btoa(unescape(encodeURIComponent(s))));
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('ft:' + s)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join(''); });
  }
  var WRITE_RE = /^(＋|\+)?\s*(add|edit|delete|remove|save|upload|new|create|restore|empty|import|clear|change|invite|send|post|publish|move|rename|update|reset|passwords?)\b/i;
  var ALLOW_SEL = '#xtraBar *,.xm-ov *,#xlUnlock';
  function blocked(el) {
    if (el.closest(ALLOW_SEL)) return false;
    if (el.closest('[data-ft-read]')) return false;
    if (el.closest('[data-ft-write]')) return true;
    if (el.closest('[data-edit],[data-del],.pactions,#addBtn,#addAlbumBtn')) return true;
    var b = el.closest('button,input[type=file],input[type=submit],label[for],a[download]'); if (!b) return false;
    if (b.matches('input[type=file],input[type=submit]')) return true;
    var t = (b.innerText || b.value || b.getAttribute('aria-label') || '').trim().replace(/^[^\w＋+]+/, '');
    return WRITE_RE.test(t);
  }
  function stopWrite(e) {
    if (!document.documentElement.classList.contains('x-viewonly')) return;
    if (blocked(e.target)) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); toast('View-only mode is on'); }
  }
  function applyLock() {
    var on = !!lockState(); document.documentElement.classList.toggle('x-viewonly', on);
    var b = $('xbLock'); if (b) b.innerHTML = on ? '🔓 Unlock' : '🔒 Lock';
    var ban = $('xlBanner');
    if (on && !ban) { ban = document.createElement('div'); ban.id = 'xlBanner'; ban.innerHTML = '🔒 View-only mode <button id="xlUnlock" type="button">Unlock</button>'; document.body.appendChild(ban); $('xlUnlock').onclick = toggleLock; }
    if (!on && ban) ban.remove();
  }
  function toggleLock() {
    var st = lockState();
    if (!st) {
      var m = modal('Enable View-Only Mode', '<p class="xm-p">View-Only Mode hides all Add, Edit, and Delete buttons so family members can safely browse the tree, view profiles, and export photos without accidental edits.</p><label class="xm-l">Optional Unlock PIN (4+ digits, leave empty for quick toggle)<input id="xlPin" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></label><div class="xm-err" id="xlErr"></div><div class="xm-act"><button type="button" class="secondary" id="xlC">Cancel</button><button type="button" id="xlOk">Lock as View-Only</button></div>');
      m.body.querySelector('#xlC').onclick = m.close;
      m.body.querySelector('#xlOk').onclick = function () {
        var pin = m.body.querySelector('#xlPin').value.trim();
        if (pin && !/^\d{4,12}$/.test(pin)) { m.body.querySelector('#xlErr').textContent = 'PIN must be 4 or more digits.'; return; }
        (pin ? sha(pin) : Promise.resolve('')).then(function (h) { localStorage.setItem(LOCK_KEY, JSON.stringify({ h: h })); m.close(); applyLock(); toast('View-only mode on (this device)'); });
      };
    } else if (st.h) {
      var u = modal('Unlock', '<p class="xm-p">View-Only Mode is active. Enter the PIN to return to full editing access.</p><label class="xm-l">PIN<input id="xuPin" type="password" inputmode="numeric" autocomplete="off"></label><div class="xm-err" id="xuErr"></div><div class="xm-act"><button type="button" class="secondary" id="xuC">Cancel</button><button type="button" id="xuOk">Unlock</button></div>');
      u.body.querySelector('#xuC').onclick = u.close;
      u.body.querySelector('#xuOk').onclick = function () {
        sha(u.body.querySelector('#xuPin').value.trim()).then(function (h) { if (h === st.h) { localStorage.removeItem(LOCK_KEY); u.close(); applyLock(); toast('Unlocked'); } else u.body.querySelector('#xuErr').textContent = 'Incorrect PIN. Please try again.'; });
      };
    } else {
      var q = modal('Unlock', '<p class="xm-p">View-Only Mode is active. Confirm below to return to full editing access.</p><div class="xm-act"><button type="button" class="secondary" id="xqC">Cancel</button><button type="button" id="xqOk">Unlock</button></div>');
      q.body.querySelector('#xqC').onclick = q.close;
      q.body.querySelector('#xqOk').onclick = function () { localStorage.removeItem(LOCK_KEY); q.close(); applyLock(); toast('Unlocked'); };
    }
  }

  /* ---------- filters on the tree ---------- */
  var gFilter = 'all', lifeFilter = 'all', picked = {}, hlId = '';
  function hlSet() {
    if (!hlId) return null; var p = byId(hlId), out = {}; out[hlId] = 1; if (!p) return out;
    [p.father, p.mother].forEach(function (x) { if (x && byId(x)) out[x] = 1; });
    (Array.isArray(p.siblings) ? p.siblings : []).forEach(function (x) { out[x] = 1; });
    if (p.spouse && byId(p.spouse)) out[p.spouse] = 1;
    P().forEach(function (c) { if (c.spouse === p.id || c.father === p.id || c.mother === p.id) out[c.id] = 1; });
    return out;
  }
  function syncClear() { var b = $('xbClr'); if (b) b.style.display = (hlId || Object.keys(picked).length) ? '' : 'none'; }
  function applyFilter() {
    var tree = $('tree'); if (!tree) return;
    var any = Object.keys(picked).length > 0, hl = hlSet();
    tree.querySelectorAll('.person[data-person]').forEach(function (el) {
      var p = byId(el.getAttribute('data-person')), dim = false;
      if (hl && !hl[el.getAttribute('data-person')]) dim = true;
      if (gFilter !== 'all' && (!p || p.gender !== gFilter)) dim = true;
      if (lifeFilter !== 'all' && (!p || living(p) !== lifeFilter)) dim = true;
      if (any && !picked[el.getAttribute('data-person')]) dim = true;
      el.classList.toggle('x-dim', dim);
      el.classList.toggle('x-gm', !!p && p.gender === 'Male'); el.classList.toggle('x-gf', !!p && p.gender === 'Female');
    });
  }
  function updateChips() {
    var list = P(), m = list.filter(function (p) { return p.gender === 'Male'; }).length, f = list.filter(function (p) { return p.gender === 'Female'; }).length;
    var l = list.filter(function (p) { return living(p) !== 'Deceased'; }).length, d = list.length - l;
    var chips = { all: 'All (' + list.length + ')', Male: '♂ Male (' + m + ')', Female: '♀ Female (' + f + ')' };
    document.querySelectorAll('#xgChips button').forEach(function (b) { b.textContent = chips[b.dataset.g]; b.classList.toggle('on', b.dataset.g === gFilter); });
    var life = { all: 'All (' + list.length + ')', Living: '● Living (' + l + ')', Deceased: '🕊 Deceased (' + d + ')' };
    document.querySelectorAll('#xLifeChips button').forEach(function (b) { b.textContent = life[b.dataset.life]; b.classList.toggle('on', b.dataset.life === lifeFilter); });
  }
  function jumpTo(id) {
    var el = $('tree') && $('tree').querySelector('.person[data-person="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (!el) { toast('Not in the current view. Clear the search filters below the tree.'); return; }
    var vp = $('treeViewport');
    if (typeof treeZoom === 'number' && treeZoom < 0.5 && typeof applyTreeZoom === 'function') { treeZoom = 0.6; applyTreeZoom(); setTimeout(function () { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); }, 200); }
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    el.classList.add('x-pulse'); setTimeout(function () { el.classList.remove('x-pulse'); }, 2200);
  }
  function openPicker() {
    var m = modal('Highlight members', '<p class="xm-p">Tick the people to highlight on the tree. Others fade.</p><input id="xpQ" class="xm-q" placeholder="Search all members">' +
      '<div class="xm-list" id="xpL">' + sorted().map(function (p) { return '<label data-n="' + esc(nameOf(p).toLowerCase()) + '"><input type="checkbox" value="' + esc(p.id) + '"' + (picked[p.id] ? ' checked' : '') + '> ' + esc(nameOf(p)) + '</label>'; }).join('') + '</div>' +
      '<div class="xm-act"><button type="button" class="secondary" id="xpClear">Clear selection</button><button type="button" id="xpOk">Done</button></div>');
    var q = m.body.querySelector('#xpQ'); q.oninput = function () { var v = q.value.toLowerCase(); m.body.querySelectorAll('#xpL label').forEach(function (l) { l.style.display = l.dataset.n.indexOf(v) >= 0 ? '' : 'none'; }); };
    m.body.querySelector('#xpClear').onclick = function () { picked = {}; m.body.querySelectorAll('#xpL input').forEach(function (i) { i.checked = false; }); };
    m.body.querySelector('#xpOk').onclick = function () { picked = {}; m.body.querySelectorAll('#xpL input:checked').forEach(function (i) { picked[i.value] = 1; }); m.close(); applyFilter(); syncClear(); var b = $('xbPick'); if (b) b.textContent = Object.keys(picked).length ? Object.keys(picked).length + ' selected' : 'All members'; };
  }

  /* ---------- theme ---------- */
  function themeNow() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function setTheme(t) { document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('ftTheme', t); } catch (e) { } var b = $('xbTheme'); if (b) b.textContent = t === 'dark' ? '☀️ Light' : '🌙 Dark'; }

  /* ---------- zoom (uses the app's own hidden controls) ---------- */
  function zoomLabel() { var z = $('zoomLabel'), x = $('xbZoom'); if (x && z) x.textContent = z.textContent; }

  /* ---------- build the bar ---------- */
  function build() {
    var anchor = $('branchTools'); if (!anchor || $('xtraBar')) return false;
    var bar = document.createElement('div'); bar.id = 'xtraBar';
    bar.innerHTML = '<div class="xb-row xb-filter-row"><span id="xgChips"><button type="button" data-g="all" class="on">All</button><button type="button" data-g="Male" class="m">♂ Male</button><button type="button" data-g="Female" class="f">♀ Female</button></span><span id="xLifeChips"><button type="button" data-life="all" class="on">All</button><button type="button" data-life="Living">● Living</button><button type="button" data-life="Deceased">🕊 Deceased</button></span></div>' +
      '<div class="xb-row xb-search-row xb-search-fields"><div class="xb-search-field"><label for="xbMemberQuery">Family Member Search</label><input id="xbMemberQuery" class="mdir-search" type="search" placeholder="Search by name, nickname, relation..." autocomplete="off"><div id="xbMemberResults" class="xb-search-results" role="listbox"></div></div><div class="xb-search-field"><label for="xbBranchQuery">Family Branch Search</label><input id="xbBranchQuery" class="mdir-search" type="search" placeholder="Search by name, nickname, relation..." autocomplete="off"><div id="xbBranchResults" class="xb-search-results" role="listbox"></div></div></div>' +
      '<div class="xb-row xb-tools-row"><select id="xbFind" aria-label="Find and jump to a member"></select><button type="button" class="secondary" id="xbPick">All members</button><button type="button" class="secondary xb-rel-icon" id="xbRel" title="Relationship Finder" aria-label="Relationship Finder">🔗 Relationship Finder</button><button type="button" class="secondary" id="xbSum">📊 Summary</button><button type="button" class="secondary" id="xbBook">📖 Book</button></div>' +
      '<div class="xb-row xb-tools-row"><button type="button" class="secondary" id="xbLock">🔒 Lock</button><span class="xb-zoom"><button type="button" class="secondary" id="xbZm" aria-label="Zoom out">−</button><span id="xbZoom">100%</span><button type="button" class="secondary" id="xbZp" aria-label="Zoom in">＋</button><button type="button" class="secondary" id="xbZr">100%</button></span><button type="button" class="secondary" id="xbTheme"></button></div>';
    anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    var searchHub = $('smFrontSearchHub');
    function openFrontSearch(kind, anchor) {
      if (typeof window.openSmFamilyPicker === 'function') window.openSmFamilyPicker(kind, anchor);
    }
    function bindTreeSearch(inputId, resultsId, kind) {
      var input = $(inputId), results = $(resultsId); if (!input || !results) return;
      function draw() {
        var q = input.value.trim().toLocaleLowerCase();
        var list = sorted().filter(function(p) {
          var rel = relOf(p), spouse = spouseOf(p);
          var fields = [p.name,p.nickname,rel,p.branchLabel,p.branch_label,spouse && spouse.name];
          return !q || fields.some(function(v){return String(v || '').toLocaleLowerCase().indexOf(q) >= 0;});
        }).slice(0, 30);
        results.innerHTML = '<div class="xb-search-results-head"><span>Search Results</span><button type="button" class="xb-search-close" aria-label="Close search results">×</button></div>' + (list.length ? list.map(function(p) {
          var meta = [p.nickname, relOf(p), p.branchLabel || p.branch_label].filter(Boolean).join(' · ');
          return '<button type="button" class="xb-search-result" role="option" data-person-id="' + esc(p.id) + '"><strong>' + esc(nameOf(p)) + '</strong>' + (meta ? '<small>' + esc(meta) + '</small>' : '') + '</button>';
        }).join('') : '<div class="xb-search-empty">പേര് കണ്ടെത്താനായില്ല</div>');
        results.hidden = false;
      }
      input.addEventListener('focus', draw);
      input.addEventListener('input', draw);
      results.addEventListener('click', function(e) {
        if (e.target.closest('.xb-search-close')) { results.hidden = true; input.value = ''; input.blur(); return; }
        var item = e.target.closest('[data-person-id]'); if (!item) return;
        var id = item.getAttribute('data-person-id');
        results.hidden = true; input.value = '';
        if (typeof window.showFamilySearchResult === 'function') window.showFamilySearchResult(kind, id);
      });
      document.addEventListener('pointerdown', function(e) {
        if (!input.contains(e.target) && !results.contains(e.target)) results.hidden = true;
      });
      input.addEventListener('keydown', function(e) { if (e.key === 'Escape') { results.hidden = true; input.blur(); } });
    }
    bindTreeSearch('xbMemberQuery', 'xbMemberResults', 'member');
    bindTreeSearch('xbBranchQuery', 'xbBranchResults', 'branch');
    if (searchHub) searchHub.classList.add('sm-search-popover');
    var find = $('xbFind'); find.innerHTML = selectOpts(sorted(), 'Find & jump to member');
    find.onchange = function () { hlId = find.value || ''; applyFilter(); syncClear(); if (hlId) jumpTo(hlId); };
    var clr = document.createElement('button'); clr.type = 'button'; clr.id = 'xbClr'; clr.className = 'secondary'; clr.textContent = 'Clear Highlight'; clr.style.display = 'none';
    clr.onclick = function () { hlId = ''; picked = {}; find.value = ''; try { if (find._memberSearch) find._memberSearch.updateTrigger(); } catch (e) { } applyFilter(); syncClear(); };
    $('xbPick').parentNode.appendChild(clr);
    try { if (typeof attachMemberSearch === 'function') { attachMemberSearch('xbFind', 'പേര് തിരയുക · Search name'); } } catch (e) { console.warn(e); }
    $('xgChips').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; gFilter = b.dataset.g; updateChips(); applyFilter(); };
    $('xLifeChips').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; lifeFilter = b.dataset.life; updateChips(); applyFilter(); };
    $('xbPick').onclick = openPicker;
    $('xbRel').onclick = function() {
      try { openRelation(); }
      catch (err) { console.error('Relationship Finder failed to open:', err); toast('Relationship Finder error: ' + (err && err.message ? err.message : err)); }
    };
    $('xbSum').onclick = openSummary; $('xbBook').onclick = openBook;
    $('xbSum').textContent = '📊'; $('xbBook').textContent = '📖'; $('xbSum').title = 'Summary'; $('xbBook').title = 'Book';
    $('xbLock').onclick = toggleLock;
    function hit(id) { var b = $(id); if (b) b.click(); setTimeout(zoomLabel, 60); }
    $('xbZm').onclick = function () { hit('zoomOut'); }; $('xbZp').onclick = function () { hit('zoomIn'); }; $('xbZr').onclick = function () { hit('resetTree'); };
    $('xbTheme').onclick = function () { setTheme(themeNow() === 'dark' ? 'light' : 'dark'); };
    $('xbTheme').textContent = themeNow() === 'dark' ? '☀️ Light' : '🌙 Dark';
    updateChips(); applyLock(); zoomLabel();
    var tree = $('tree');
    if (tree && window.MutationObserver) {
      var t = null; new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { applyFilter(); updateChips(); var f = $('xbFind'), cur = f.value; f.innerHTML = selectOpts(sorted(), 'Find & jump to member'); f.value = cur; if (f._memberSearch) { f._memberSearch.renderOptions(); f._memberSearch.updateTrigger(); } zoomLabel(); }, 120); }).observe(tree, { childList: true, subtree: true });
    }
    return true;
  }


  /* ---------- chart look: dark chart panel, coloured links, legend (additive; toggle keeps the classic look) ---------- */
  function chartOn() { try { return localStorage.getItem('ftChart') !== '0'; } catch (e) { return true; } }
  function styleLinks() {
    var tree = $('tree'); if (!tree) return;
    var svg = tree.querySelector('.tree-links'); if (!svg) return;
    // Keep the original per-family stroke colours from drawTreeLinks().
    // Chart Look changes the presentation only; it must not recolour family connectors.
    svg.querySelectorAll('path').forEach(function (p) {
      p.classList.remove('x-lk-l', 'x-lk-s', 'x-lk-c');
    });
  }

  /* chart layout: same placement rules as the family file (units packed per generation, parents centred over children) */
  function layoutChart() {
    var tree = $('tree'); if (!tree || typeof treeLinkState === 'undefined' || !treeLinkState) return;
    var gens = tree.querySelectorAll('.global-generation'); if (!gens.length) return;
    var byId = treeLinkState.byId, GAP = 42, units = [], byPerson = {}, byGen = {};
    gens.forEach(function (g) {
      var gi = Number(g.getAttribute('data-generation') || 0); byGen[gi] = byGen[gi] || [];
      g.querySelectorAll('.generation-unit').forEach(function (el) {
        var ids = (el.getAttribute('data-people') || '').split(',').filter(Boolean);
        var lane = el.closest('.family-generation-lane'); var u = { el: el, gen: gi, ids: ids, w: ids.length > 1 ? 380 : 176, x: 0, fi: Number(lane && lane.getAttribute('data-family-index') || 0), ord: units.length };
        units.push(u); byGen[gi].push(u); ids.forEach(function (id) { byPerson[id] = u; });
      });
    });
    function parentsOf(u) { var r = []; u.ids.forEach(function (id) { var m = byId.get(id) || {}; [m.father, m.mother].forEach(function (pid) { var pu = pid && byPerson[pid]; if (pu && pu !== u && pu.gen < u.gen && r.indexOf(pu) < 0) r.push(pu); }); }); return r; }
    function childrenOf(u) { var r = []; units.forEach(function (c) { if (c !== u && c.gen > u.gen && parentsOf(c).indexOf(u) >= 0) r.push(c); }); return r; }
    units.forEach(function (u) { u.par = parentsOf(u); u.kids = childrenOf(u); });
    var keys = Object.keys(byGen).map(Number).sort(function (a, b) { return a - b; });
    function f(u) { if (!u.par.length) return null; return u.par.reduce(function (a, p) { return a + p.x; }, 0) / u.par.length; }
    keys.forEach(function (k) {
      byGen[k].sort(function (a, b) {
        if (a.fi !== b.fi) return a.fi - b.fi;
        var fa = f(a), fb = f(b); if (fa !== null && fb !== null && Math.abs(fa - fb) > 1) return fa - fb;
        var ha = a.kids.length ? 1 : 0, hb = b.kids.length ? 1 : 0; if (ha !== hb && a.fi === 0) return ha - hb;
        return a.ord - b.ord;
      });
      // DOB is a tie-breaker only inside an already-adjacent sibling run.
      // This deliberately leaves family-lane order and cross-marriage placement intact.
      function siblingKey(u) {
        if (u.ids.length !== 1) return null;
        var m = byId.get(u.ids[0]) || {};
        if (m.father == null || m.father === '' || m.mother == null || m.mother === '') return null;
        return String(m.father) + '|' + String(m.mother);
      }
      function birthStamp(u) {
        var m = byId.get(u.ids[0]) || {}, v = String(m.birth || '').trim(), d = null, z;
        z = v.match(/^(\\d{4})-(\\d{1,2})-(\\d{1,2})/);
        if (z) d = [Number(z[1]), Number(z[2]), Number(z[3])];
        else {
          z = v.match(/^(\\d{1,2})[-\\/.](\\d{1,2})[-\\/.](\\d{4})$/);
          if (z) d = [Number(z[3]), Number(z[2]), Number(z[1])];
        }
        return d && d[1] > 1000 && d[2] >= 1 && d[2] <= 12 && d[3] >= 1 && d[3] <= 31
          ? new Date(d[0], d[1] - 1, d[2]).getTime() : null;
      }
      for (var si = 0; si < byGen[k].length;) {
        var sk = siblingKey(byGen[k][si]), sj = si + 1;
        if (sk !== null) {
          while (sj < byGen[k].length && byGen[k][sj].fi === byGen[k][si].fi && siblingKey(byGen[k][sj]) === sk) sj++;
          if (sj - si > 1) {
            var siblings = byGen[k].slice(si, sj);
            siblings.sort(function (a, b) {
              var da = birthStamp(a), db = birthStamp(b);
              if (da === null && db !== null) return 1;
              if (db === null && da !== null) return -1;
              if (da !== null && db !== null && da !== db) return da - db;
              return a.ord - b.ord;
            });
            for (var sx = 0; sx < siblings.length; sx++) byGen[k][si + sx] = siblings[sx];
          }
        }
        si = sk === null ? si + 1 : Math.max(sj, si + 1);
      }
      var Z = 0; byGen[k].forEach(function (u) { var A = f(u), X = A !== null ? A - u.w / 2 : Z, q = Math.max(Z, X); u.x = q + u.w / 2; Z = q + u.w + GAP; });
    });
    function clamp(row, i, want) {
      var u = row[i], a = i > 0 ? row[i - 1] : null, b = i < row.length - 1 ? row[i + 1] : null;
      var lo = a ? a.x + a.w / 2 + GAP + u.w / 2 : -Infinity, hi = b ? b.x - b.w / 2 - GAP - u.w / 2 : Infinity;
      u.x = Math.max(lo, Math.min(hi, want));
    }
    for (var ki = keys.length - 2; ki >= 0; ki--) {
      var row = byGen[keys[ki]], want = {};
      row.forEach(function (u, i) { if (u.kids.length) { var xs = u.kids.map(function (c) { return c.x; }); want[i] = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2; } });
      row.forEach(function (u, i) { if (want[i] !== undefined) clamp(row, i, want[i]); });
      for (var i = row.length - 1; i >= 0; i--) if (want[i] !== undefined) clamp(row, i, want[i]);
    }
    for (var kj = 1; kj < keys.length; kj++) {
      var r2 = byGen[keys[kj]];
      r2.forEach(function (u, i) { var A = f(u); if (A === null) return; var a = i > 0 ? r2[i - 1] : null, b = i < r2.length - 1 ? r2[i + 1] : null; var lo = a ? a.x + a.w / 2 + GAP + u.w / 2 : -Infinity, hi = b ? b.x - b.w / 2 - GAP - u.w / 2 : Infinity; if (A >= lo && A <= hi) u.x = A; });
    }
    var minX = Infinity, maxX = -Infinity;
    units.forEach(function (u) { minX = Math.min(minX, u.x - u.w / 2); maxX = Math.max(maxX, u.x + u.w / 2); });
    var shift = 36 - minX, total = Math.ceil(maxX + shift + 36);
    gens.forEach(function (g) {
      var lanes = g.querySelectorAll('.family-generation-lane'); if (!lanes.length) return;
      var first = lanes[0], host = first.querySelector('.family-lane-cards');
      for (var i = 1; i < lanes.length; i++) { lanes[i].querySelectorAll('.generation-unit').forEach(function (el) { host.appendChild(el); }); lanes[i].style.display = 'none'; }
      first.style.width = total + 'px'; first.style.minWidth = total + 'px'; first.style.padding = '8px 0 12px'; host.style.width = total + 'px';
      g.querySelector('.global-generation-row').style.padding = '18px 0 0';
    });
    units.forEach(function (u) { u.el.style.left = (u.x + shift - u.w / 2) + 'px'; u.el.style.width = u.w + 'px'; });
    tree.setAttribute('data-xl', '1'); units.forEach(function (u) { u.el.setAttribute('data-xl-done', '1'); });
    if (typeof applyTreeZoom === 'function') applyTreeZoom();
  }
  function applyChart() {
    var on = chartOn(); document.documentElement.classList.toggle('x-chart', on);
    var b = $('xbChart'); if (b) b.textContent = on ? '🗺️ Chart look: On' : '🗺️ Chart look: Off';
    var lg = $('xLegend'); if (lg) lg.style.display = on ? '' : 'none';
    if (on) { setTimeout(function () { layoutChart(); setTimeout(styleLinks, 120); }, 60); }
    else if (typeof renderTree === 'function' && $('tree') && $('tree').getAttribute('data-xl') === '1') { renderTree(); if (typeof applyTreeZoom === 'function') applyTreeZoom(); }
  }
  function setupChart() {
    var vp = $('treeViewport'), tree = $('tree'); if (!vp || !tree || $('xLegend')) return;
    var lg = document.createElement('div'); lg.id = 'xLegend';
    lg.innerHTML = '<span><i class="xl-dot xl-m"></i>Male</span><span><i class="xl-dot xl-f"></i>Female</span><span><i class="xl-ln xl-l"></i>Lineage</span><span><i class="xl-ln xl-s"></i>Spouse</span><span><i class="xl-ln xl-c"></i>Cross-Branch Marriage</span><em>Drag canvas to pan · Pinch to zoom</em>';
    vp.parentNode.insertBefore(lg, vp.nextSibling);
    var bar = $('xtraBar'), toolsRow = bar && bar.querySelector('.xb-tools-row');
    if (toolsRow && !toolsRow.querySelector('#xbChart')) { var b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.id = 'xbChart'; b.onclick = function () { try { localStorage.setItem('ftChart', chartOn() ? '0' : '1'); } catch (e) { } applyChart(); }; var book = toolsRow.querySelector('#xbBook'); if (book) book.insertAdjacentElement('afterend', b); else toolsRow.appendChild(b); }
    if (window.MutationObserver) { var t = null; new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { if (chartOn()) { if (tree.querySelector('.generation-unit') && !tree.querySelector('.generation-unit[data-xl-done]')) layoutChart(); styleLinks(); } }, 80); }).observe(tree, { childList: true }); }
    window.addEventListener('resize', function () { if (chartOn()) setTimeout(styleLinks, 120); });
    applyChart();
  }

  /* ---------- wish as a direct WhatsApp message (additive; the wish wall stays) ---------- */
  var waCache = {};
  function waContact(id) {
    if (waCache[id]) return waCache[id];
    waCache[id] = fetch('/api/smart/contacts/' + encodeURIComponent(id), { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { var c = j && j.contact; return c && !c.hidden && c.whatsappLink ? c.whatsappLink : ''; }).catch(function () { return ''; });
    return waCache[id];
  }
  function injectWish(page) {
    var send = page.querySelector('#bdSend'); if (!send || page.querySelector('#xWaBtns')) return;
    var nm = page.querySelector('.bd-name'); if (!nm) return;
    var names = nm.textContent.split('&').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
    var folks = P().filter(function (p) { return names.indexOf(String(nameOf(p)).trim().toLowerCase()) >= 0; });
    if (!folks.length) return;
    var box = document.createElement('div'); box.id = 'xWaBtns';
    folks.forEach(function (p) {
      waContact(p.id);
      var b = document.createElement('button'); b.type = 'button'; b.className = 'bd-send x-wa'; b.textContent = '💬 Send to ' + String(nameOf(p)).split(' ')[0] + ' on WhatsApp';
      b.onclick = function () {
        var msg = (page.querySelector('#bdMsg') || {}).value || '', who = ((page.querySelector('#bdName') || {}).value || '').trim();
        if (!msg.trim()) { toast('Write your wish first'); return; }
        var text = msg.trim() + (who ? '\n— ' + who : '');
        waContact(p.id).then(function (link) {
          if (link) { var u = link + (link.indexOf('?') >= 0 ? '&' : '?') + 'text=' + encodeURIComponent(text); var w = window.open(u, '_blank'); if (!w) location.href = u; return; }
          if (navigator.share) { navigator.share({ text: text }).catch(function () { }); return; }
          try { navigator.clipboard.writeText(text); } catch (e) { }
          toast('No WhatsApp number saved for ' + nameOf(p) + '. Wish copied.');
        });
      };
      box.appendChild(b);
    });
    send.parentNode.insertBefore(box, send.nextSibling);
  }
  function setupWish() {
    if (!window.MutationObserver) return; var t = null;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { var pg = $('bdayPage'); if (pg) { try { injectWish(pg); } catch (e) { } new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { try { injectWish(pg); } catch (e) { } }, 150); }).observe(pg, { childList: true, subtree: true }); } }, 150); }).observe(document.body, { childList: true });
  }

  /* ---------- members page: born / died counts + search at the top ---------- */
  function setupMembers() {
    var v = $('membersView'), list = $('memberList'); if (!v || !list || $('xMemBar')) return;
    var bar = document.createElement('div'); bar.id = 'xMemBar';
    bar.innerHTML = '<div class="xm-stats"><span><b id="xmTotal">0</b><i>Total</i></span><span><b id="xmAlive">0</b><i>Living</i></span><span><b id="xmGone">0</b><i>In Memory</i></span></div>';
    list.parentNode.insertBefore(bar, list);
    function recount() {
      var n = P(), liv = n.filter(function (p) { return living(p) !== 'Deceased'; }).length;
      var t = $('xmTotal'), a = $('xmAlive'), g = $('xmGone'); if (!t) return;
      t.textContent = n.length; a.textContent = liv; g.textContent = n.length - liv;
    }
    if (window.MutationObserver) new MutationObserver(function () { recount(); }).observe(list, { childList: true });
    recount();
  }

  function setupSettingsTools() {
    var view = $('settingsView'), head = view && view.querySelector('.toolbar');
    if (!view || !head || $('settingsSavePng')) return;
    var actions = document.createElement('div'); actions.className = 'actions settings-visual-tools';
    actions.innerHTML = '<button type="button" class="secondary" id="settingsSavePng">🖼️ Save PNG</button><button type="button" class="secondary" id="settingsPrint">🖨️ Print</button><button type="button" class="secondary" id="settingsAccent">🎨 Accent</button>';
    head.appendChild(actions);
    $('settingsSavePng').onclick = savePng; $('settingsPrint').onclick = printTree; $('settingsAccent').onclick = openAccent;
  }
  function start() {
    if (started) return; tries++;
    if (typeof people === 'undefined' || !$('branchTools') || !$('tree')) { if (tries < 400) setTimeout(start, 300); return; }
    try { started = build(); } catch (e) { console.warn('Extras failed:', e); }
    if (started) { try { setupPhotoNav(); setupEvents(); setupBack(); setupChart(); setupWish(); setupMembers(); setupSettingsTools(); } catch (e) { console.warn('Extras nav failed:', e); } }
    if (!started && tries < 400) setTimeout(start, 300);
  }
  document.addEventListener('click', stopWrite, true);
  document.addEventListener('submit', function (e) { if (document.documentElement.classList.contains('x-viewonly') && !e.target.closest('.xm-ov')) { e.preventDefault(); e.stopPropagation(); toast('View-only mode is on'); } }, true);
  // keep the lock on even before the bar exists
  try { if (lockState()) document.documentElement.classList.add('x-viewonly'); } catch (e) { }
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'extras.css?v=47'; document.head.appendChild(l);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

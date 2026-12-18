/* Celebration page for Today's Family Events (birthday, anniversary, memorial, and common/Islamic festivals).
   Reads existing members; never edits them. Wishes are saved in ourFamilyBdayWishes. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 4) <= 2;
  // Keep the first and last glyphs fully visible in celebration headings on narrow phones.
  const titleFixStyle = document.createElement('style');
  titleFixStyle.id = 'ft-celebration-title-visibility-fix';
  titleFixStyle.textContent = `
    .bd-main .bd-title {
      display: flex !important;
      flex-wrap: wrap !important;
      justify-content: center !important;
      align-items: center !important;
      gap: .08em .16em !important;
      box-sizing: border-box !important;
      width: 100% !important;
      max-width: 100% !important;
      padding: .16em .28em .22em !important;
      margin-left: auto !important;
      margin-right: auto !important;
      overflow: visible !important;
      line-height: 1.24 !important;
      text-align: center !important;
      overflow-wrap: normal !important;
    }
    .bd-main .bd-title .bd-w {
      display: inline-block !important;
      flex: 0 0 auto !important;
      white-space: nowrap !important;
      overflow: visible !important;
      padding: .04em .09em .08em !important;
      margin: 0 !important;
    }
    .bd-main .bd-title .bd-w > span {
      display: inline-block !important;
      overflow: visible !important;
      text-indent: 0 !important;
    }
  `;
  if (!document.getElementById(titleFixStyle.id)) document.head.appendChild(titleFixStyle);
  const WK = 'ourFamilyBdayWishes';
  const wishesAll = () => { try { const a = JSON.parse(localStorage.getItem(WK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const TXT = {
    birthday: {
      title: 'HAPPY BIRTHDAY',
      sub: 'ജന്മദിനാശംസകൾ',
      en: [
        'May this new year of your life bring you joy, health and every blessing you deserve.',
        'Wishing you a day filled with love, laughter and the sweetest memories.',
        'You make our family brighter. Have a wonderful birthday and a beautiful year ahead!',
        'Another year of you, another reason to celebrate. Happy Birthday!'
      ],
      ml: [
        'ഈ പുതിയ വർഷം സന്തോഷവും ആരോഗ്യവും ഐശ്വര്യവും നിറഞ്ഞതാകട്ടെ.',
        'സ്നേഹവും ചിരിയും നിറഞ്ഞ ഒരു മനോഹര ദിനം ആശംസിക്കുന്നു.',
        'നീ ഞങ്ങളുടെ കുടുംബത്തിന്റെ വെളിച്ചമാണ്. ജന്മദിനാശംസകൾ!',
        'എല്ലാ നന്മകളും നേരുന്നു. ഹൃദയം നിറഞ്ഞ പിറന്നാൾ ആശംസകൾ!'
      ]
    },
    wedding: {
      title: 'HAPPY ANNIVERSARY',
      sub: 'വിവാഹ വാർഷികാശംസകൾ',
      en: [
        'Wishing you both many more years of love, laughter and togetherness.',
        'Two hearts, one beautiful journey. Happy Anniversary!'
      ],
      ml: [
        'നിങ്ങൾക്ക് ഇനിയും ഒട്ടേറെ വർഷങ്ങൾ സ്നേഹത്തോടെ ഒന്നിച്ചു കഴിയാൻ ആശംസകൾ.',
        'വിവാഹ വാർഷികാശംസകൾ! എന്നും സന്തോഷം നിറയട്ടെ.'
      ]
    },
    death: {
      title: 'IN LOVING MEMORY',
      sub: 'സ്നേഹസ്മരണകൾ',
      en: [
        'Remembered with love today and always. Your memory lives on in our family.',
        'Gone from our sight, never from our hearts.'
      ],
      ml: [
        'ഇന്നും എന്നും സ്നേഹത്തോടെ സ്മരിക്കുന്നു. ആ ഓർമ്മകൾ ഞങ്ങളുടെ കുടുംബത്തിൽ ജീവിക്കുന്നു.',
        'കണ്ണിൽ നിന്ന് മറഞ്ഞാലും മനസ്സിൽ നിന്ന് ഒരിക്കലും മായില്ല.'
      ]
    },
    memorial: {
      title: 'IN LOVING MEMORY',
      sub: 'ജന്മദിന സ്മരണ',
      en: ['Remembered with love on your birthday and always. Your memories remain part of our family.', 'Today we lovingly remember you and the moments you shared with our family.'],
      ml: ['ജന്മദിനത്തിൽ സ്നേഹത്തോടെ ഓർക്കുന്നു. നൽകിയ സ്നേഹവും ഓർമ്മകളും എന്നും കുടുംബത്തിൽ നിലനിൽക്കും.', 'ഇന്ന് ഈ ജന്മദിനത്തിൽ നിങ്ങളെ സ്നേഹത്തോടെ സ്മരിക്കുന്നു. ഓർമ്മകൾ എന്നും ഹൃദയത്തിൽ നിലനിൽക്കും.']
    },
    custom: {
      title: 'FAMILY CELEBRATION',
      sub: 'കുടുംബ വിശേഷം',
      en: ['Warm wishes and joyful blessings to the whole family on this special occasion.'],
      ml: ['ഈ ശുഭദിനത്തിൽ എല്ലാ കുടുംബാംഗങ്ങൾക്കും സ്നേഹനിർഭരമായ ആശംസകൾ!']
    },
    celebration: {
      title: 'FAMILY CELEBRATION',
      sub: 'കുടുംബ ആഘോഷം',
      en: ['Warm wishes, peace, and happiness to our entire family on this blessed celebration!'],
      ml: ['എല്ലാ കുടുംബാംഗങ്ങൾക്കും സന്തോഷവും സമാധാനവും നിറഞ്ഞ ആഘോഷാശംസകൾ!']
    }
  };
  const QUICK = ['Happy Birthday! 🎉', 'ജന്മദിനാശംസകൾ ❤️', 'God bless you 🙏', 'Many happy returns! 🎂'];
  const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const ini = (n) => (String(n || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || '?').toUpperCase();
  const person = (id) => (typeof people !== 'undefined' ? people : []).find((p) => String(p.id) === String(id));
  const face = (p, cls) => p && p.photo ? `<img class="${cls}" src="${esc(p.photo)}" alt="${esc(p.name)}">` : `<span class="${cls} bd-ini">${esc(ini(p && p.name))}</span>`;
  const parseD = (v) => {
    if (v instanceof Date && !isNaN(v.getTime())) return { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() };
    v = String(v || '').trim();
    let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return { y: +m[1], m: +m[2], d: +m[3] };
    m = v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/); return m ? { y: +m[3], m: +m[2], d: +m[1] } : null;
  };
  const fmtDate = (v) => { const x = parseD(v); return x ? `${x.d} ${MONTHS[x.m - 1]} ${x.y}` : ''; };

  let list = [], idx = 0, raf = 0, musicOn = false, parts = [], root = null, timers = [], pushed = false, musicUnsub = null;

  // ---------- music via window.FTMusic (fallback-safe) ----------
  function syncMusicButton(blocked) {
    const b = root && root.querySelector('.bd-music');
    if (!b) return;
    const st = window.FTMusic ? window.FTMusic.getState() : { playing: musicOn };
    const on = !!(window.FTMusic ? (st.playing === true || st.playingId != null) : musicOn);
    musicOn = on;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.querySelector('b').textContent = on ? '🔊' : '🔇';
    b.querySelector('span').textContent = on ? 'Music on' : (blocked ? 'Tap for music' : 'Music off');
  }
  async function setMusic(on, forceEnable) {
    const e = list[idx] || {};
    const isMemorial = e.kind === 'death' || e.kind === 'memorial';
    if (isMemorial || !on) {
      musicOn = false;
      if (window.FTMusic) window.FTMusic.stop();
      syncMusicButton(false);
      return;
    }
    if (!window.FTMusic) { musicOn = false; syncMusicButton(true); return; }
    const kind = e.kind === 'celebration' ? 'celebration' : 'birthday';
    const eventKey = String(e.celebrationId || e.id || e.memberId || 'event');
    try {
      const ok = await window.FTMusic.play(kind, eventKey, {
        forceEnable: !!forceEnable,
        loop: true,
        celebrationTheme: e.theme || e.celebrationTheme || ''
      });
      musicOn = !!ok;
      syncMusicButton(!ok);
    } catch (err) {
      musicOn = false;
      syncMusicButton(true);
    }
  }

  // ---------- canvas fx ----------
  function fxLoop() {
    const cv = root && root.querySelector('canvas'); if (!cv) return;
    const ctx = cv.getContext('2d'); const W = cv.width = cv.clientWidth, H = cv.height = cv.clientHeight;
    let last = 0;
    (function frame(ts) {
      if (!root) return; raf = requestAnimationFrame(frame);
      if (document.hidden || ts - last < (lowEnd ? 40 : 16)) return; last = ts;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life -= 1; if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= p.drag; p.vy *= p.drag;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.4));
        ctx.fillStyle = p.c;
        if (p.rect) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot += p.vr); ctx.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); ctx.restore(); }
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.3); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    })(0);
  }
  const GOLD = ['#ffd978', '#f6c453', '#fff3c4', '#e8b04a'], CONF = ['#ffd978', '#7be0a0', '#ff8fb1', '#8fd3ff', '#fff3c4', '#f6c453'];
  function burst(x, y, n, cols) {
    n = lowEnd ? Math.round(n * .5) : n;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 4.5; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .05, drag: .985, s: 1.4 + Math.random() * 1.8, c: cols[i % cols.length], life: 60 + Math.random() * 40, max: 100 }); }
  }
  function confetti(n) {
    const cv = root && root.querySelector('canvas'); if (!cv) return;
    n = lowEnd ? Math.round(n * .5) : n;
    for (let i = 0; i < n; i++) parts.push({ x: Math.random() * cv.clientWidth, y: -10 - Math.random() * 80, vx: (Math.random() - .5) * 2, vy: 1 + Math.random() * 2, g: .02, drag: .998, s: 3 + Math.random() * 3, rect: 1, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, c: CONF[i % CONF.length], life: 220 + Math.random() * 120, max: 340 });
  }
  function dust() {
    const cv = root && root.querySelector('canvas'); if (!cv) return;
    parts.push({ x: Math.random() * cv.clientWidth, y: cv.clientHeight + 5, vx: (Math.random() - .5) * .4, vy: -.4 - Math.random() * .8, g: 0, drag: 1, s: .8 + Math.random() * 1.6, c: GOLD[(Math.random() * 4) | 0], life: 260, max: 260 });
  }
  function fireworks() {
    const cv = root && root.querySelector('canvas'); if (!cv) return;
    const W = cv.clientWidth, H = cv.clientHeight;
    for (let k = 0; k < 5; k++) timers.push(setTimeout(() => { if (root) burst(W * (.15 + Math.random() * .7), H * (.1 + Math.random() * .3), 46, k % 2 ? GOLD : CONF); }, k * 380));
  }

  // ---------- svg art ----------
  function cakeSvg(candles) {
    const cs = []; const n = candles; for (let i = 0; i < n; i++) { const x = 100 + (i - (n - 1) / 2) * 30; cs.push(`<g class="bd-candle" style="--d:${(i * .25).toFixed(2)}s"><rect x="${x - 3}" y="52" width="6" height="30" rx="2" fill="#fff3c4" stroke="#e8b04a"/><ellipse class="bd-flame" cx="${x}" cy="44" rx="5" ry="9" fill="url(#fl)"/></g>`); }
    return `<svg viewBox="0 0 200 190" class="bd-cake" aria-hidden="true"><defs><linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a6"/><stop offset="1" stop-color="#c8962f"/></linearGradient><linearGradient id="em" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f8a55"/><stop offset="1" stop-color="#0b3f2a"/></linearGradient><radialGradient id="fl"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#ffd24d"/><stop offset="1" stop-color="#ff7a1a"/></radialGradient></defs>
    <ellipse cx="100" cy="182" rx="88" ry="7" fill="rgba(0,0,0,.35)"/><rect x="18" y="128" width="164" height="50" rx="10" fill="url(#em)" stroke="#e8b04a" stroke-width="2"/><path d="M18 140 q14 14 28 0 t28 0 t28 0 t28 0 t28 0 t26 0" fill="none" stroke="#ffe9a6" stroke-width="5" stroke-linecap="round"/>
    <rect x="42" y="92" width="116" height="40" rx="9" fill="url(#gd)" stroke="#fff3c4" stroke-width="1.5"/><path d="M42 104 q10 12 20 0 t20 0 t20 0 t20 0 t16 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/>
    <circle cx="70" cy="86" r="4" fill="#ff6f91"/><circle cx="130" cy="86" r="4" fill="#ff6f91"/>${cs.join('')}</svg>`;
  }
  const memorialSvg = '<svg viewBox="0 0 120 190" class="bd-cake" aria-hidden="true"><defs><radialGradient id="fl"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#ffd24d"/><stop offset="1" stop-color="#ff7a1a"/></radialGradient><linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a6"/><stop offset="1" stop-color="#c8962f"/></linearGradient></defs><ellipse cx="60" cy="182" rx="50" ry="6" fill="rgba(0,0,0,.35)"/><path d="M30 178 h60 l-6 -18 h-48z" fill="url(#gd)"/><rect x="50" y="76" width="20" height="84" rx="4" fill="#fff3c4" stroke="#e8b04a"/><g class="bd-candle"><ellipse class="bd-flame big" cx="60" cy="62" rx="9" ry="16" fill="url(#fl)"/></g></svg>';
  const balloons = () => ['#ffd978', '#35b574', '#ff8fb1', '#f6c453', '#2f9bd8', '#35b574', '#ffd978'].slice(0, lowEnd ? 4 : 7).map((c, i) => `<i class="bd-bl" style="left:${6 + i * 14}%;--c:${c};animation-delay:${(i * .7).toFixed(1)}s;animation-duration:${(9 + (i % 3) * 2)}s"></i>`).join('');
  const stars = () => { let s = ''; for (let i = 0; i < (lowEnd ? 22 : 46); i++) s += `<i class="bd-st" style="left:${(hash('s' + i) % 100)}%;top:${(hash('t' + i) % 100)}%;animation-delay:${((i % 9) * .35).toFixed(2)}s"></i>`; return s; };

  // ---------- page ----------
  function details(e) {
    const kind = e.kind || 'birthday';
    if (kind === 'celebration') {
      const dt = e.date instanceof Date ? e.date : new Date();
      return {
        folks: Array.isArray(e.folks) ? e.folks.filter(Boolean) : [],
        p: (Array.isArray(e.folks) && e.folks[0]) || {},
        kind: 'celebration',
        big: '',
        label: e.hijriLabel || fmtDate(dt) || 'Festival Celebration',
        chips: [
          e.hijriLabel ? ['Islamic Date', e.hijriLabel] : null,
          e.isCustomDate ? ['Date Mode', 'Custom / Moon Sighting Adjusted'] : null
        ].filter(Boolean),
        dob: fmtDate(dt),
        dayOnly: false,
        name: e.name || 'Celebration',
        mlTitle: e.mlTitle || 'കുടുംബ ആഘോഷം',
        emoji: e.emoji || '🎉',
        imageUrl: (window.FTCelebrations && window.FTCelebrations.getCelebrationImage && window.FTCelebrations.getCelebrationImage(e.celebrationId || e.id)) || e.imageUrl || (window.FTEventArtwork && window.FTEventArtwork.imageFor(e)) || '',
        theme: e.theme || e.celebrationTheme || 'festive',
        greeting: e.celebrationGreeting || e.greeting || '',
        description: e.description || '',
        wishesTemplates: Array.isArray(e.wishesTemplates) && e.wishesTemplates.length ? e.wishesTemplates : null
      };
    }

    const folks = (e.folks && e.folks.length ? e.folks : [person(e.memberId)]).filter(Boolean);
    const p = folks[0] || {};
    const year = e.date instanceof Date ? e.date.getFullYear() : new Date().getFullYear();
    let big = '', label = '';
    const by = (v) => { const x = parseD(v); return x ? x.y : 0; };
    if (kind === 'birthday') { const b = by(p.birth); if (b && year - b > 0) { big = String(year - b); label = e.days > 0 ? `Turning ${year - b}` : `${year - b} years young · ${year - b} വയസ്സ്`; } else label = 'Another year of blessings'; }
    else if (kind === 'wedding') { const b = by(p.weddingDate); if (b && year - b > 0) { big = String(year - b); label = `${year - b} years together`; } }
    else if (kind === 'death') { const b = by(p.death); if (b && year - b > 0) { big = String(year - b); label = `${year - b} years of remembrance`; } }
    else if (kind === 'memorial') { label = 'Birth remembrance · ജന്മദിന സ്മരണ'; }
    else { label = e.member || 'Family Event'; }

    const father = person(p.father), mother = person(p.mother), spouse = person(p.spouse);
    const chips = [];
    if (p.nickname) chips.push(['Known as', p.nickname]);
    if (p.relationship || p.relation) chips.push(['Relation', p.relationship || p.relation]);
    if (father) chips.push(['Father', father.name]);
    if (mother) chips.push(['Mother', mother.name]);
    if (spouse && kind !== 'wedding') chips.push(['Spouse', spouse.name]);
    const bx = parseD(p.birth);
    const dayOnly = kind === 'birthday' && bx && !(year - bx.y > 0);
    const dob = kind === 'birthday'
      ? (dayOnly ? `${bx.d} ${MONTHS[bx.m - 1]} (birth year not added)` : fmtDate(p.birth))
      : kind === 'wedding'
        ? fmtDate(p.weddingDate)
        : kind === 'death'
          ? fmtDate(p.death)
          : kind === 'memorial'
            ? fmtDate(p.birth)
            : fmtDate(e.date);
    return {
      folks, p, kind, big, label, chips, dob, dayOnly,
      name: folks.map((f) => f.name).join(' & ') || e.member || e.name || 'Family Member'
    };
  }

  function wishCard(w) {
    const a = person(w.memberId2) || (typeof people !== 'undefined' ? people : []).find((q) => String(q.name).trim().toLowerCase() === String(w.name).trim().toLowerCase());
    return `<div class="bd-wish"><div class="bd-wa">${face(a || { name: w.name }, 'bd-wface')}</div><div><b>${esc(w.name)}</b><p>${esc(w.text)}</p></div></div>`;
  }

  function render() {
    const e = list[idx], d = details(e);
    const T = TXT[d.kind] || TXT.birthday;
    const isCel = d.kind === 'celebration';
    const isMemorial = d.kind === 'death' || d.kind === 'memorial';

    if (isCel && d.theme) root.setAttribute('data-theme-cel', d.theme);
    else root.removeAttribute('data-theme-cel');

    const celId = e.celebrationId || '';
    const yearVal = e.date instanceof Date ? e.date.getFullYear() : new Date().getFullYear();
    const idSeed = celId || e.id || d.p.id || d.name || 'family';
    const seed = hash(idSeed + '|' + yearVal);
    const soon = Number(e.days) > 0;
    const wishKey = String(idSeed) + ':' + yearVal + ':' + d.kind;
    const ws = wishesAll().filter((w) => w.key === wishKey);

    const frame = isCel
      ? (d.imageUrl ? `<div class="ft-cel-emoji-medallion" style="position:relative;overflow:hidden;padding:0"><img data-ft-celebration-photo src="${esc(d.imageUrl)}" alt="${esc(d.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit"><span style="position:absolute;right:6px;bottom:4px;font-size:26px">${esc(d.emoji)}</span></div>` : `<div class="ft-cel-emoji-medallion">${esc(d.emoji)}</div>`)
      : (d.folks.length > 1
        ? `<div class="bd-pair">${d.folks.map((f) => `<div class="bd-frame small"><div class="bd-ring"></div>${face(f, 'bd-photo')}</div>`).join('<span class="bd-heart">♥</span>')}</div>`
        : `<div class="bd-frame"><div class="bd-ring"></div>${face(d.p, 'bd-photo')}<i class="bd-spark s1"></i><i class="bd-spark s2"></i><i class="bd-spark s3"></i></div>`);

    const headingText = isCel ? String(e.shortTitle || e.name || T.title).toUpperCase() : (d.kind === 'birthday' || d.kind === 'wedding' ? T.title : T.title);
    const subText = soon
      ? ('In ' + e.days + ' day' + (e.days > 1 ? 's' : '') + ' · ' + esc(isCel ? (d.mlTitle || '') : (d.kind === 'birthday' ? 'ജന്മദിനം' : T.sub)))
      : (isCel ? esc(d.mlTitle || T.sub) : T.sub);

    const quickList = isCel && d.wishesTemplates ? d.wishesTemplates : (isCel ? ['Eid Mubarak! 🌙', 'Happy Celebration! 🎉', 'എല്ലാവർക്കും ആശംസകൾ ❤️', 'God bless our family 🙏'] : QUICK);
    const wishEn = isCel && d.greeting ? d.greeting : T.en[seed % T.en.length];
    const wishMl = isCel && d.description ? d.description : T.ml[seed % T.ml.length];

    // Music button visibility + tune bar
    const mb = root.querySelector('.bd-music');
    if (mb) mb.style.display = isMemorial ? 'none' : '';

    let tuneBarHtml = '';
    if (!isMemorial && window.FTMusic) {
      const mState = window.FTMusic.getState();
      const tunes = isCel ? window.FTMusic.CELEBRATION_TUNES : window.FTMusic.BIRTHDAY_TUNES;
      const curTune = isCel ? mState.celebrationTuneId : mState.birthdayTuneId;
      tuneBarHtml = `<div class="ft-tune-bar"><span>🎵 Melody:</span><select id="ftTuneSelect" data-ft-read="1">${tunes.map((t) => `<option value="${esc(t.id)}"${t.id === curTune ? ' selected' : ''}>${esc(t.label)}</option>`).join('')}</select></div>`;
    }

    // Moon-sighting / custom date controls for Islamic or lunar festivals
    let lunarHtml = '';
    if ((e.isLunar || e.isIslamic) && celId && window.FTCelebrations) {
      const curIso = window.FTCelebrations.toIsoDateString(e.date instanceof Date ? e.date : new Date());
      lunarHtml = `<div class="ft-lunar-ctl" style="justify-content:center;margin:10px auto;">
        <span style="font-size:12px;opacity:.9;">🌙 Moon-sighting / Date:</span>
        <button type="button" class="secondary" data-cel-shift="-1" data-ft-write="1">-1 Day</button>
        <button type="button" class="secondary" data-cel-shift="1" data-ft-write="1">+1 Day</button>
        <input type="date" id="ftCelCustomDate" value="${esc(curIso)}" data-cal-only="1" data-ft-write="1" title="Pick custom date">
        ${e.isCustomDate ? '<button type="button" class="secondary" data-cel-reset="1" data-ft-write="1">Reset</button>' : ''}
      </div>`;
    }

    const introArt = isMemorial
      ? memorialSvg
      : (isCel ? (d.imageUrl ? `<div class="ft-cel-emoji-medallion" style="position:relative;overflow:hidden;width:140px;height:140px;padding:0"><img data-ft-celebration-photo src="${esc(d.imageUrl)}" alt="${esc(d.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit"><span style="position:absolute;right:6px;bottom:4px;font-size:26px">${esc(d.emoji)}</span></div>` : `<div class="ft-cel-emoji-medallion" style="width:140px;height:140px;font-size:74px;">${esc(d.emoji)}</div>`) : cakeSvg(d.kind === 'birthday' && d.big ? Math.min(5, Math.max(1, Math.ceil(+d.big / 10))) : 3));
    const introHint = soon ? '' : (isMemorial ? 'Tap to light the lamp' : (isCel ? 'Tap to celebrate with the family' : 'Tap the cake to blow the candles'));

    const savedName = localStorage.getItem('ftWisherName') || '';
    const stage = root.querySelector('.bd-scroll');
    stage.innerHTML = `
     <div class="bd-intro"><div class="bd-cakebox">${introArt}</div><div class="bd-hint">${introHint}</div></div>
     <div class="bd-main">
      ${frame}
      <h1 class="bd-title">${soon ? 'COMING SOON' : (() => { let n = 0; return headingText.split(' ').map((w) => `<span class="bd-w">${w.split('').map((c) => `<span style="--i:${n++}">${esc(c)}</span>`).join('')}</span>`).join(' '); })()}</h1>
      <div class="bd-ml">${subText}</div>
      <h2 class="bd-name">${esc(d.name)}</h2>
      ${d.big ? `<div class="bd-age"><b>${esc(d.big)}</b><span>${esc(d.label)}</span></div>` : `<div class="bd-age nodob"><span>${isCel ? esc(d.label) : (d.kind === 'birthday' ? 'Birth year not added yet' : esc(d.label || 'A day to remember'))}</span></div>`}
      ${d.dob ? `<div class="bd-dob">${isCel ? 'Date' : (d.kind === 'birthday' ? (d.dayOnly ? 'Birthday' : 'Born') : d.kind === 'wedding' ? 'Married' : d.kind === 'death' ? 'Passed away' : d.kind === 'memorial' ? 'Birth date' : 'Date')} · ${esc(d.dob)}${e.isCustomDate ? ' (Custom)' : ''}</div>` : ''}
      ${lunarHtml}
      ${d.chips.length ? `<div class="bd-chips">${d.chips.map((c) => `<span><small>${esc(c[0])}</small>${esc(c[1])}</span>`).join('')}</div>` : ''}
      ${tuneBarHtml}
      <div class="bd-wishes-txt"><p class="en">${esc(wishEn)}</p><p class="ml">${esc(wishMl)}</p></div>
      <section class="ft-card-studio">
        <h4>🎴 1080×1350 Greeting Card Studio</h4>
        ${(d.kind === 'birthday' || d.kind === 'wedding') ? `<div class="ft-greeting-card-editor" style="margin:10px 0;padding:12px;border:1px solid #c99d43;border-radius:12px;text-align:left"><b>🎨 Greeting Card Edit · ആശംസാകാർഡ് തിരുത്തുക</b><label style="display:block;margin-top:10px;font-size:13px">Card photo മാത്രം മാറ്റുക · Change card photo only<input type="file" id="ftCardOnlyPhoto" accept="image/*" style="display:block;width:100%;margin-top:5px"></label><small id="ftCardOnlyPhotoStatus" role="status"></small><label style="display:block;margin-top:10px;font-size:13px">English wishes<textarea id="ftCardWishEn" rows="3" maxlength="500" style="display:block;width:100%;box-sizing:border-box;margin-top:4px">${esc(wishEn)}</textarea></label><label style="display:block;margin-top:10px;font-size:13px">മലയാളം ആശംസകൾ<textarea id="ftCardWishMl" rows="3" maxlength="500" style="display:block;width:100%;box-sizing:border-box;margin-top:4px">${esc(wishMl)}</textarea></label></div>` : ''}
        <img id="ftCardPreviewImg" class="ft-card-preview" alt="Greeting Card Preview" style="display:none">
        <div class="ft-card-actions">
          <button type="button" class="secondary" id="ftCardPreviewBtn" data-ft-read="1">🖼️ Preview Card</button>
          <button type="button" class="gold" id="ftCardDownloadBtn" data-ft-read="1">⬇ Download PNG</button>
          <button type="button" class="secondary" id="ftCardShareBtn" data-ft-read="1">↗ Share Card</button>
          <button type="button" class="gold" id="ftCardVideoDownloadBtn" data-ft-read="1">🎵 Download Music Video</button>
          <button type="button" class="secondary" id="ftCardVideoShareBtn" data-ft-read="1">🎬 Share Music Video</button>
        </div>
      </section>
      <section class="bd-fam" ${isMemorial ? 'style="display:none"' : ''}><h3>Made special by family</h3><div class="bd-wlist">${ws.length ? ws.map(wishCard).join('') : '<p class="bd-empty">Be the first to send a wish.</p>'}</div>
       <div class="bd-quick">${quickList.map((q) => `<button type="button" class="bd-q">${esc(q)}</button>`).join('')}</div>
       <input class="bd-in" id="bdName" maxlength="40" placeholder="Your name" value="${esc(savedName)}" autocomplete="off">
       <textarea class="bd-in" id="bdMsg" maxlength="240" rows="3" placeholder="Write your wish..."></textarea>
       <button type="button" class="bd-send" id="bdSend" disabled>Send wish</button></section>
      ${list.length > 1 ? `<div class="bd-pager"><button type="button" data-d="-1" aria-label="Previous">‹</button><span>${idx + 1} / ${list.length}</span><button type="button" data-d="1" aria-label="Next">›</button></div>` : ''}
     </div>`;

    if (isCel && window.FTEventArtwork && window.FTEventArtwork.resolveImageFor) {
      const activeEvent = e;
      window.FTEventArtwork.resolveImageFor(e).then(function(url) {
        if (!url || !root || !root.isConnected || list[idx] !== activeEvent) return;
        d.imageUrl = url; activeEvent.imageUrl = url;
        stage.querySelectorAll('[data-ft-celebration-photo]').forEach(function(img) { img.src = url; });
      }).catch(function(err) { console.warn('Celebration image lookup failed:', err); });
    }
    const wishPhotoInput = stage.querySelector('#ftWishPhotoInput');
     const wishPhotoReset = stage.querySelector('#ftWishPhotoReset');
     const wishPhotoStatus = stage.querySelector('#ftWishPhotoStatus');
     async function saveWishPhoto(data) {
       if (!window.FTCelebrations || !e.celebrationId) return;
       if (wishPhotoStatus) wishPhotoStatus.textContent = 'ചിത്രം സേവ് ചെയ്യുന്നു…';
       try {
         const ok = await window.FTCelebrations.setCelebrationImage(e.celebrationId, data || '');
         if (!ok) throw new Error('save failed');
         d.imageUrl = data || (window.FTEventArtwork && window.FTEventArtwork.imageFor(e)) || '';
         e.imageUrl = d.imageUrl;
         render();
       } catch (err) {
         if (wishPhotoStatus) wishPhotoStatus.textContent = 'സേവ് ആയില്ല. വീണ്ടും ശ്രമിക്കുക.';
       }
     }
     if (wishPhotoInput) wishPhotoInput.addEventListener('change', function () {
       const file = wishPhotoInput.files && wishPhotoInput.files[0];
       if (!file) return;
       if (String(file.type || '').indexOf('image/') !== 0) { if (wishPhotoStatus) wishPhotoStatus.textContent = 'Image file മാത്രം തിരഞ്ഞെടുക്കുക.'; return; }
       if (file.size > 15 * 1024 * 1024) { if (wishPhotoStatus) wishPhotoStatus.textContent = '15 MB-ൽ താഴെയുള്ള ചിത്രം തിരഞ്ഞെടുക്കുക.'; return; }
       const reader = new FileReader();
       reader.onload = function () {
         const img = new Image();
         img.onload = function () {
           const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
           const canvas = document.createElement('canvas');
           canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale));
           canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
           saveWishPhoto(canvas.toDataURL('image/jpeg', 0.84));
         };
         img.onerror = function () { if (wishPhotoStatus) wishPhotoStatus.textContent = 'ചിത്രം തുറക്കാൻ കഴിഞ്ഞില്ല.'; };
         img.src = reader.result;
       };
       reader.readAsDataURL(file);
     });
     if (wishPhotoReset) wishPhotoReset.addEventListener('click', function () { if (confirm('ഈ Wish-ന്റെ പഴയ default ചിത്രം തിരികെ വെക്കട്ടേ?')) saveWishPhoto(''); });
     const bi = stage.querySelector('.bd-intro');
    root.classList.remove('lit', 'revealed');
    stage.scrollTop = 0;
    const reveal = () => {
      if (!root || root.classList.contains('revealed') || !root.isConnected) return;
      root.classList.add('revealed');
      root.classList.remove('lit');
      fireworks();
      confetti(70);
      setTimeout(() => confetti(40), 1400);
    };
    const light = () => { if (root) root.classList.add('lit'); };
    timers.push(setTimeout(light, soon ? 99999 : 1500));
    if (soon) {
      root.classList.add('revealed');
    } else {
      timers.push(setTimeout(reveal, 4600));
      const cake = bi.querySelector('.bd-cakebox');
      if (cake) cake.onclick = () => { if (!root.classList.contains('lit')) light(); setTimeout(reveal, 500); };
    }

    const nm = stage.querySelector('#bdName'), msg = stage.querySelector('#bdMsg'), send = stage.querySelector('#bdSend');
    const chk = () => { send.disabled = !(nm.value.trim() && msg.value.trim()); };
    nm.oninput = msg.oninput = chk; chk();
    stage.querySelectorAll('.bd-q').forEach((b) => { b.onclick = () => { msg.value = b.textContent; chk(); msg.focus(); }; });
    send.onclick = () => {
      const w = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), key: wishKey, name: nm.value.trim().slice(0, 40), text: msg.value.trim().slice(0, 240), ts: Date.now() };
      try { localStorage.setItem('ftWisherName', w.name); const all = wishesAll(); all.push(w); localStorage.setItem(WK, JSON.stringify(all)); } catch (er) { return; }
      const l = stage.querySelector('.bd-wlist'); const em = l.querySelector('.bd-empty'); if (em) em.remove();
      l.insertAdjacentHTML('beforeend', wishCard(w)); l.lastElementChild.classList.add('new');
      msg.value = ''; chk(); burst(innerWidth / 2, innerHeight * .6, 36, GOLD); l.lastElementChild.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    // Tune switcher
    const tuneSel = stage.querySelector('#ftTuneSelect');
    if (tuneSel && window.FTMusic) {
      tuneSel.onchange = () => {
        const val = tuneSel.value;
        const previewKey = String(idSeed);
        if (isCel) {
          window.FTMusic.setCelebrationTune(val, { previewEventId: previewKey, loop: true, celebrationTheme: d.theme });
        } else {
          window.FTMusic.setBirthdayTune(val, { previewEventId: previewKey, loop: true });
        }
      };
    }

    // Lunar / Islamic date controls inside Celebrate modal
    const refreshAfterDateEdit = () => {
      if (!window.FTCelebrations || !celId) return;
      const def = window.FTCelebrations.getCelebrationDefById(celId);
      if (def) {
        const resolved = window.FTCelebrations.resolveCelebrationDate(def, window.FTCelebrations.getPrefs(), new Date());
        e.date = resolved.date;
        e.isCustomDate = resolved.isCustomDate;
        const a0 = new Date(); a0.setHours(0, 0, 0, 0);
        const b0 = new Date(resolved.date.getFullYear(), resolved.date.getMonth(), resolved.date.getDate());
        e.days = Math.round((b0 - a0) / 86400000);
      }
      if (typeof window.renderUpcomingEvents === 'function') window.renderUpcomingEvents();
      if (typeof window.ftRefreshTreeBanner === 'function') window.ftRefreshTreeBanner();
      clearTimers();
      render();
    };
    stage.querySelectorAll('[data-cel-shift]').forEach((b) => {
      b.onclick = () => {
        if (!window.FTCelebrations || !celId) return;
        window.FTCelebrations.shiftCelebrationDateByDays(celId, Number(b.dataset.celShift));
        refreshAfterDateEdit();
      };
    });
    const customDateIn = stage.querySelector('#ftCelCustomDate');
    if (customDateIn) {
      customDateIn.onchange = () => {
        if (!window.FTCelebrations || !celId || !customDateIn.value) return;
        window.FTCelebrations.setCelebrationCustomDate(celId, customDateIn.value);
        refreshAfterDateEdit();
      };
    }
    const resetDateBtn = stage.querySelector('[data-cel-reset]');
    if (resetDateBtn) {
      resetDateBtn.onclick = () => {
        if (!window.FTCelebrations || !celId) return;
        window.FTCelebrations.setCelebrationCustomDate(celId, '');
        refreshAfterDateEdit();
      };
    }

    // Card Studio wiring
    // These edits are temporary card-only values; never write to member/profile records.
    let cardOnlyPhotoData = '';
    const cardWishEn = stage.querySelector('#ftCardWishEn');
    const cardWishMl = stage.querySelector('#ftCardWishMl');
    const generatedWishEn = stage.querySelector('.bd-wishes-txt .en');
    const generatedWishMl = stage.querySelector('.bd-wishes-txt .ml');
    // Keep the generated greeting text above the editor in sync while typing.
    if (cardWishEn && generatedWishEn) cardWishEn.oninput = () => { generatedWishEn.textContent = cardWishEn.value; };
    if (cardWishMl && generatedWishMl) cardWishMl.oninput = () => { generatedWishMl.textContent = cardWishMl.value; };
    const cardPhotoInput = stage.querySelector('#ftCardOnlyPhoto');
    const cardPhotoStatus = stage.querySelector('#ftCardOnlyPhotoStatus');
    if (cardPhotoInput) cardPhotoInput.onchange = () => {
      const file = cardPhotoInput.files && cardPhotoInput.files[0];
      if (!file) return;
      if (!/^image\\//i.test(file.type)) { if (cardPhotoStatus) cardPhotoStatus.textContent = 'Please choose an image file.'; return; }
      const reader = new FileReader();
      reader.onload = () => { cardOnlyPhotoData = String(reader.result || ''); if (cardPhotoStatus) cardPhotoStatus.textContent = 'ഈ Greeting Card-ൽ മാത്രം ചിത്രം മാറ്റി.'; };
      reader.onerror = () => { if (cardPhotoStatus) cardPhotoStatus.textContent = 'Could not read this image.'; };
      reader.readAsDataURL(file);
    };
    const cardParams = () => ({
      event: Object.assign({}, e, { kind: d.kind, name: d.name, member: d.name }),
      cardKind: d.kind,
      cardTitle: d.kind === 'birthday' ? 'HAPPY BIRTHDAY' : d.kind === 'wedding' ? 'HAPPY ANNIVERSARY' : T.title,
      cardMember: d.name || '',
      message: cardWishEn ? cardWishEn.value.trim() : ((msg && msg.value.trim()) || wishEn || ''),
      messageMl: cardWishMl ? cardWishMl.value.trim() : (wishMl || T.ml[0] || ''),
      photoDataUrl: cardOnlyPhotoData,
      senderName: (nm && nm.value.trim()) || ''
    });
    const pvBtn = stage.querySelector('#ftCardPreviewBtn');
    const dlBtn = stage.querySelector('#ftCardDownloadBtn');
    const shBtn = stage.querySelector('#ftCardShareBtn');
    const videoDlBtn = stage.querySelector('#ftCardVideoDownloadBtn');
    const videoShBtn = stage.querySelector('#ftCardVideoShareBtn');
    const pvImg = stage.querySelector('#ftCardPreviewImg');
    if (pvBtn && window.FTGreetingCard) {
      pvBtn.onclick = async () => {
        pvBtn.disabled = true; pvBtn.textContent = 'Generating…';
        try {
          const res = await window.FTGreetingCard.renderPng(cardParams());
          pvImg.src = res.dataUrl; pvImg.style.display = 'block';
        } catch (err) { alert(err.message || 'Could not preview card.'); }
        finally { pvBtn.disabled = false; pvBtn.textContent = '🖼️ Preview Card'; }
      };
    }
    if (dlBtn && window.FTGreetingCard) {
      dlBtn.onclick = async () => {
        dlBtn.disabled = true; dlBtn.textContent = 'Preparing PNG…';
        try {
          const res = await window.FTGreetingCard.downloadPng(cardParams());
          if (res && res.dataUrl) { pvImg.src = res.dataUrl; pvImg.style.display = 'block'; }
        } catch (err) { alert(err.message || 'Could not download card.'); }
        finally { dlBtn.disabled = false; dlBtn.textContent = '⬇ Download PNG'; }
      };
    }
    if (shBtn && window.FTGreetingCard) {
      shBtn.onclick = async () => {
        shBtn.disabled = true; shBtn.textContent = 'Sharing…';
        try { await window.FTGreetingCard.sharePng(cardParams()); }
        catch (err) { alert(err.message || 'Could not share card.'); }
        finally { shBtn.disabled = false; shBtn.textContent = '↗ Share Card'; }
      };
    }
    if (videoDlBtn && window.FTGreetingCard) {
      videoDlBtn.onclick = async () => {
        videoDlBtn.disabled = true; videoDlBtn.textContent = 'Recording 15 sec…';
        try { await window.FTGreetingCard.downloadVideo(cardParams()); }
        catch (err) { alert(err.message || 'Could not create music video.'); }
        finally { videoDlBtn.disabled = false; videoDlBtn.textContent = '🎵 Download Music Video'; }
      };
    }
    if (videoShBtn && window.FTGreetingCard) {
      let preparedGreetingVideo = null;
      videoShBtn.onclick = async () => {
        if (!preparedGreetingVideo) {
          videoShBtn.disabled = true; videoShBtn.textContent = 'Recording 15 sec…';
          try {
            preparedGreetingVideo = await window.FTGreetingCard.prepareVideoForShare(cardParams());
            videoShBtn.textContent = '👆 Tap again to Share Video';
          } catch (err) {
            preparedGreetingVideo = null;
            alert(err.message || 'Could not prepare music video.');
            videoShBtn.textContent = '🎬 Share Music Video';
          } finally { videoShBtn.disabled = false; }
          return;
        }
        // Second, direct tap: invoke Web Share synchronously during this user gesture.
        try {
          await window.FTGreetingCard.sharePreparedVideo(preparedGreetingVideo, cardParams());
          preparedGreetingVideo = null;
          videoShBtn.textContent = '🎬 Share Music Video';
        } catch (err) {
          if (err && err.name === 'AbortError') {
            videoShBtn.textContent = '👆 Tap again to Share Video';
          } else {
            alert(err.message || 'Could not share music video.');
            try { window.FTGreetingCard.downloadPreparedVideo(preparedGreetingVideo); preparedGreetingVideo = null; videoShBtn.textContent = '🎬 Share Music Video'; }
            catch (_) { videoShBtn.textContent = '👆 Tap again to Share Video'; }
          }
        }
      };
    }

    stage.querySelectorAll('.bd-pager button').forEach((b) => {
      b.onclick = () => {
        idx = (idx + Number(b.dataset.d) + list.length) % list.length;
        clearTimers();
        render();
        setMusic(musicOn, false);
      };
    });
  }

  function clearTimers() { timers.forEach(clearTimeout); timers = []; parts.length = 0; }
  function close(fromPop) {
    if (!root) return;
    clearTimers();
    cancelAnimationFrame(raf);
    if (musicUnsub) { musicUnsub(); musicUnsub = null; }
    setMusic(false, false);
    const r = root; root = null; r.classList.add('out');
    setTimeout(() => r.remove(), 380);
    document.body.classList.remove('bd-open');
    if (pushed && !fromPop) { pushed = false; try { history.back(); } catch (e) { } }
    pushed = false;
  }
  function open(events, i) {
    if (root || !events || !events.length) return;
    list = events.slice(); idx = Math.max(0, i || 0); parts = [];
    root = document.createElement('div'); root.id = 'bdayPage'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    root.innerHTML = `<div class="bd-bg"></div><div class="bd-stars">${stars()}</div><div class="bd-balloons">${balloons()}</div><canvas class="bd-cv"></canvas>
      <button type="button" class="bd-back"><b>←</b> Back to Family Tree</button><button type="button" class="bd-music" aria-pressed="false"><b>🔇</b><span>Music off</span></button><div class="bd-scroll"></div>`;
    document.body.appendChild(root); document.body.classList.add('bd-open');
    root.querySelector('.bd-back').onclick = () => close();
    root.querySelector('.bd-music').onclick = () => setMusic(!musicOn, true);
    if (window.FTMusic) {
      musicUnsub = window.FTMusic.subscribe(() => syncMusicButton(false));
    }
    try { history.pushState({ bday: 1 }, ''); pushed = true; } catch (e) { }
    render(); fxLoop();
    const memorial = (list[idx] && (list[idx].kind === 'death' || list[idx].kind === 'memorial'));
    if (!memorial) setMusic(true, false);
    const amb = setInterval(() => { if (!root) return clearInterval(amb); if (Math.random() < (lowEnd ? .35 : .8)) dust(); }, 160);
  }
  window.addEventListener('popstate', () => { if (root) close(true); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root) close(); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-bd]'); if (!t) return;
    const src = window.__bdEvents || {}; const arr = src[t.dataset.bd.split(':')[0]] || []; const i = Number(t.dataset.bd.split(':')[1]) || 0; const clicked = arr[i]; if (!clicked) return;
    const same = arr.filter((x) => (x.kind || '') === (clicked.kind || '') && x.days === clicked.days);
    open(same, Math.max(0, same.indexOf(clicked)));
  });
  window.FTCelebrate = { open, close };
})();

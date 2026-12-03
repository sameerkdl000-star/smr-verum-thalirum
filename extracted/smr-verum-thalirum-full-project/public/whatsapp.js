/* VERUM THALIRUM WhatsApp helpers.
   Admin-reviewed sharing only: this opens WhatsApp's share composer and never auto-sends. */
(function () {
  'use strict';
  const GROUP_URL = 'https://chat.whatsapp.com/H9huYxIQfIPLOqNKfNzcga?s=sh&p=a&iam=2';
  const isAdmin = () => window.FT_ROLE === 'admin';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const eventsNow = () => { const src = window.__bdEvents || {}; const listed = [].concat(src.t || [], src.s || []); if (listed.length) return listed; if (Array.isArray(window.__ftRenderedUpcomingEvents)) return window.__ftRenderedUpcomingEvents; if (typeof window.allUpcomingEvents === 'function') { try { return window.allUpcomingEvents().filter(e => e.days >= 0 && e.days <= 30); } catch (_) {} } return []; };
  const eventName = e => e.kind === 'celebration' ? (e.name || 'Family Celebration') : (e.member || e.name || 'Family Member');
  const kindOf = e => e.kind || (e.name === 'Birthday' ? 'birthday' : e.name === 'Wedding Anniversary' ? 'wedding' : e.name === 'Death Anniversary' ? 'death' : 'custom');
  const wishFor = e => {
    const k = kindOf(e), name = eventName(e);
    if (k === 'birthday') return '🎂 ജന്മദിനാശംസകൾ, ' + name + '!\nസന്തോഷവും ആരോഗ്യവും ഐശ്വര്യവും നിറഞ്ഞ ഒരു വർഷം ആശംസിക്കുന്നു.\n\n🎂 Happy Birthday, ' + name + '!\nWishing you a wonderful year filled with happiness, good health and blessings.';
    if (k === 'wedding') return '💐 വിവാഹ വാർഷികാശംസകൾ ' + name + '!\nസ്നേഹവും സന്തോഷവും നിറഞ്ഞ ഒരുപാട് വർഷങ്ങൾ ഇനിയും ഒന്നിച്ച് മുന്നോട്ട് പോകട്ടെ.\n\n💐 Happy Anniversary, ' + name + '!\nWishing you both many more years of love, happiness and togetherness.';
    if (k === 'death') return '🕊️ ' + name + 'യെ സ്നേഹത്തോടെ സ്മരിക്കുന്നു.\nഓർമ്മകൾ എന്നും നമ്മുടെ കുടുംബഹൃദയങ്ങളിൽ നിലനിൽക്കട്ടെ.\n\n🕊️ Remembering ' + name + ' with love and respect.\nTheir memories will always remain in our family hearts.';
    if (k === 'celebration') return '🌙 ' + (e.mlTitle || e.name || 'കുടുംബ ആഘോഷം') + ' ആശംസകൾ!\nഎല്ലാ കുടുംബാംഗങ്ങൾക്കും സന്തോഷവും സമാധാനവും നിറയട്ടെ.\n\n🌙 Best wishes for ' + (e.name || 'our family celebration') + '!\nWishing peace, happiness and blessings to our entire family.';
    return '❤️ കുടുംബത്തിലെ ഈ വിശേഷദിനത്തിൽ ഹൃദയം നിറഞ്ഞ ആശംസകൾ!\n\n❤️ Warm wishes to our family on this special occasion!';
  };
  const waShare = message => window.open('https://wa.me/?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
  const css = document.createElement('style');
  css.textContent = '#vtWaAdmin{position:fixed;right:12px;bottom:174px;z-index:99990;border:0;border-radius:24px;padding:10px 15px;background:#146b45;color:#fff;font-weight:800;box-shadow:0 4px 16px #0003}#vtWaOverlay{position:fixed;inset:0;z-index:100010;background:#061b12bb;display:flex;align-items:center;justify-content:center;padding:14px;font:14px system-ui,sans-serif}#vtWaPanel{width:min(94vw,560px);max-height:88vh;overflow:auto;background:#fff;color:#203027;border-radius:18px;padding:18px;box-shadow:0 18px 50px #0005}#vtWaPanel h2{margin:0 0 8px;color:#145b3b}#vtWaPanel label{display:block;font-weight:700;margin:12px 0 5px}#vtWaPanel select,#vtWaPanel textarea{width:100%;box-sizing:border-box;border:1px solid #cbd8ce;border-radius:10px;padding:10px;font:inherit;background:#fff;color:#203027}#vtWaPanel textarea{min-height:180px;resize:vertical;line-height:1.55}#vtWaPanel .vt-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}#vtWaPanel button,#vtInviteBtn{border:0;border-radius:10px;padding:10px 13px;font-weight:700;cursor:pointer}#vtWaPanel .vt-primary{background:#146b45;color:#fff}#vtWaPanel .vt-secondary{background:#edf2ed;color:#263b2e}#vtWaPanel .vt-note{font-size:12px;color:#617166;line-height:1.5}#vtInviteBtn{background:#146b45;color:#fff;margin-right:auto}@media(max-width:480px){#vtWaAdmin{bottom:160px;right:8px;padding:9px 12px}}';
  document.head.appendChild(css);

  function openAdminPanel() {
    if (!isAdmin()) return;
    const events = eventsNow(), overlay = document.createElement('div');
    overlay.id = 'vtWaOverlay';
    let opts = events.map((e,i) => '<option value="' + i + '">' + esc(e.emoji || '🎉') + ' ' + esc(eventName(e)) + ' · ' + esc(e.name || e.mlTitle || kindOf(e)) + '</option>').join('');
    if (!opts) opts = '<option value="">No upcoming events found</option>';
    overlay.innerHTML = '<section id="vtWaPanel" role="dialog" aria-modal="true" aria-label="Celebration Manager">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h2>🎉 Celebration Manager</h2><button type="button" class="vt-secondary" data-close>✕</button></div>' +
      '<p class="vt-note">VERUM THALIRUM · Malayalam + English wishes. Review the message before sharing. WhatsApp opens its share composer; nothing is sent automatically.</p>' +
      '<label for="vtWaEvent">Family event</label><select id="vtWaEvent">' + opts + '</select>' +
      '<label for="vtWaMessage">Wish message (editable)</label><textarea id="vtWaMessage">' + esc(events.length ? wishFor(events[0]) : '❤️ കുടുംബത്തിലെ എല്ലാവർക്കും ഹൃദയം നിറഞ്ഞ ആശംസകൾ!\n\n❤️ Warm wishes to everyone in our family!') + '</textarea>' +
      '<div class="vt-actions"><button type="button" class="vt-secondary" data-refresh>Prepare Wish</button><button type="button" class="vt-primary" data-share>↗ Share via WhatsApp</button></div>' +
      '<hr style="border:0;border-top:1px solid #e1e9e2;margin:16px 0"><h3 style="margin:0 0 6px">VERUM THALIRUM Group</h3>' +
      '<p class="vt-note">Send the group invitation to a newly added family member. They can choose whether to join.</p>' +
      '<div class="vt-actions"><button type="button" class="vt-primary" data-group>Open Group Invite</button><button type="button" class="vt-secondary" data-copy>Copy Invite Link</button></div></section>';
    document.body.appendChild(overlay);
    const select = overlay.querySelector('#vtWaEvent'), message = overlay.querySelector('#vtWaMessage');
    // Remember the last generated template so Prepare Wish never destroys an admin's manual edits.
    let lastPreparedMessage = message.value;
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-close]')) overlay.remove();
      if (e.target.closest('[data-refresh]')) {
        const ev = events[Number(select.value)];
        if (ev && message.value === lastPreparedMessage) {
          lastPreparedMessage = wishFor(ev);
          message.value = lastPreparedMessage;
        }
      }
      if (e.target.closest('[data-share]')) waShare(message.value.trim());
      if (e.target.closest('[data-group]')) window.open(GROUP_URL, '_blank', 'noopener,noreferrer');
      if (e.target.closest('[data-copy]')) {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(GROUP_URL).then(() => alert('Group invite link copied.')).catch(() => prompt('Copy this group invite link:', GROUP_URL));
        else prompt('Copy this group invite link:', GROUP_URL);
      }
    });
    select.addEventListener('change', () => {
      const ev = events[Number(select.value)];
      if (ev) { lastPreparedMessage = wishFor(ev); message.value = lastPreparedMessage; }
    });
  }

  function addMemberInviteButton() {
    const actions = document.querySelector('#memberModal .modal-actions');
    if (!actions || document.getElementById('vtInviteBtn')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'vtInviteBtn'; b.textContent = 'WhatsApp Group Invite';
    b.title = 'Open VERUM THALIRUM group invitation';
    b.addEventListener('click', () => {
      const name = (document.getElementById('name')?.value || '').trim();
      const msg = name ? 'Hello ' + name + ', please join our VERUM THALIRUM family WhatsApp group using this invitation link:\n' + GROUP_URL : 'Please join our VERUM THALIRUM family WhatsApp group:\n' + GROUP_URL;
      waShare(msg);
    });
    actions.insertBefore(b, actions.firstChild);
  }

  function init() {
    if (isAdmin() && !document.getElementById('vtWaAdmin')) {
      const b = document.createElement('button');
      b.type = 'button'; b.id = 'vtWaAdmin'; b.textContent = '💬 WhatsApp Admin';
      b.addEventListener('click', openAdminPanel);
      document.body.appendChild(b);
    }
    addMemberInviteButton();
    const modal = document.getElementById('memberModal');
    if (modal && window.MutationObserver) new MutationObserver(addMemberInviteButton).observe(modal, {childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true}); else init();
})();
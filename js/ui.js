// ELGHOBARY.AG — UI Module
const UI = (() => {
  /* ── TOAST ── */
  function toast(msg, type='info', duration=3000) {
    const c = document.getElementById('toast-container');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    const icons = {success:'✅', error:'❌', info:'🔒'};
    t.innerHTML = `<span>${icons[type]||'ℹ️'}</span><span>${msg}</span>`;
    c.appendChild(t);
    setTimeout(() => { t.style.opacity='0'; t.style.transition='opacity .3s'; setTimeout(()=>t.remove(),300); }, duration);
  }

  /* ── ICONS ── */
  function siteIcon(name) {
    const n = (name||'?').trim();
    return n.charAt(0).toUpperCase();
  }

  /* ── FORMAT DATE ── */
  function fmtDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  }

  /* ── CLIPBOARD + AUTO-CLEAR ── */
  let _clipTimer = null;
  async function copyToClipboard(text, label='Copied') {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label}`, 'success');
      if (_clipTimer) clearTimeout(_clipTimer);
      const delay = 25000;
      _clipTimer = setTimeout(async () => {
        try {
          const cur = await navigator.clipboard.readText();
          if (cur === text) await navigator.clipboard.writeText('');
        } catch {}
        _clipTimer = null;
      }, delay);
    } catch { toast('Copy failed', 'error'); }
  }

  /* ── PASSWORD STRENGTH ── */
  function renderStrength(pw, barEl, labelEl) {
    const s = Generator.strength(pw);
    barEl.className = `strength-bar strength-${s}`;
    labelEl.className = `strength-label ${s}`;
    labelEl.textContent = s.charAt(0).toUpperCase()+s.slice(1);
  }

  /* ── CONFIRM DIALOG ── */
  function confirm({title='Confirm', body='', confirmText='Confirm', danger=false}) {
    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.className = 'modal-overlay';
      ov.innerHTML = `
        <div class="modal" style="max-width:380px">
          <div class="modal-header"><h2>${title}</h2></div>
          <div class="modal-body"><p class="confirm-text">${body}</p></div>
          <div class="modal-footer">
            <button class="btn btn-secondary" id="conf-cancel">Cancel</button>
            <button class="btn ${danger?'btn-danger':'btn-primary'}" id="conf-ok">${confirmText}</button>
          </div>
        </div>`;
      document.body.appendChild(ov);
      const cleanup = (v) => { ov.remove(); resolve(v); };
      ov.querySelector('#conf-cancel').onclick = () => cleanup(false);
      ov.querySelector('#conf-ok').onclick = () => cleanup(true);
      ov.onclick = e => { if(e.target===ov) cleanup(false); };
    });
  }

  /* ── BUILD PASSWORD CARD ── */
  function buildPwCard(entry, {onCopy,onToggleVis,onEdit,onDelete,onFav}={}) {
    const div = document.createElement('div');
    div.className = 'pw-card';
    div.dataset.id = entry.id;
    const fav = entry.favorite;
    const isDemo = entry.isDemo;
    div.innerHTML = `
      <div class="pw-avatar">${siteIcon(entry.name)}</div>
      <div class="pw-info">
        <div class="pw-name">${esc(entry.name)}</div>
        <div class="pw-username">${esc(entry.username)}</div>
        <div class="pw-meta">
          <span class="pw-category">${esc(entry.category)}</span>
          ${isDemo?'<span class="pw-demo-badge">Demo</span>':''}
        </div>
        <div class="pw-password-row">
          <span class="pw-password-val" data-revealed="false">••••••••••</span>
          <button class="action-btn vis-toggle" title="Show/Hide password">👁️</button>
          <button class="action-btn copy-pw" title="Copy password">📋</button>
        </div>
      </div>
      <div class="pw-actions">
        <button class="action-btn fav-btn ${fav?'fav-active':''}" title="${fav?'Unfavorite':'Favorite'}">★</button>
        <button class="action-btn edit-btn" title="Edit">✏️</button>
        <button class="action-btn danger del-btn" title="Delete">🗑️</button>
      </div>`;

    const pwVal = div.querySelector('.pw-password-val');
    div.querySelector('.vis-toggle').onclick = () => {
      const revealed = pwVal.dataset.revealed === 'true';
      if (revealed) { pwVal.textContent='••••••••••'; pwVal.dataset.revealed='false'; }
      else { pwVal.textContent=entry.password; pwVal.dataset.revealed='true'; }
      if (onToggleVis) onToggleVis(entry);
    };
    div.querySelector('.copy-pw').onclick = () => { copyToClipboard(entry.password,'Password copied'); if(onCopy)onCopy(entry); };
    div.querySelector('.fav-btn').onclick = () => { if(onFav) onFav(entry); };
    div.querySelector('.edit-btn').onclick = () => { if(onEdit) onEdit(entry); };
    div.querySelector('.del-btn').onclick = () => { if(onDelete) onDelete(entry); };
    return div;
  }

  /* ── EMPTY STATE ── */
  function emptyState({icon='🔐', title='Empty', body='', btnText='', onBtn=null}={}) {
    const d = document.createElement('div');
    d.className='empty-state';
    d.innerHTML=`<div class="empty-icon">${icon}</div><h3>${title}</h3><p>${body}</p>`;
    if(btnText && onBtn){
      const b=document.createElement('button');
      b.className='btn btn-primary';
      b.textContent=btnText;
      b.onclick=onBtn;
      d.appendChild(b);
    }
    return d;
  }

  /* ── MODAL: ADD / EDIT PASSWORD ── */
  function openPasswordModal({entry=null, defaultCategory='Other', onSave}={}) {
    const isEdit = !!entry;
    const ov = document.createElement('div');
    ov.className='modal-overlay';
    ov.innerHTML=`
      <div class="modal">
        <div class="modal-header">
          <h2>${isEdit?'Edit Password':'Add Password'}</h2>
          <button class="modal-close" id="pw-modal-close">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>Website / App Name *</label>
            <input class="form-control" id="pm-name" placeholder="e.g. Instagram" value="${esc(entry?.name||'')}">
          </div>
          <div class="form-group">
            <label>Username / Email *</label>
            <input class="form-control" id="pm-username" placeholder="e.g. you@email.com" value="${esc(entry?.username||'')}">
          </div>
          <div class="form-group">
            <label>Password *</label>
            <div class="input-wrap">
              <input type="password" id="pm-password" placeholder="Password" value="${esc(entry?.password||'')}">
              <button class="toggle-vis" id="pm-toggle-vis" type="button">👁️</button>
            </div>
            <div style="display:flex;gap:8px;margin-top:6px">
              <button class="btn btn-secondary btn-sm" id="pm-gen">⚡ Generate</button>
              <button class="btn btn-secondary btn-sm" id="pm-copy-pw">📋 Copy</button>
            </div>
            <div style="margin-top:8px"><div class="strength-bar" id="pm-sbar"></div><div class="strength-label" id="pm-slabel"></div></div>
          </div>
          <div class="form-group">
            <label>Website URL</label>
            <input class="form-control" id="pm-url" placeholder="https://..." value="${esc(entry?.url||'')}">
          </div>
          <div class="form-group">
            <label>Category</label>
            <select class="form-control" id="pm-category">
              <option value="Social Media" ${(entry?.category||defaultCategory)==='Social Media'?'selected':''}>Social Media</option>
              <option value="Email" ${(entry?.category||defaultCategory)==='Email'?'selected':''}>Email</option>
              <option value="Other" ${(entry?.category||defaultCategory)==='Other'?'selected':''}>Other</option>
            </select>
          </div>
          <div class="form-group">
            <label>Notes</label>
            <textarea class="form-control" id="pm-notes" placeholder="Optional notes...">${esc(entry?.notes||'')}</textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="pm-cancel">Cancel</button>
          <button class="btn btn-primary" id="pm-save">${isEdit?'Save Changes':'Save Password'}</button>
        </div>
      </div>`;
    document.body.appendChild(ov);

    const pwIn = ov.querySelector('#pm-password');
    const sbar = ov.querySelector('#pm-sbar');
    const slabel = ov.querySelector('#pm-slabel');
    if(entry?.password) renderStrength(entry.password, sbar, slabel);
    pwIn.addEventListener('input', () => renderStrength(pwIn.value, sbar, slabel));

    ov.querySelector('#pm-toggle-vis').onclick = () => {
      pwIn.type = pwIn.type==='password'?'text':'password';
    };
    ov.querySelector('#pm-gen').onclick = () => {
      pwIn.value = Generator.generate();
      pwIn.type='text';
      renderStrength(pwIn.value, sbar, slabel);
    };
    ov.querySelector('#pm-copy-pw').onclick = () => {
      if(pwIn.value) copyToClipboard(pwIn.value,'Password copied');
    };

    const close = () => ov.remove();
    ov.querySelector('#pw-modal-close').onclick = close;
    ov.querySelector('#pm-cancel').onclick = close;
    ov.onclick = e => { if(e.target===ov) close(); };

    ov.querySelector('#pm-save').onclick = async () => {
      const name = ov.querySelector('#pm-name').value.trim();
      const username = ov.querySelector('#pm-username').value.trim();
      const password = pwIn.value.trim();
      if(!name || !username || !password){
        toast('Name, username and password are required','error'); return;
      }
      const data = {
        name, username, password,
        url: ov.querySelector('#pm-url').value.trim(),
        category: ov.querySelector('#pm-category').value,
        notes: ov.querySelector('#pm-notes').value.trim(),
        favorite: entry?.favorite||false
      };
      await onSave(data);
      close();
    };
  }

  /* ── RENDER PASSWORD LIST ── */
  function renderPasswordList(container, entries, handlers, emptyOpts) {
    container.innerHTML='';
    if(!entries.length){
      container.appendChild(emptyState(emptyOpts));
      return;
    }
    entries.forEach(e => container.appendChild(buildPwCard(e, handlers)));
  }

  /* ── ESCAPE HTML ── */
  function esc(str) {
    return String(str||'')
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  return { toast, copyToClipboard, confirm, buildPwCard, emptyState, openPasswordModal, renderPasswordList, renderStrength, fmtDate, esc };
})();

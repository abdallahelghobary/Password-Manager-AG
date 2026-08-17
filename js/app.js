// ELGHOBARY.AG — App Module (Pages & Auto-lock)
const App = (() => {
  let _currentPage = 'dashboard';
  let _autoLockTimer = null;
  let _settings = Storage.loadSettings();

  // ── AUTO-LOCK ──
  function resetAutoLock() {
    clearTimeout(_autoLockTimer);
    const mins = _settings.autoLock;
    if (!mins || mins === 'never') return;
    _autoLockTimer = setTimeout(() => {
      FirebaseService.logout();
      showAuthScreen();
      UI.toast('Vault auto-locked', 'info');
    }, mins * 60 * 1000);
  }

  ['click','keydown','mousemove','touchstart'].forEach(ev =>
    document.addEventListener(ev, resetAutoLock, { passive: true })
  );

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && Vault.isUnlocked()) {
      const mins = _settings.autoLock;
      if (mins && mins !== 'never') resetAutoLock();
    }
  });

  // ── NAVIGATION ──
  function navigate(page) {
    _currentPage = page;
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });
    const content = document.getElementById('content');
    content.innerHTML = '';
    closeSidebarMobile();

    switch (page) {
      case 'dashboard':      renderDashboard(content); break;
      case 'all-passwords':  renderAllPasswords(content); break;
      case 'social-media':   renderCategory(content, 'Social Media'); break;
      case 'favorites':      renderFavorites(content); break;
      case 'generator':      renderGenerator(content); break;
      case 'settings':       renderSettings(content); break;
    }
    resetAutoLock();
  }

  // ── SHARED HANDLERS ──
  function pwHandlers(refreshCb) {
    return {
      onFav: async (entry) => {
        await Vault.toggleFavorite(entry.id);
        refreshCb();
      },
      onEdit: (entry) => {
        UI.openPasswordModal({
          entry,
          onSave: async (data) => {
            await Vault.updateEntry(entry.id, data);
            UI.toast('Password updated successfully', 'success');
            refreshCb();
          }
        });
      },
      onDelete: async (entry) => {
        const ok = await UI.confirm({
          title: 'Delete this password?',
          body: `<span class="confirm-name">${UI.esc(entry.name)}</span> will be permanently deleted.`,
          confirmText: 'Delete',
          danger: true
        });
        if (ok) {
          await Vault.deleteEntry(entry.id);
          UI.toast('Password deleted', 'info');
          refreshCb();
        }
      }
    };
  }

  function openAddModal(defaultCategory='Other') {
    UI.openPasswordModal({
      defaultCategory,
      onSave: async (data) => {
        await Vault.addEntry(data);
        UI.toast('Password saved', 'success');
        navigate(_currentPage);
      }
    });
  }

  // ── DASHBOARD ──
  function renderDashboard(c) {
    const stats = Vault.getStats();
    const recent = Vault.getRecent(5);
    c.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Welcome to your vault</h1>
          <p>Keep your important accounts organized in one private place.</p>
        </div>
        <button class="btn btn-primary" id="dash-add">+ Add Password</button>
      </div>
      <div class="stats-row">
        <div class="stat-card"><div class="stat-icon">🔐</div><div class="stat-value">${stats.total}</div><div class="stat-label">Total Passwords</div></div>
        <div class="stat-card"><div class="stat-icon">⭐</div><div class="stat-value">${stats.favorites}</div><div class="stat-label">Favorites</div></div>
        <div class="stat-card"><div class="stat-icon">📱</div><div class="stat-value">${stats.social}</div><div class="stat-label">Social Accounts</div></div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">Recently Added</span></div>
        <div id="recent-list"></div>
      </div>`;
    document.getElementById('dash-add').onclick = () => openAddModal();
    const rl = document.getElementById('recent-list');
    if (!recent.length) {
      rl.appendChild(UI.emptyState({ icon:'🔐', title:'Your vault is empty', body:'Add your first password to get started.', btnText:'+ Add Password', onBtn:()=>openAddModal() }));
    } else {
      recent.forEach(e => rl.appendChild(UI.buildPwCard(e, pwHandlers(()=>navigate('dashboard')))));
    }
  }

  // ── ALL PASSWORDS ──
  function renderAllPasswords(c) {
    c.innerHTML = `
      <div class="page-header">
        <div><h1>All Passwords</h1></div>
        <button class="btn btn-primary" id="ap-add">+ Add Password</button>
      </div>
      <div class="search-bar"><span class="search-ico">🔍</span><input id="ap-search" placeholder="Search passwords..."></div>
      <div id="ap-list" class="passwords-grid"></div>`;
    document.getElementById('ap-add').onclick = () => openAddModal();
    const list = document.getElementById('ap-list');
    const refresh = (q='') => {
      const entries = q ? Vault.search(q) : Vault.getAll();
      UI.renderPasswordList(list, entries, pwHandlers(()=>refresh(document.getElementById('ap-search')?.value||'')),
        { icon:'🔐', title:'Your vault is empty', body:'Add your first password to get started.', btnText:'+ Add Password', onBtn:()=>openAddModal() });
    };
    document.getElementById('ap-search').addEventListener('input', e => refresh(e.target.value));
    refresh();
  }

  // ── CATEGORY PAGE ──
  function renderCategory(c, category) {
    const label = category;
    c.innerHTML = `
      <div class="page-header">
        <div><h1>${label}</h1></div>
        <button class="btn btn-primary" id="cat-add">+ Add ${label === 'Social Media' ? 'Social Account' : 'Password'}</button>
      </div>
      <div id="cat-list" class="passwords-grid"></div>`;
    document.getElementById('cat-add').onclick = () => openAddModal(category);
    const list = document.getElementById('cat-list');
    const refresh = () => {
      UI.renderPasswordList(list, Vault.getByCategory(category), pwHandlers(refresh),
        { icon:'📱', title:`No ${label} accounts`, body:`Add your first ${label} account.`, btnText:`+ Add Account`, onBtn:()=>openAddModal(category) });
    };
    refresh();
  }

  // ── FAVORITES ──
  function renderFavorites(c) {
    c.innerHTML = `
      <div class="page-header"><div><h1>Favorites</h1></div></div>
      <div id="fav-list" class="passwords-grid"></div>`;
    const list = document.getElementById('fav-list');
    const refresh = () => {
      UI.renderPasswordList(list, Vault.getFavorites(), pwHandlers(refresh),
        { icon:'⭐', title:'No favorites yet', body:'Mark passwords as favorites to access them quickly.' });
    };
    refresh();
  }

  // ── GENERATOR PAGE ──
  function renderGenerator(c) {
    c.innerHTML = `
      <div class="page-header"><div><h1>Password Generator</h1></div></div>
      <div class="card" style="max-width:500px">
        <div class="gen-display" id="gen-output">Click Generate</div>
        <div style="margin-bottom:12px"><div class="strength-bar" id="gen-sbar"></div><div class="strength-label" id="gen-slabel"></div></div>
        <div class="range-wrap">
          <label>Length</label>
          <input type="range" id="gen-len" min="8" max="32" value="16">
          <span class="range-val" id="gen-len-val">16</span>
        </div>
        <div class="options-grid">
          <label class="checkbox-item"><input type="checkbox" id="gen-upper" checked><span>Uppercase (A-Z)</span></label>
          <label class="checkbox-item"><input type="checkbox" id="gen-lower" checked><span>Lowercase (a-z)</span></label>
          <label class="checkbox-item"><input type="checkbox" id="gen-nums" checked><span>Numbers (0-9)</span></label>
          <label class="checkbox-item"><input type="checkbox" id="gen-syms" checked><span>Symbols (!@#...)</span></label>
        </div>
        <div style="display:flex;gap:12px">
          <button class="btn btn-primary" id="gen-btn" style="flex:1">⚡ Generate</button>
          <button class="btn btn-secondary" id="gen-copy" style="flex:1">📋 Copy</button>
        </div>
      </div>`;
    const out = document.getElementById('gen-output');
    const sbar = document.getElementById('gen-sbar');
    const slabel = document.getElementById('gen-slabel');
    const lenIn = document.getElementById('gen-len');
    const lenVal = document.getElementById('gen-len-val');
    lenIn.oninput = () => { lenVal.textContent = lenIn.value; };

    const genOpts = () => ({
      length: +lenIn.value,
      uppercase: document.getElementById('gen-upper').checked,
      lowercase: document.getElementById('gen-lower').checked,
      numbers:   document.getElementById('gen-nums').checked,
      symbols:   document.getElementById('gen-syms').checked
    });

    const gen = () => {
      const pw = Generator.generate(genOpts());
      out.textContent = pw;
      UI.renderStrength(pw, sbar, slabel);
    };
    document.getElementById('gen-btn').onclick = gen;
    document.getElementById('gen-copy').onclick = () => {
      const pw = out.textContent;
      if (pw && pw !== 'Click Generate') UI.copyToClipboard(pw, 'Password copied');
    };
    gen();
  }

  // ── SETTINGS ──
  function renderSettings(c) {
    _settings = Storage.loadSettings();
    const isDark = _settings.theme !== 'light';
    c.innerHTML = `
      <div class="page-header"><div><h1>Settings</h1></div></div>
      <div class="card" style="max-width:600px">
        <div class="settings-section">
          <h3>Security</h3>
          <div class="settings-row">
            <div class="s-left"><div class="s-label">Change Master Password</div><div class="s-desc">Re-encrypts all vault data</div></div>
            <button class="btn btn-secondary btn-sm" id="s-change-pw">Change</button>
          </div>
          <div class="settings-row">
            <div class="s-left"><div class="s-label">Lock Vault</div><div class="s-desc">Lock immediately</div></div>
            <button class="btn btn-secondary btn-sm" id="s-lock">Lock Now</button>
          </div>
          <div class="settings-row">
            <div class="s-left"><div class="s-label">Auto-Lock Timer</div><div class="s-desc">Lock after inactivity</div></div>
            <div class="s-right">
              <select class="form-control" id="s-autolock" style="width:auto">
                <option value="1" ${_settings.autoLock==1?'selected':''}>1 minute</option>
                <option value="5" ${_settings.autoLock==5?'selected':''}>5 minutes</option>
                <option value="15" ${_settings.autoLock==15?'selected':''}>15 minutes</option>
                <option value="30" ${_settings.autoLock==30?'selected':''}>30 minutes</option>
                <option value="never" ${_settings.autoLock==='never'?'selected':''}>Never</option>
              </select>
            </div>
          </div>
        </div>
        <div class="settings-section">
          <h3>Appearance</h3>
          <div class="settings-row">
            <div class="s-left"><div class="s-label">Dark Mode</div></div>
            <label class="toggle"><input type="checkbox" id="s-theme" ${isDark?'checked':''}><span class="toggle-slider"></span></label>
          </div>
        </div>
        <div class="settings-section">
          <h3>Data</h3>
          <div class="settings-row">
            <div class="s-left"><div class="s-label">Export Vault</div><div class="s-desc">Encrypted backup file</div></div>
            <button class="btn btn-secondary btn-sm" id="s-export">Export</button>
          </div>
          <div class="settings-row">
            <div class="s-left"><div class="s-label">Import Vault</div><div class="s-desc">Restore from backup</div></div>
            <button class="btn btn-secondary btn-sm" id="s-import">Import</button>
          </div>
        </div>
        <div class="settings-section">
          <h3>Danger Zone</h3>
          <div class="settings-row">
            <div class="s-left"><div class="s-label" style="color:var(--danger)">Delete All Data</div><div class="s-desc">Permanently wipes the vault</div></div>
            <button class="btn btn-danger btn-sm" id="s-delete-all">Delete All</button>
          </div>
        </div>
      </div>`;

    document.getElementById('s-lock').onclick = () => { FirebaseService.logout(); showAuthScreen(); };

    document.getElementById('s-autolock').onchange = e => {
      const v = e.target.value;
      _settings.autoLock = v === 'never' ? 'never' : +v;
      Storage.saveSettings(_settings);
      resetAutoLock();
    };

    document.getElementById('s-theme').onchange = e => {
      _settings.theme = e.target.checked ? 'dark' : 'light';
      Storage.saveSettings(_settings);
      applyTheme(_settings.theme);
    };

    document.getElementById('s-change-pw').onclick = () => openChangePwModal();
    document.getElementById('s-export').onclick = () => exportVault();
    document.getElementById('s-import').onclick = () => importVault();
    document.getElementById('s-delete-all').onclick = async () => {
      const ok = await UI.confirm({ title:'Delete All Data', body:'This will permanently delete your vault and all passwords. This cannot be undone.', confirmText:'Delete Everything', danger:true });
      if (ok) { await Storage.deleteVault(); localStorage.clear(); location.reload(); }
    };
  }

  // ── CHANGE MASTER PASSWORD ──
  function openChangePwModal() {
    const ov = document.createElement('div');
    ov.className='modal-overlay';
    ov.innerHTML=`
      <div class="modal" style="max-width:420px">
        <div class="modal-header"><h2>Change Master Password</h2><button class="modal-close" id="cmp-close">✕</button></div>
        <div class="modal-body">
          <div class="form-group"><label>Current Password</label>
            <div class="input-wrap"><input type="password" id="cmp-cur" placeholder="Current master password"><button class="toggle-vis" id="cmp-tv1" type="button">👁️</button></div></div>
          <div class="form-group"><label>New Password</label>
            <div class="input-wrap"><input type="password" id="cmp-new" placeholder="New master password"><button class="toggle-vis" id="cmp-tv2" type="button">👁️</button></div>
            <div style="margin-top:6px"><div class="strength-bar" id="cmp-sbar"></div><div class="strength-label" id="cmp-slabel"></div></div></div>
          <div class="form-group"><label>Confirm New Password</label>
            <div class="input-wrap"><input type="password" id="cmp-conf" placeholder="Confirm new password"><button class="toggle-vis" id="cmp-tv3" type="button">👁️</button></div></div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="cmp-cancel">Cancel</button>
          <button class="btn btn-primary" id="cmp-save">Change Password</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.querySelector('#cmp-close').onclick = close;
    ov.querySelector('#cmp-cancel').onclick = close;
    ov.onclick = e => { if(e.target===ov) close(); };
    const n = ov.querySelector('#cmp-new');
    n.addEventListener('input', () => UI.renderStrength(n.value, ov.querySelector('#cmp-sbar'), ov.querySelector('#cmp-slabel')));
    [[1,'cmp-cur'],[2,'cmp-new'],[3,'cmp-conf']].forEach(([i,id]) => {
      ov.querySelector(`#cmp-tv${i}`).onclick = () => { const el=ov.querySelector(`#${id}`); el.type=el.type==='password'?'text':'password'; };
    });
    ov.querySelector('#cmp-save').onclick = async () => {
      const cur=ov.querySelector('#cmp-cur').value;
      const nw=ov.querySelector('#cmp-new').value;
      const conf=ov.querySelector('#cmp-conf').value;
      if(!cur||!nw||!conf){UI.toast('All fields required','error');return;}
      if(nw!==conf){UI.toast('New passwords do not match','error');return;}
      if(nw.length<8){UI.toast('Password must be at least 8 characters','error');return;}
      try {
        const btn=ov.querySelector('#cmp-save');
        btn.textContent='Encrypting…'; btn.disabled=true;
        await Auth.changeMasterPassword(cur,nw);
        UI.toast('Master password changed','success');
        close();
      } catch(e) { UI.toast(e.message||'Incorrect current password','error'); ov.querySelector('#cmp-save').textContent='Change Password'; ov.querySelector('#cmp-save').disabled=false; }
    };
  }

  // ── EXPORT / IMPORT ──
  async function exportVault() {
    const ok = await UI.confirm({ title:'Export Vault', body:'Your backup contains sensitive information. Keep it in a secure location. The file is encrypted — it requires your master password to import.', confirmText:'Export' });
    if (!ok) return;
    const stored = await Storage.loadVault();
    if (!stored) { UI.toast('No vault to export','error'); return; }
    const blob = new Blob([JSON.stringify({ app:'ELGHOBARY.AG', v:1, salt:stored.salt, iv:stored.iv, ciphertext:stored.ciphertext })], { type:'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `elghobary_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    UI.toast('Vault exported','success');
  }

  async function importVault() {
    const input = document.createElement('input');
    input.type='file'; input.accept='.json';
    input.onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (data.app !== 'ELGHOBARY.AG' || !data.salt || !data.iv || !data.ciphertext) {
          UI.toast('Invalid backup file','error'); return;
        }
        const pwOv = document.createElement('div');
        pwOv.className='modal-overlay';
        pwOv.innerHTML=`<div class="modal" style="max-width:380px">
          <div class="modal-header"><h2>Import Vault</h2></div>
          <div class="modal-body">
            <p style="color:var(--text2);margin-bottom:16px">Enter the master password for this backup to verify and import it.</p>
            <div class="form-group"><label>Master Password</label>
              <div class="input-wrap"><input type="password" id="imp-pw" placeholder="Master password for this backup"><button class="toggle-vis" id="imp-tv" type="button">👁️</button></div></div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" id="imp-cancel">Cancel</button>
            <button class="btn btn-primary" id="imp-ok">Import</button>
          </div>
        </div>`;
        document.body.appendChild(pwOv);
        pwOv.querySelector('#imp-tv').onclick = () => { const el=pwOv.querySelector('#imp-pw'); el.type=el.type==='password'?'text':'password'; };
        pwOv.querySelector('#imp-cancel').onclick = () => pwOv.remove();
        pwOv.querySelector('#imp-ok').onclick = async () => {
          const pw = pwOv.querySelector('#imp-pw').value;
          try {
            const saltBytes = Crypto.fromBase64(data.salt);
            const key = await Crypto.deriveKey(pw, saltBytes);
            const vaultData = await Crypto.decryptVault(key, { iv:data.iv, ciphertext:data.ciphertext });
            // Re-encrypt into current vault
            const newSalt = Crypto.generateSalt();
            const newSaltB64 = Crypto.toBase64(newSalt);
            const newKey = await Crypto.deriveKey(pw, newSalt);
            Vault.init(newKey, newSaltB64, vaultData.entries||[]);
            await Vault.persist();
            pwOv.remove();
            UI.toast('Vault imported successfully','success');
            navigate('dashboard');
          } catch { UI.toast('Incorrect password or invalid file','error'); }
        };
      } catch { UI.toast('Could not read file','error'); }
    };
    input.click();
  }

  // ── THEME ──
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
  }

  // ── AUTH SCREEN ──
  function showAuthScreen() {
    clearTimeout(_autoLockTimer);
    document.getElementById('main-body').style.display = 'none';
    document.getElementById('appbar').style.display = 'none';
    document.getElementById('auth-screen').style.display = 'flex';
    document.getElementById('auth-screen').innerHTML = '';
    renderAuthScreen();
  }

  function showMainApp() {
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('main-body').style.display = 'flex';
    document.getElementById('appbar').style.display = 'flex';
    navigate('dashboard');
    resetAutoLock();
  }

  async function renderAuthScreen() {
    clearTimeout(_autoLockTimer);
    const screen = document.getElementById('auth-screen');
    const card = document.createElement('div');
    card.className = 'auth-card';
    screen.innerHTML = '';
    screen.appendChild(card);

    let mode = 'login'; // 'login', 'signup', 'forgot'

    function renderMode() {
      if (mode === 'login') {
        card.innerHTML = `
          <div class="auth-logo">
            <div class="brand-name">ELGHOBARY.AG</div>
            <p>Welcome back</p>
          </div>
          <h2>Log In</h2>
          <div class="form-group"><label>Email</label>
            <div class="input-wrap"><input type="email" id="auth-email" placeholder="you@example.com"></div>
          </div>
          <div class="form-group"><label>Password</label>
            <div class="input-wrap"><input type="password" id="auth-pw" placeholder="Enter your password">
            <button class="toggle-vis" id="auth-tv1" type="button">👁️</button></div>
          </div>
          <div style="text-align:right; margin-top:-8px; margin-bottom:12px;">
            <a href="#" id="go-forgot" style="color:var(--green); font-size:.8rem; text-decoration:none; font-weight:600;">Forgot Password?</a>
          </div>
          <div id="auth-err" style="font-size:.82rem;color:var(--danger);min-height:18px;margin-bottom:8px"></div>
          <button class="btn btn-primary btn-full" id="auth-submit" style="margin-bottom:16px;">Log In</button>
          <div style="text-align:center; font-size:.85rem; color:var(--text2);">
            Don't have an account? <a href="#" id="go-signup" style="color:var(--green); text-decoration:none; font-weight:600;">Sign up</a>
          </div>
        `;
      } else if (mode === 'signup') {
        card.innerHTML = `
          <div class="auth-logo">
            <div class="brand-name">ELGHOBARY.AG</div>
            <p>Create your private vault</p>
          </div>
          <h2>Sign Up</h2>
          <div class="form-group"><label>Email</label>
            <div class="input-wrap"><input type="email" id="auth-email" placeholder="you@example.com"></div>
          </div>
          <div class="form-group"><label>Password</label>
            <div class="input-wrap"><input type="password" id="auth-pw" placeholder="Choose a strong password">
            <button class="toggle-vis" id="auth-tv1" type="button">👁️</button></div>
            <div style="margin-top:6px"><div class="strength-bar" id="auth-sbar"></div><div class="strength-label" id="auth-slabel"></div></div>
          </div>
          <div id="auth-err" style="font-size:.82rem;color:var(--danger);min-height:18px;margin-bottom:8px"></div>
          <button class="btn btn-primary btn-full" id="auth-submit" style="margin-bottom:16px;">Create Account</button>
          <div style="text-align:center; font-size:.85rem; color:var(--text2);">
            Already have an account? <a href="#" id="go-login" style="color:var(--green); text-decoration:none; font-weight:600;">Log in</a>
          </div>
        `;
      } else if (mode === 'forgot') {
        card.innerHTML = `
          <div class="auth-logo">
            <div class="brand-name">ELGHOBARY.AG</div>
            <p>Reset your password</p>
          </div>
          <h2>Forgot Password</h2>
          <p style="color:var(--text2); font-size:.85rem; margin-bottom:16px;">
            Enter your email address and we'll send you a link to reset your account password.
          </p>
          <div class="form-group"><label>Email</label>
            <div class="input-wrap"><input type="email" id="auth-email" placeholder="you@example.com"></div>
          </div>
          <div id="auth-err" style="font-size:.82rem;color:var(--danger);min-height:18px;margin-bottom:8px"></div>
          <button class="btn btn-primary btn-full" id="auth-submit" style="margin-bottom:16px;">Send Reset Link</button>
          <div style="text-align:center; font-size:.85rem; color:var(--text2);">
            Back to <a href="#" id="go-login" style="color:var(--green); text-decoration:none; font-weight:600;">Log in</a>
          </div>
        `;
      }

      attachListeners();
    }

    function attachListeners() {
      // Navigation links
      const goLogin = card.querySelector('#go-login');
      const goSignup = card.querySelector('#go-signup');
      const goForgot = card.querySelector('#go-forgot');
      
      if (goLogin) goLogin.onclick = (e) => { e.preventDefault(); mode = 'login'; renderMode(); };
      if (goSignup) goSignup.onclick = (e) => { e.preventDefault(); mode = 'signup'; renderMode(); };
      if (goForgot) goForgot.onclick = (e) => { e.preventDefault(); mode = 'forgot'; renderMode(); };

      // Password visibility toggles
      const pwIn = card.querySelector('#auth-pw');
      const tv1 = card.querySelector('#auth-tv1');
      if (tv1 && pwIn) tv1.onclick = () => { pwIn.type = pwIn.type === 'password' ? 'text' : 'password'; };

      // Password strength meter
      if (mode === 'signup' && pwIn) {
        pwIn.addEventListener('input', () => UI.renderStrength(pwIn.value, card.querySelector('#auth-sbar'), card.querySelector('#auth-slabel')));
      }

      // Submit button
      const btn = card.querySelector('#auth-submit');
      const emailIn = card.querySelector('#auth-email');
      const errEl = card.querySelector('#auth-err');

      if (btn) {
        btn.onclick = async () => {
          errEl.textContent = '';
          const email = emailIn ? emailIn.value.trim() : '';
          const pw = pwIn ? pwIn.value : '';

          if (!email) { errEl.textContent = 'Email is required'; return; }

          if (mode === 'login') {
            if (!pw) { errEl.textContent = 'Password is required'; return; }
            
            const remaining = Auth.remainingLockout();
            if (remaining > 0) {
              errEl.textContent = `Please wait ${Math.ceil(remaining/1000)}s before trying again.`;
              return;
            }

            btn.disabled = true; btn.textContent = 'Logging in...';
            try { 
              await FirebaseService.login(email, pw); 
              
              // Fetch vault data from Firestore
              const fbData = await FirebaseService.fetchVault();
              if (fbData && fbData.encryptedVault) {
                await Storage.saveVault(fbData.salt, fbData.encryptedVault.iv, fbData.encryptedVault.ciphertext);
              }

              // Unlock local vault using the SAME password
              try {
                await Auth.unlockVault(pw);
                showMainApp(); 
              } catch (decErr) {
                // If login succeeded but decryption failed, the password was changed via Reset Email.
                const ok = await UI.confirm({
                  title: 'Vault Inaccessible',
                  body: 'You successfully logged in, but your vault cannot be decrypted. This usually happens if you reset your password. <br><br><span style="color:var(--danger)">Because this is a Zero-Knowledge architecture, your old vault cannot be recovered without the original password.</span><br><br>Do you want to delete the old vault and start fresh with this new password?',
                  confirmText: 'Start Fresh (Deletes Old Data)',
                  danger: true
                });

                if (ok) {
                  await Storage.deleteVault();
                  await Auth.createVault(pw);
                  showMainApp();
                } else {
                  await FirebaseService.logout();
                  throw new Error("Vault cannot be decrypted with this password.");
                }
              }

            } catch(e) { 
              errEl.textContent = e.message; 
              btn.disabled = false; btn.textContent = 'Log In'; 
            }
          } else if (mode === 'signup') {
            if (!pw) { errEl.textContent = 'Password is required'; return; }
            if (pw.length < 8) { errEl.textContent = 'Password must be at least 8 characters'; return; }
            
            btn.disabled = true; btn.textContent = 'Creating account...';
            try { 
              await FirebaseService.signup(email, pw); 
              showMainApp(); 
            } catch(e) {
              errEl.textContent = e.message;
              btn.disabled = false; btn.textContent = 'Create Account';
            }
          } else if (mode === 'forgot') {
            btn.disabled = true; btn.textContent = 'Sending link...';
            try { 
              await FirebaseService.resetPassword(email); 
              UI.toast('Reset link sent to your email!', 'success'); 
              mode = 'login'; renderMode(); 
            } catch(e) {
              errEl.textContent = e.message;
              btn.disabled = false; btn.textContent = 'Send Reset Link';
            }
          }
        };

        // Enter key to submit
        const inputs = card.querySelectorAll('input');
        inputs.forEach(input => {
          input.addEventListener('keydown', e => { if (e.key === 'Enter') btn.click(); });
        });
      }
    }

    renderMode();
  }

  // ── INIT ──
  async function init() {
    _settings = Storage.loadSettings();
    applyTheme(_settings.theme);

    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach(el => {
      el.onclick = () => navigate(el.dataset.page);
    });

    // Appbar search (routes to all-passwords)
    document.getElementById('appbar-search-in').addEventListener('input', e => {
      if (_currentPage !== 'all-passwords') navigate('all-passwords');
      const searchIn = document.getElementById('ap-search');
      if (searchIn) { searchIn.value = e.target.value; searchIn.dispatchEvent(new Event('input')); }
    });

    // Lock btn in appbar
    document.getElementById('appbar-lock-btn').onclick = () => { FirebaseService.logout(); showAuthScreen(); };
    // Settings btn in appbar
    document.getElementById('appbar-settings-btn').onclick = () => navigate('settings');
    // Hamburger
    document.getElementById('hamburger-btn').onclick = toggleSidebarMobile;
    // Lock in sidebar
    document.getElementById('sidebar-lock-btn').onclick = () => { FirebaseService.logout(); showAuthScreen(); };

    showAuthScreen();
  }

  function toggleSidebarMobile() {
    document.getElementById('sidebar').classList.toggle('open');
  }
  function closeSidebarMobile() {
    document.getElementById('sidebar').classList.remove('open');
  }

  return { init, navigate };
})();

document.addEventListener('DOMContentLoaded', () => App.init());

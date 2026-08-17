/**
 * ELGHOBARY.AG - Vault Module
 * Manages password entries in memory after vault is unlocked.
 * All persistence goes through Storage + Crypto — never plaintext on disk.
 */

const Vault = (() => {
  // In-memory state — cleared on lock
  let _key = null;          // CryptoKey — never persisted
  let _salt = null;         // base64 string (persisted, not secret)
  let _entries = [];        // decrypted password entries

  // Demo data — clearly marked, easy to delete
  const DEMO_ENTRIES = [
    {
      id: 'demo-instagram',
      name: 'Instagram Demo',
      username: 'demo@example.com',
      password: 'D3m0P@ss!nsta',
      url: 'https://instagram.com',
      category: 'Social Media',
      notes: '⚠️ DEMO ACCOUNT — Delete this when you add your real accounts.',
      favorite: false,
      isDemo: true,
      createdAt: Date.now() - 86400000 * 3,
      updatedAt: Date.now() - 86400000 * 3
    },
    {
      id: 'demo-gmail',
      name: 'Gmail Demo',
      username: 'demo.user@gmail.com',
      password: 'G00gl3D3m0#2024',
      url: 'https://mail.google.com',
      category: 'Email',
      notes: '⚠️ DEMO ACCOUNT — Delete this when you add your real accounts.',
      favorite: true,
      isDemo: true,
      createdAt: Date.now() - 86400000 * 2,
      updatedAt: Date.now() - 86400000 * 2
    },
    {
      id: 'demo-github',
      name: 'GitHub Demo',
      username: 'demo-developer',
      password: 'G1tHub$3cur3!Demo',
      url: 'https://github.com',
      category: 'Other',
      notes: '⚠️ DEMO ACCOUNT — Delete this when you add your real accounts.',
      favorite: false,
      isDemo: true,
      createdAt: Date.now() - 86400000,
      updatedAt: Date.now() - 86400000
    }
  ];

  /**
   * Initialize vault with derived key + salt (after unlock or create).
   * @param {CryptoKey} key
   * @param {string} salt - base64
   * @param {object[]} entries - decrypted entries
   */
  function init(key, salt, entries) {
    _key = key;
    _salt = salt;
    _entries = entries;
  }

  /**
   * Lock the vault — clear all in-memory sensitive data.
   */
  function lock() {
    _key = null;
    _salt = null;
    _entries = [];
  }

  /** Whether the vault is currently unlocked */
  function isUnlocked() { return _key !== null; }

  /**
   * Persist the current in-memory entries to IndexedDB (encrypted).
   */
  async function persist() {
    if (!_key || !_salt) throw new Error('Vault is locked');
    const payload = await Crypto.encryptVault(_key, { entries: _entries });
    await Storage.saveVault(_salt, payload.iv, payload.ciphertext);

    // Sync to Firestore if authenticated
    if (typeof FirebaseService !== 'undefined' && FirebaseService.auth.currentUser) {
      await FirebaseService.syncVault(_salt, payload);
    }
  }

  /**
   * Get all entries (copy).
   * @returns {object[]}
   */
  function getAll() { return [..._entries]; }

  /**
   * Get entries filtered by category.
   * @param {string} category
   * @returns {object[]}
   */
  function getByCategory(category) {
    return _entries.filter(e => e.category === category);
  }

  /**
   * Get favorite entries.
   * @returns {object[]}
   */
  function getFavorites() {
    return _entries.filter(e => e.favorite);
  }

  /**
   * Search entries by name, username, or URL.
   * @param {string} query
   * @returns {object[]}
   */
  function search(query) {
    const q = query.toLowerCase().trim();
    if (!q) return [..._entries];
    return _entries.filter(e =>
      e.name.toLowerCase().includes(q) ||
      e.username.toLowerCase().includes(q) ||
      (e.url && e.url.toLowerCase().includes(q))
    );
  }

  /**
   * Add a new password entry.
   * @param {object} data
   * @returns {Promise<object>} the new entry
   */
  async function addEntry(data) {
    const entry = {
      id: generateId(),
      name: data.name || '',
      username: data.username || '',
      password: data.password || '',
      url: data.url || '',
      category: data.category || 'Other',
      notes: data.notes || '',
      favorite: data.favorite || false,
      isDemo: false,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    _entries.push(entry);
    await persist();
    return { ...entry };
  }

  /**
   * Update an existing entry.
   * @param {string} id
   * @param {object} data
   * @returns {Promise<object|null>}
   */
  async function updateEntry(id, data) {
    const idx = _entries.findIndex(e => e.id === id);
    if (idx === -1) return null;
    _entries[idx] = {
      ..._entries[idx],
      ...data,
      id,                    // preserve id
      isDemo: _entries[idx].isDemo,  // preserve demo flag
      createdAt: _entries[idx].createdAt,
      updatedAt: Date.now()
    };
    await persist();
    return { ..._entries[idx] };
  }

  /**
   * Delete an entry by id.
   * @param {string} id
   * @returns {Promise<boolean>}
   */
  async function deleteEntry(id) {
    const idx = _entries.findIndex(e => e.id === id);
    if (idx === -1) return false;
    _entries.splice(idx, 1);
    await persist();
    return true;
  }

  /**
   * Toggle favorite status.
   * @param {string} id
   * @returns {Promise<boolean|null>} new favorite state
   */
  async function toggleFavorite(id) {
    const idx = _entries.findIndex(e => e.id === id);
    if (idx === -1) return null;
    _entries[idx].favorite = !_entries[idx].favorite;
    _entries[idx].updatedAt = Date.now();
    await persist();
    return _entries[idx].favorite;
  }

  /**
   * Get a single entry by id.
   * @param {string} id
   * @returns {object|null}
   */
  function getById(id) {
    const e = _entries.find(e => e.id === id);
    return e ? { ...e } : null;
  }

  /**
   * Get statistics for the dashboard.
   * @returns {{total: number, favorites: number, social: number}}
   */
  function getStats() {
    return {
      total: _entries.length,
      favorites: _entries.filter(e => e.favorite).length,
      social: _entries.filter(e => e.category === 'Social Media').length
    };
  }

  /**
   * Get recently added entries (last N).
   * @param {number} n
   * @returns {object[]}
   */
  function getRecent(n = 5) {
    return [..._entries]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, n);
  }

  /**
   * Re-encrypt all entries with a new key + new salt.
   * Used when changing master password.
   * @param {CryptoKey} newKey
   * @param {string} newSalt - base64
   */
  async function reEncrypt(newKey, newSalt) {
    _key = newKey;
    _salt = newSalt;
    await persist();
  }

  /**
   * Get the DEMO_ENTRIES for initial vault population.
   * @returns {object[]}
   */
  function getDemoEntries() { return [...DEMO_ENTRIES]; }

  function generateId() {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
  }

  return {
    init, lock, isUnlocked, persist,
    getAll, getByCategory, getFavorites, search,
    addEntry, updateEntry, deleteEntry, toggleFavorite,
    getById, getStats, getRecent, reEncrypt, getDemoEntries
  };
})();

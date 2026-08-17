/**
 * ELGHOBARY.AG - Storage Module
 * IndexedDB wrapper — stores encrypted vault blobs only.
 * Never stores plaintext passwords, master password, or derived keys.
 */

const Storage = (() => {
  const DB_NAME = 'elghobary_ag';
  const DB_VERSION = 1;
  const STORE_META = 'meta';   // vault metadata (salt, encrypted blob)

  let db = null;

  /** Open (or create) the IndexedDB database */
  function openDB() {
    return new Promise((resolve, reject) => {
      if (db) return resolve(db);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains(STORE_META)) {
          d.createObjectStore(STORE_META, { keyPath: 'id' });
        }
      };
      req.onsuccess = e => { db = e.target.result; resolve(db); };
      req.onerror = e => reject(e.target.error);
    });
  }

  function tx(storeName, mode = 'readonly') {
    return db.transaction(storeName, mode).objectStore(storeName);
  }

  function idbGet(store, key) {
    return new Promise((resolve, reject) => {
      const req = store.get(key);
      req.onsuccess = e => resolve(e.target.result);
      req.onerror = e => reject(e.target.error);
    });
  }

  function idbPut(store, value) {
    return new Promise((resolve, reject) => {
      const req = store.put(value);
      req.onsuccess = () => resolve();
      req.onerror = e => reject(e.target.error);
    });
  }

  function idbDelete(store, key) {
    return new Promise((resolve, reject) => {
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = e => reject(e.target.error);
    });
  }

  /**
   * Save the encrypted vault to IndexedDB.
   * @param {string} salt - base64 encoded salt
   * @param {string} iv - base64 encoded IV
   * @param {string} ciphertext - base64 encoded ciphertext
   */
  async function saveVault(salt, iv, ciphertext) {
    await openDB();
    const store = tx(STORE_META, 'readwrite');
    await idbPut(store, { id: 'vault', salt, iv, ciphertext, updatedAt: Date.now() });
  }

  /**
   * Load the encrypted vault from IndexedDB.
   * @returns {Promise<{salt: string, iv: string, ciphertext: string}|null>}
   */
  async function loadVault() {
    await openDB();
    const store = tx(STORE_META);
    const record = await idbGet(store, 'vault');
    return record || null;
  }

  /**
   * Check if a vault has been created.
   * @returns {Promise<boolean>}
   */
  async function vaultExists() {
    const v = await loadVault();
    return v !== null;
  }

  /**
   * Delete all vault data (Danger Zone).
   */
  async function deleteVault() {
    await openDB();
    const store = tx(STORE_META, 'readwrite');
    await idbDelete(store, 'vault');
  }

  /**
   * Save app settings (non-sensitive config, stored in localStorage).
   * @param {object} settings
   */
  function saveSettings(settings) {
    localStorage.setItem('elghobary_settings', JSON.stringify(settings));
  }

  /**
   * Load app settings from localStorage.
   * @returns {object}
   */
  function loadSettings() {
    const raw = localStorage.getItem('elghobary_settings');
    if (!raw) return { theme: 'dark', autoLock: 5 };
    try { return JSON.parse(raw); } catch { return { theme: 'dark', autoLock: 5 }; }
  }

  return { saveVault, loadVault, vaultExists, deleteVault, saveSettings, loadSettings };
})();

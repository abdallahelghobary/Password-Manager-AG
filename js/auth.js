/**
 * ELGHOBARY.AG - Auth Module
 * Handles vault creation, unlocking, locking, and master password changes.
 * Implements exponential backoff for failed attempts.
 */

const Auth = (() => {
  // Failed-attempt tracking (in-memory only, resets on refresh)
  let _failedAttempts = 0;
  let _lockoutUntil = 0;

  /**
   * Compute lockout delay in ms for current failed-attempt count.
   * Exponential: 0, 1s, 2s, 4s, 8s, 16s, ...
   * @returns {number} ms to wait
   */
  function lockoutDelay() {
    if (_failedAttempts === 0) return 0;
    return Math.min(1000 * Math.pow(2, _failedAttempts - 1), 30_000);
  }

  /**
   * Returns ms remaining in current lockout (0 if not locked out).
   * @returns {number}
   */
  function remainingLockout() {
    return Math.max(0, _lockoutUntil - Date.now());
  }

  /**
   * Create a new vault with the given master password.
   * Populates demo entries and encrypts everything.
   * @param {string} password
   */
  async function createVault(password) {
    const saltBytes = Crypto.generateSalt();
    const salt = Crypto.toBase64(saltBytes);
    const key = await Crypto.deriveKey(password, saltBytes);

    const demoEntries = Vault.getDemoEntries();
    Vault.init(key, salt, demoEntries);
    await Vault.persist();

    _failedAttempts = 0;
    _lockoutUntil = 0;
  }

  /**
   * Unlock the vault with the given master password.
   * @param {string} password
   * @returns {Promise<boolean>} true on success
   * @throws {Error} with message 'Incorrect master password' on failure
   * @throws {Error} with message starting 'Please wait' if locked out
   */
  async function unlockVault(password) {
    const remaining = remainingLockout();
    if (remaining > 0) {
      const secs = Math.ceil(remaining / 1000);
      throw new Error(`Please wait ${secs} second${secs !== 1 ? 's' : ''} before trying again.`);
    }

    const stored = await Storage.loadVault();
    if (!stored) throw new Error('Incorrect master password');

    try {
      const saltBytes = Crypto.fromBase64(stored.salt);
      const key = await Crypto.deriveKey(password, saltBytes);
      const data = await Crypto.decryptVault(key, { iv: stored.iv, ciphertext: stored.ciphertext });

      // Success
      Vault.init(key, stored.salt, data.entries || []);
      _failedAttempts = 0;
      _lockoutUntil = 0;
      return true;
    } catch {
      // Failure — increment counter and apply delay
      _failedAttempts++;
      _lockoutUntil = Date.now() + lockoutDelay();
      throw new Error('Incorrect master password');
    }
  }

  /**
   * Lock the vault, clearing all in-memory sensitive data.
   */
  function lockVault() {
    Vault.lock();
  }

  /**
   * Change master password: re-derive key with new password + new salt,
   * re-encrypt all vault data, and persist.
   * @param {string} currentPassword
   * @param {string} newPassword
   */
  async function changeMasterPassword(currentPassword, newPassword) {
    // Verify current password first
    const stored = await Storage.loadVault();
    if (!stored) throw new Error('No vault found');

    const oldSaltBytes = Crypto.fromBase64(stored.salt);
    const oldKey = await Crypto.deriveKey(currentPassword, oldSaltBytes);

    // Will throw if decryption fails (wrong current password)
    await Crypto.decryptVault(oldKey, { iv: stored.iv, ciphertext: stored.ciphertext });

    // Derive new key with new salt
    const newSaltBytes = Crypto.generateSalt();
    const newSalt = Crypto.toBase64(newSaltBytes);
    const newKey = await Crypto.deriveKey(newPassword, newSaltBytes);

    // Re-encrypt all vault data
    await Vault.reEncrypt(newKey, newSalt);
  }

  /**
   * Get current failed attempt count (for UI feedback).
   * @returns {number}
   */
  function getFailedAttempts() { return _failedAttempts; }

  return {
    createVault,
    unlockVault,
    lockVault,
    changeMasterPassword,
    getFailedAttempts,
    remainingLockout
  };
})();

/**
 * ELGHOBARY.AG - Crypto Module
 * PBKDF2 key derivation + AES-256-GCM encryption
 * Uses Web Crypto API only — no external dependencies.
 */

const Crypto = (() => {
  const ITERATIONS = 310_000;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;
  const KEY_ALG = { name: 'AES-GCM', length: 256 };
  const PBKDF2_HASH = 'SHA-256';
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  /** Generate a random Uint8Array of given length */
  function randomBytes(n) {
    return crypto.getRandomValues(new Uint8Array(n));
  }

  /** Convert Uint8Array → base64 string */
  function toBase64(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }

  /** Convert base64 string → Uint8Array */
  function fromBase64(b64) {
    return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  }

  /**
   * Derive an AES-256-GCM CryptoKey from a master password + salt.
   * @param {string} password
   * @param {Uint8Array} salt
   * @returns {Promise<CryptoKey>}
   */
  async function deriveKey(password, salt) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: PBKDF2_HASH },
      keyMaterial,
      KEY_ALG,
      false,          // key is NOT extractable — never leaves memory as bytes
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Encrypt plaintext string with a CryptoKey.
   * Returns { iv: base64, ciphertext: base64 }
   * @param {CryptoKey} key
   * @param {string} plaintext
   * @returns {Promise<{iv: string, ciphertext: string}>}
   */
  async function encrypt(key, plaintext) {
    const iv = randomBytes(IV_BYTES);
    const cipherbuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      enc.encode(plaintext)
    );
    return { iv: toBase64(iv), ciphertext: toBase64(cipherbuf) };
  }

  /**
   * Decrypt { iv, ciphertext } with a CryptoKey.
   * @param {CryptoKey} key
   * @param {{iv: string, ciphertext: string}} payload
   * @returns {Promise<string>}
   */
  async function decrypt(key, payload) {
    const iv = fromBase64(payload.iv);
    const ciphertext = fromBase64(payload.ciphertext);
    const plainbuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
    return dec.decode(plainbuf);
  }

  /**
   * Encrypt the entire vault object.
   * @param {CryptoKey} key
   * @param {object} vaultData
   * @returns {Promise<{iv: string, ciphertext: string}>}
   */
  async function encryptVault(key, vaultData) {
    return encrypt(key, JSON.stringify(vaultData));
  }

  /**
   * Decrypt the vault payload and parse JSON.
   * @param {CryptoKey} key
   * @param {{iv: string, ciphertext: string}} payload
   * @returns {Promise<object>}
   */
  async function decryptVault(key, payload) {
    const json = await decrypt(key, payload);
    return JSON.parse(json);
  }

  /**
   * Generate a new random salt.
   * @returns {Uint8Array}
   */
  function generateSalt() {
    return randomBytes(SALT_BYTES);
  }

  return { deriveKey, encrypt, decrypt, encryptVault, decryptVault, generateSalt, toBase64, fromBase64 };
})();

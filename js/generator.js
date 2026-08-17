/**
 * ELGHOBARY.AG - Password Generator Module
 * Uses crypto.getRandomValues — never Math.random.
 */

const Generator = (() => {
  const CHARS = {
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    numbers:   '0123456789',
    symbols:   '!@#$%^&*()_+-=[]{}|;:,.<>?'
  };

  /**
   * Generate a random password.
   * @param {object} opts
   * @param {number} opts.length
   * @param {boolean} opts.uppercase
   * @param {boolean} opts.lowercase
   * @param {boolean} opts.numbers
   * @param {boolean} opts.symbols
   * @returns {string}
   */
  function generate({ length = 16, uppercase = true, lowercase = true, numbers = true, symbols = true } = {}) {
    let pool = '';
    const required = [];

    if (uppercase) { pool += CHARS.uppercase; required.push(randomChar(CHARS.uppercase)); }
    if (lowercase) { pool += CHARS.lowercase; required.push(randomChar(CHARS.lowercase)); }
    if (numbers)   { pool += CHARS.numbers;   required.push(randomChar(CHARS.numbers));   }
    if (symbols)   { pool += CHARS.symbols;   required.push(randomChar(CHARS.symbols));   }

    if (!pool) pool = CHARS.lowercase;

    const arr = new Uint32Array(length);
    crypto.getRandomValues(arr);
    let result = Array.from(arr, v => pool[v % pool.length]);

    // Ensure at least one character from each selected category
    for (let i = 0; i < required.length && i < result.length; i++) {
      const pos = secureInt(result.length);
      result[pos] = required[i];
    }

    return result.join('');
  }

  function randomChar(str) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return str[arr[0] % str.length];
  }

  function secureInt(max) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  }

  /**
   * Calculate password strength.
   * @param {string} password
   * @returns {'weak'|'medium'|'strong'}
   */
  function strength(password) {
    if (!password) return 'weak';
    let score = 0;
    if (password.length >= 12) score++;
    if (password.length >= 16) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    if (score <= 2) return 'weak';
    if (score <= 4) return 'medium';
    return 'strong';
  }

  return { generate, strength };
})();

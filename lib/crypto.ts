import CryptoJS from 'crypto-js';

/**
 * Encrypts a string using a master key.
 */
export function encrypt(text: string, masterKey: string): string {
  try {
    return CryptoJS.AES.encrypt(text, masterKey).toString();
  } catch (error) {
    console.error('Encryption error:', error);
    return '';
  }
}

/**
 * Decrypts a string using a master key.
 */
export function decrypt(ciphertext: string, masterKey: string): string {
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, masterKey);
    const originalText = bytes.toString(CryptoJS.enc.Utf8);
    return originalText;
  } catch (error) {
    console.error('Decryption error:', error);
    return '';
  }
}

/**
 * Generates a strong random password.
 */
export function generatePassword(length = 16, options = { uppercase: true, numbers: true, symbols: true }): string {
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

  let charset = lowercase;
  if (options.uppercase) charset += uppercase;
  if (options.numbers) charset += numbers;
  if (options.symbols) charset += symbols;

  let password = '';
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * charset.length);
    password += charset[randomIndex];
  }
  return password;
}

/**
 * Checks the strength of a password.
 * Returns a score from 0 to 4.
 */
export function checkPasswordStrength(password: string): number {
  let score = 0;
  if (!password) return score;

  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  return Math.min(4, Math.floor(score * 0.8)); // Normalize to 0-4
}
